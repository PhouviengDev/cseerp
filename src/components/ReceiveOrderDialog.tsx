
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PurchaseOrder, PurchaseOrderItem, SparePart, Transaction } from '@/types';
import { TransactionType, OrderStatus, ApprovalStatus } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, PackageCheck } from 'lucide-react';
import { Skeleton } from './ui/skeleton';

interface ReceiveOrderDialogProps {
  order: PurchaseOrder;
  onOrderReceived: () => void;
}

type EditableReceiveItem = {
  id: string;
  item_name: string;
  image_url?: string;
  ordered_qty: number;
  already_received_qty: number;
  new_receive_qty: number;
  remarks: string;
  spare_part_id: string;
  unit_of_measure?: string;
  unit_price?: number;
  total_price?: number;
  currency?: string;
};

export function ReceiveOrderDialog({ order, onOrderReceived }: ReceiveOrderDialogProps) {
  const [loading, setLoading] = useState(false);
  const [receiveItems, setReceiveItems] = useState<Map<string, EditableReceiveItem>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const itemsMap = new Map(
      order.purchase_order_items.map((item) => [
        item.id,
        {
          id: item.id,
          item_name: item.item_name || item.spare_parts.item_name,
          image_url: item.image_url || item.spare_parts.image_url,
          ordered_qty: item.quantity,
          already_received_qty: item.quantity_received || 0,
          new_receive_qty: 0,
          remarks: '',
          spare_part_id: item.spare_part_id,
          unit_of_measure: item.spare_parts.unit_of_measure,
          unit_price: item.unit_price,
          total_price: item.total_price,
          currency: item.currency,
        },
      ])
    );
    setReceiveItems(itemsMap);
  }, [order]);

  const handleItemChange = (itemId: string, field: 'new_receive_qty' | 'remarks', value: string | number) => {
    setReceiveItems((prev) => {
      const newItems = new Map(prev);
      const item = newItems.get(itemId);
      if (!item) return prev;

      if (field === 'new_receive_qty') {
        const numValue = Number(value);
        if (isNaN(numValue) || numValue < 0) return prev;
        // Clamp value between 0 and remaining to receive
        const maxReceivable = item.ordered_qty - item.already_received_qty;
        item.new_receive_qty = Math.max(0, Math.min(numValue, maxReceivable));
      } else {
        item[field] = String(value);
      }

      newItems.set(itemId, item);
      return newItems;
    });
  };

  const handleConfirmReceive = async () => {
    setIsSubmitting(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        toast({ title: 'Not authenticated', variant: 'destructive'});
        setIsSubmitting(false);
        return;
    }

    const itemsToProcess = Array.from(receiveItems.values()).filter(
      (item) => item.new_receive_qty > 0
    );

    if (itemsToProcess.length === 0) {
        toast({ title: 'No items to receive', description: 'Please enter a quantity for at least one item.' });
        setIsSubmitting(false);
        return;
    }

    try {
        const { data: spareParts, error: partsError } = await supabase
            .from('spare_parts')
            .select('*, locations(code, name)')
            .in('id', itemsToProcess.map(i => i.spare_part_id));
        
        if (partsError) throw partsError;

        const sparePartsMap = new Map(spareParts.map(p => [p.id, p]));
        const transactionsToInsert: Omit<Transaction, 'id' | 'created_at'>[] = [];
        const partUpdates: (Partial<SparePart> & { id: string })[] = [];
        const orderItemUpdates: Partial<PurchaseOrderItem>[] = [];
        
        // Find location info from order
        const { data: orderLocation, error: orderLocationError } = await supabase
            .from('locations')
            .select('code, name')
            .eq('id', order.location_id)
            .single();

        if (orderLocationError) throw new Error(`Could not fetch order location: ${orderLocationError.message}`);

        for (const item of itemsToProcess) {
            const part = sparePartsMap.get(item.spare_part_id);
            if (!part) continue;

            // Prepare transaction record
            transactionsToInsert.push({
                user_id: user.id,
                transaction_type: TransactionType.Receive,
                item_code: part.item_code,
                item_name: part.item_name,
                image_url: part.image_url,
                received_quantity: item.new_receive_qty,
                receiving_type: 'Purchase Order',
                pr_code: order.id,
                remarks: item.remarks || `From PO #${order.id.substring(0,8)}`,
                receiving_datetime: new Date().toISOString(),
                approval_status: ApprovalStatus.Approved, // Or your default
                unit_price: item.unit_price,
                total_price: item.unit_price ? item.unit_price * item.new_receive_qty : 0,
                currency: item.currency,
                unit_of_measure: item.unit_of_measure,
                received_by: user.email,
                location_code: orderLocation?.code,
                location_name: orderLocation?.name
            });
            
            // Prepare spare_part catalog update
            const newReceived = (part.received_quantity || 0) + item.new_receive_qty;
            const newTotal = (part.opening_balance_quantity || 0) + newReceived;
            const newRemaining = newTotal - (part.issued_quantity || 0);
            partUpdates.push({
                id: part.id,
                received_quantity: newReceived,
                total_quantity: newTotal,
                remaining_quantity: newRemaining,
            });

            // Prepare purchase_order_item update
            orderItemUpdates.push({
                id: item.id,
                purchase_order_id: order.id,
                spare_part_id: item.spare_part_id,
                quantity: item.ordered_qty,
                quantity_received: item.already_received_qty + item.new_receive_qty,
            });
        }
        
        // Batch operations
        const { error: transError } = await supabase.from('transactions').insert(transactionsToInsert);
        if (transError) throw new Error(`Failed to create transactions: ${transError.message}`);

        const { error: partUpdateError } = await supabase.from('spare_parts').upsert(partUpdates);
        if (partUpdateError) throw new Error(`Failed to update spare parts catalog: ${partUpdateError.message}`);

        const { error: orderItemError } = await supabase.from('purchase_order_items').upsert(orderItemUpdates);
        if (orderItemError) throw new Error(`Failed to update purchase order items: ${orderItemError.message}`);

        // Check if order is complete
        const { data: updatedItems, error: fetchItemsError } = await supabase
          .from('purchase_order_items')
          .select('quantity, quantity_received')
          .eq('purchase_order_id', order.id);

        if (fetchItemsError) throw new Error(`Failed to re-fetch order items: ${fetchItemsError.message}`);
        
        const allItemsReceived = updatedItems.every(item => {
            return (item.quantity_received || 0) >= item.quantity;
        });

        if (allItemsReceived) {
            const { error: orderStatusError } = await supabase
                .from('purchase_orders')
                .update({ status: OrderStatus.Completed })
                .eq('id', order.id);
            if (orderStatusError) throw new Error(`Failed to update order status: ${orderStatusError.message}`);
        }

        toast({
            title: 'Items Received!',
            description: `${itemsToProcess.length} item(s) have been successfully recorded and stock updated.`,
        });
        onOrderReceived();

    } catch (error) {
        toast({
            title: 'Error Receiving Items',
            description: (error as Error).message,
            variant: 'destructive',
        });
    } finally {
        setIsSubmitting(false);
    }
  };

  const currentReceiveItems = Array.from(receiveItems.values());
  const canSubmit = currentReceiveItems.some(item => item.new_receive_qty > 0);

  if (loading) {
    return <div className="p-4"><Skeleton className="h-40 w-full" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-md border">
        <div className="relative w-full overflow-auto max-h-[60vh]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Ordered</TableHead>
                <TableHead>Received</TableHead>
                <TableHead>UoM</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead>Total Price</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead className="w-[150px]">Receive Now</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentReceiveItems.length > 0 ? (
                currentReceiveItems.map((item) => (
                  <TableRow key={item.id} className={item.already_received_qty >= item.ordered_qty ? 'bg-muted/50' : ''}>
                    <TableCell className="font-medium flex items-center gap-4">
                       <img 
                          src={item.image_url || 'https://placehold.co/60'} 
                          alt={item.item_name} 
                          className="w-12 h-12 object-cover rounded-md" 
                        />
                        <span>{item.item_name}</span>
                    </TableCell>
                    <TableCell>{item.ordered_qty}</TableCell>
                    <TableCell>{item.already_received_qty}</TableCell>
                    <TableCell>{item.unit_of_measure}</TableCell>
                    <TableCell>${Number(item.unit_price || 0).toFixed(2)}</TableCell>
                    <TableCell>${Number(item.total_price || 0).toFixed(2)}</TableCell>
                    <TableCell>{item.currency}</TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        max={item.ordered_qty - item.already_received_qty}
                        value={item.new_receive_qty}
                        onChange={(e) => handleItemChange(item.id, 'new_receive_qty', e.target.value)}
                        className="w-full"
                        placeholder="0"
                        disabled={item.already_received_qty >= item.ordered_qty}
                      />
                    </TableCell>
                     <TableCell>
                       <Textarea
                          value={item.remarks}
                          onChange={(e) => handleItemChange(item.id, 'remarks', e.target.value)}
                          placeholder="e.g. Partial delivery"
                          className="w-full"
                          rows={1}
                          disabled={item.already_received_qty >= item.ordered_qty}
                        />
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={9} className="h-24 text-center">
                    No items found in this order.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
       <div className="flex justify-end">
           <Button onClick={handleConfirmReceive} disabled={isSubmitting || !canSubmit}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PackageCheck className="mr-2" />}
              {isSubmitting ? 'Processing...' : 'Confirm Receive'}
          </Button>
       </div>
    </div>
  );
}
