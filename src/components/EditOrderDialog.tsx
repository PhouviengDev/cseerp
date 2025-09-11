
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PurchaseOrderItem, PurchaseOrder } from '@/types';
import { OrderStatus } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Save, Loader2, AlertCircle } from 'lucide-react';
import { Skeleton } from './ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

interface EditOrderDialogProps {
  order: PurchaseOrder;
  onOrderUpdated: () => void;
}

type EditableOrderItem = PurchaseOrderItem & {
  spare_parts: {
    item_code: string;
    item_name: string;
    image_url?: string;
    unit_of_measure?: string;
  }
};

export function EditOrderDialog({ order, onOrderUpdated }: EditOrderDialogProps) {
  const [loading, setLoading] = useState(true);
  const [orderItems, setOrderItems] = useState<Map<string, EditableOrderItem>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const isEditable = useMemo(() => {
    return ![OrderStatus.Approved, OrderStatus.Completed, OrderStatus.Cancelled, OrderStatus.Updated, OrderStatus.Confirmed].includes(order.status)
  }, [order.status]);

  useEffect(() => {
    const fetchOrderDetails = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('purchase_order_items')
          .select(`
            *,
            spare_parts (
                item_code,
                item_name,
                image_url,
                unit_of_measure
            )
          `)
          .eq('purchase_order_id', order.id);

        if (error) throw error;
        
        if (data) {
          const itemsMap = new Map(data.map(item => {
            const newItem = { ...item } as EditableOrderItem;
            if (!newItem.item_name) {
              newItem.item_name = newItem.spare_parts.item_name;
            }
            if (!newItem.image_url) {
              newItem.image_url = newItem.spare_parts.image_url;
            }
            return [item.id, newItem];
          }));
          setOrderItems(itemsMap);
        }
      } catch (error) {
        toast({
          title: 'Error fetching order details',
          description: (error as Error).message,
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };

    if (order.id) {
      fetchOrderDetails();
    }
  }, [order.id, toast]);

  const handleItemChange = (itemId: string, field: 'quantity' | 'unit_price' | 'notes' | 'item_name' | 'image_url' | 'currency', value: string | number) => {
    setOrderItems(prev => {
      const newItems = new Map(prev);
      const item = newItems.get(itemId);
      if (!item) return prev;
      
      if (field === 'quantity' || field === 'unit_price') {
        const numValue = Number(value);
        if (isNaN(numValue) || numValue < 0) return prev;
        item[field] = numValue;
        item.total_price = (item.quantity || 0) * (item.unit_price || 0);
      } else {
        item[field] = String(value);
      }

      newItems.set(itemId, item);
      return newItems;
    });
  };

  const handleSaveChanges = async () => {
    setIsSubmitting(true);
    const updates = Array.from(orderItems.values()).map(item => ({
      id: item.id,
      purchase_order_id: item.purchase_order_id,
      spare_part_id: item.spare_part_id,
      quantity: item.quantity,
      unit_price: item.unit_price,
      notes: item.notes,
      item_name: item.item_name,
      image_url: item.image_url,
      total_price: item.total_price,
      currency: item.currency,
    }));

    try {
        const { error: itemsError } = await supabase
            .from('purchase_order_items')
            .upsert(updates);
        
        if (itemsError) throw itemsError;

        const { data: { user } } = await supabase.auth.getUser();
         if (!user) {
            toast({ title: 'Not authenticated', description: 'You must be logged in to update an order.', variant: 'destructive' });
            setIsSubmitting(false);
            return;
        }
        
        // After updating items, update the parent order's status
        const { error: orderError } = await supabase
          .from('purchase_orders')
          .update({ 
              status: OrderStatus.Updated,
              updated_by: user.email,
              updated_date: new Date().toISOString()
            })
          .eq('id', order.id);

        if (orderError) throw orderError;


        toast({
            title: 'Order Updated!',
            description: 'The purchase order has been successfully updated.',
        });
        onOrderUpdated();

    } catch (error) {
        toast({
            title: 'Error Updating Order',
            description: (error as Error).message,
            variant: 'destructive',
        });
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const currentOrderItems = useMemo(() => Array.from(orderItems.values()), [orderItems]);

  if (loading) {
    return (
        <div className="space-y-4 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-40 w-full" />
            <div className="flex justify-end">
                <Skeleton className="h-10 w-28" />
            </div>
        </div>
    )
  }

  return (
    <div className="space-y-6">
        {!isEditable && (
            <Alert variant="default" className="bg-yellow-50 border-yellow-200 text-yellow-800">
                <AlertCircle className="h-4 w-4 !text-yellow-500" />
                <AlertTitle>Order Not Editable</AlertTitle>
                <AlertDescription>
                    This order has a status of "{order.status}" and can no longer be edited.
                </AlertDescription>
            </Alert>
        )}
      <div className="rounded-md border">
        <div className="relative w-full overflow-auto max-h-[60vh]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">Image</TableHead>
                <TableHead>Item Name</TableHead>
                <TableHead className="w-[120px]">Order Qty</TableHead>
                <TableHead className="w-[150px]">Unit Price</TableHead>
                <TableHead className="w-[150px]">Total Price</TableHead>
                <TableHead className="w-[120px]">Currency</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentOrderItems.length > 0 ? (
                currentOrderItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex flex-col gap-2">
                         <img 
                          src={item.image_url || 'https://placehold.co/60'} 
                          alt={item.item_name || 'Part image'} 
                          className="w-12 h-12 object-cover rounded-md" 
                        />
                         <Input
                          type="text"
                          value={item.image_url ?? ''}
                          onChange={(e) => handleItemChange(item.id, 'image_url', e.target.value)}
                          className="w-full text-xs h-7"
                          placeholder="Image URL"
                          disabled={!isEditable}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">
                       <Input
                        type="text"
                        value={item.item_name ?? ''}
                        onChange={(e) => handleItemChange(item.id, 'item_name', e.target.value)}
                        className="w-full"
                        placeholder="Item Name"
                        disabled={!isEditable}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(item.id, 'quantity', e.target.value)}
                        className="w-full"
                        placeholder="0"
                        disabled={!isEditable}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unit_price ?? ''}
                        onChange={(e) => handleItemChange(item.id, 'unit_price', e.target.value)}
                        className="w-full"
                        placeholder="0.00"
                        disabled={!isEditable}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.total_price ?? ''}
                        className="w-full"
                        placeholder="0.00"
                        readOnly
                        disabled={!isEditable}
                      />
                    </TableCell>
                     <TableCell>
                      <Select 
                        value={item.currency || ''} 
                        onValueChange={(value) => handleItemChange(item.id, 'currency', value)}
                        disabled={!isEditable}
                      >
                        <SelectTrigger>
                            <SelectValue placeholder="Select"/>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="USD">USD</SelectItem>
                            <SelectItem value="LAK">LAK</SelectItem>
                            <SelectItem value="THB">THB</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                       <Textarea
                          value={item.notes ?? ''}
                          onChange={(e) => handleItemChange(item.id, 'notes', e.target.value)}
                          placeholder="Add a remark..."
                          className="w-full"
                          rows={1}
                          disabled={!isEditable}
                        />
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center">
                    No items found in this order.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
       <div className="flex justify-end">
           <Button onClick={handleSaveChanges} disabled={isSubmitting || !isEditable}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2" />}
              {isSubmitting ? 'Saving...' : 'Save Changes'}
          </Button>
       </div>
    </div>
  );
}
