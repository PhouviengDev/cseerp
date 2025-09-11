
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PurchaseRequest, PurchaseRequestItem, SparePart, Transaction } from '@/types';
import { TransactionType, RequestStatus, ApprovalStatus } from '@/types';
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

interface ReceiveRequestDialogProps {
  request: PurchaseRequest;
  onRequestReceived: () => void;
}

type EditableReceiveItem = {
  id: string;
  item_name: string;
  image_url?: string;
  requested_qty: number;
  already_ordered_qty: number;
  new_receive_qty: number;
  remarks: string;
  spare_part_id: string;
  unit_of_measure?: string;
  unit_price?: number;
  total_price?: number;
  currency?: string;
};

// This component is now misnamed, but we'll keep it for now to avoid breaking things.
// It should be ReceiveRequestDialog
export function ReceiveOrderDialog({ request, onRequestReceived: onOrderReceived }: ReceiveRequestDialogProps) {
  const [loading, setLoading] = useState(false);
  const [receiveItems, setReceiveItems] = useState<Map<string, EditableReceiveItem>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const itemsMap = new Map(
      request.purchase_request_items.map((item) => [
        item.id,
        {
          id: item.id,
          item_name: item.item_name || item.spare_parts.item_name,
          image_url: item.image_url || item.spare_parts.image_url,
          requested_qty: item.quantity,
          already_ordered_qty: item.quantity_ordered || 0,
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
  }, [request]);

  const handleItemChange = (itemId: string, field: 'new_receive_qty' | 'remarks', value: string | number) => {
    setReceiveItems((prev) => {
      const newItems = new Map(prev);
      const item = newItems.get(itemId);
      if (!item) return prev;

      if (field === 'new_receive_qty') {
        const numValue = Number(value);
        if (isNaN(numValue) || numValue < 0) return prev;
        const maxReceivable = item.requested_qty - item.already_ordered_qty;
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
        toast({ title: 'No items to process', description: 'Please enter a quantity for at least one item.' });
        setIsSubmitting(false);
        return;
    }

    try {
        // This logic is now part of generating a Purchase Order, not receiving.
        // This component might be deprecated or changed to "Create Order from Request".
        // For now, let's pretend it creates a PO.

        toast({
            title: 'Functionality Changed',
            description: 'This action will soon generate a Purchase Order. For now, no action is taken.',
        });
        onOrderReceived();

    } catch (error) {
        toast({
            title: 'Error Processing Request',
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
                <TableHead>Requested</TableHead>
                <TableHead>Ordered</TableHead>
                <TableHead>UoM</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead>Total Price</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead className="w-[150px]">Order Now Qty</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentReceiveItems.length > 0 ? (
                currentReceiveItems.map((item) => (
                  <TableRow key={item.id} className={item.already_ordered_qty >= item.requested_qty ? 'bg-muted/50' : ''}>
                    <TableCell className="font-medium flex items-center gap-4">
                       <img 
                          src={item.image_url || 'https://placehold.co/60'} 
                          alt={item.item_name} 
                          className="w-12 h-12 object-cover rounded-md" 
                        />
                        <span>{item.item_name}</span>
                    </TableCell>
                    <TableCell>{item.requested_qty}</TableCell>
                    <TableCell>{item.already_ordered_qty}</TableCell>
                    <TableCell>{item.unit_of_measure}</TableCell>
                    <TableCell>${Number(item.unit_price || 0).toFixed(2)}</TableCell>
                    <TableCell>${Number(item.total_price || 0).toFixed(2)}</TableCell>
                    <TableCell>{item.currency}</TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        max={item.requested_qty - item.already_ordered_qty}
                        value={item.new_receive_qty}
                        onChange={(e) => handleItemChange(item.id, 'new_receive_qty', e.target.value)}
                        className="w-full"
                        placeholder="0"
                        disabled={item.already_ordered_qty >= item.requested_qty}
                      />
                    </TableCell>
                     <TableCell>
                       <Textarea
                          value={item.remarks}
                          onChange={(e) => handleItemChange(item.id, 'remarks', e.target.value)}
                          placeholder="e.g. Partial order"
                          className="w-full"
                          rows={1}
                          disabled={item.already_ordered_qty >= item.requested_qty}
                        />
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={9} className="h-24 text-center">
                    No items found in this request.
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
              {isSubmitting ? 'Processing...' : 'Create Purchase Order'}
          </Button>
       </div>
    </div>
  );
}

