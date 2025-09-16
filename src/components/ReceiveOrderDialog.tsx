

'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import type { PurchaseOrder, PartType, PurchaseOrderItem } from '@/types';
import { TransactionType, OrderStatus } from '@/types';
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
  spare_part_id: string; // This is the generic part_id
  part_type: PartType;
  unit_of_measure?: string;
  unit_price?: number;
  item_code?: string;
};

export function ReceiveOrderDialog({ order, onOrderReceived }: ReceiveOrderDialogProps) {
  const [loading, setLoading] = useState(false);
  const [receiveItems, setReceiveItems] = useState<Map<string, EditableReceiveItem>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const itemsMap = new Map(
      order.purchase_order_items.map((item: PurchaseOrderItem) => [
        item.id,
        {
          id: item.id,
          item_name: item.item_name || '',
          image_url: item.image_url,
          ordered_qty: item.quantity,
          already_received_qty: item.quantity_received || 0,
          new_receive_qty: 0,
          remarks: '',
          spare_part_id: item.spare_part_id,
          part_type: item.part_type!,
          unit_of_measure: item.spare_parts?.unit_of_measure,
          unit_price: item.unit_price,
          item_code: item.spare_parts?.item_code,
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
    
    const now = new Date().toISOString();

    try {
      // 1. Create Transaction records for each received item
      const transactionsToInsert = itemsToProcess.map(item => ({
        user_id: user.id,
        transaction_type: TransactionType.Receive,
        part_type: item.part_type,
        item_code: item.item_code,
        item_name: item.item_name,
        image_url: item.image_url,
        received_quantity: item.new_receive_qty,
        unit_price: item.unit_price,
        total_price: (item.unit_price || 0) * item.new_receive_qty,
        currency: 'USD', // Assuming USD for now
        received_by: user.email,
        receiving_datetime: now,
        remarks: item.remarks,
        pr_code: order.id, // Link to the PO
        location_id: order.location_id,
        location_name: order.locations?.name,
      }));

      const { error: transactionError } = await supabase.from('transactions').insert(transactionsToInsert);
      if (transactionError) throw transactionError;

      // 2. Update quantity_received on each PurchaseOrderItem
      const itemUpdates = itemsToProcess.map(item => 
        supabase
          .from('purchase_order_items')
          .update({ quantity_received: item.already_received_qty + item.new_receive_qty })
          .eq('id', item.id)
      );
      await Promise.all(itemUpdates);
      
      // 3. Update the correct inventory table for each item
      const catalogUpdates = itemsToProcess.map(async (item) => {
        if (!item.part_type) return;

        const { data: part, error: partError } = await supabase
            .from(item.part_type)
            .select('received_quantity, total_quantity, remaining_quantity, opening_balance_quantity, issued_quantity')
            .eq('id', item.spare_part_id) // spare_part_id is the generic part_id
            .single();
            
        if (partError || !part) return;

        const newReceived = (part.received_quantity || 0) + item.new_receive_qty;
        const newTotal = (part.opening_balance_quantity || 0) + newReceived;
        const newRemaining = newTotal - (part.issued_quantity || 0);

        return supabase
          .from(item.part_type)
          .update({
            received_quantity: newReceived,
            total_quantity: newTotal,
            remaining_quantity: newRemaining,
          })
          .eq('id', item.spare_part_id);
      });
      await Promise.all(catalogUpdates);


      // 4. Update the main Purchase Order status
      const allItems = Array.from(receiveItems.values()).map(item => ({
        ...item,
        already_received_qty: item.already_received_qty + (itemsToProcess.find(p => p.id === item.id)?.new_receive_qty || 0)
      }));

      const isOrderComplete = allItems.every(item => item.already_received_qty >= item.ordered_qty);
      const newOrderStatus = isOrderComplete ? OrderStatus.Completed : OrderStatus.Confirmed;
      
      const { error: orderUpdateError } = await supabase
        .from('purchase_orders')
        .update({ status: newOrderStatus, updated_date: now, updated_by: user.email })
        .eq('id', order.id);
      
      if(orderUpdateError) throw orderUpdateError;


      toast({
          title: 'Items Received!',
          description: `Successfully recorded ${itemsToProcess.length} item(s) and updated the catalog.`,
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
  
  const currentReceiveItems = useMemo(() => Array.from(receiveItems.values()), [receiveItems]);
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
                <TableHead className="w-[150px]">Receive Now Qty</TableHead>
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
                    <TableCell>{item.unit_of_measure || 'N/A'}</TableCell>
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
                          placeholder="e.g. Received in good condition"
                          className="w-full"
                          rows={1}
                          disabled={item.already_received_qty >= item.ordered_qty}
                        />
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">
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
              {isSubmitting ? 'Receiving...' : 'Confirm Received Items'}
          </Button>
       </div>
    </div>
  );
}
