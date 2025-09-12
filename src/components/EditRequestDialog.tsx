

'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PurchaseRequestItem, PurchaseRequest } from '@/types';
import { RequestStatus } from '@/types';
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

interface EditRequestDialogProps {
  request: PurchaseRequest;
  onRequestUpdated: () => void;
}

type EditableRequestItem = PurchaseRequestItem & {
  spare_parts: {
    item_code: string;
    item_name: string;
    image_url?: string;
    unit_of_measure?: string;
  }
};

export function EditRequestDialog({ request, onRequestUpdated }: EditRequestDialogProps) {
  const [loading, setLoading] = useState(true);
  const [requestItems, setRequestItems] = useState<Map<string, EditableRequestItem>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const isEditable = useMemo(() => {
    return ![RequestStatus.Confirmed, RequestStatus.Completed, RequestStatus.Cancelled, RequestStatus.Processing].includes(request.status)
  }, [request.status]);

  useEffect(() => {
    const fetchRequestDetails = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('purchase_request_items')
          .select(`
            *,
            spare_parts (
                item_code,
                item_name,
                image_url,
                unit_of_measure
            )
          `)
          .eq('purchase_request_id', request.id);

        if (error) throw error;
        
        if (data) {
          const itemsMap = new Map(data.map(item => {
            const newItem = { ...item } as EditableRequestItem;
            if (!newItem.item_name) {
              newItem.item_name = newItem.spare_parts.item_name;
            }
            if (!newItem.image_url) {
              newItem.image_url = newItem.spare_parts.image_url;
            }
            return [item.id, newItem];
          }));
          setRequestItems(itemsMap);
        }
      } catch (error) {
        toast({
          title: 'Error fetching request details',
          description: (error as Error).message,
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };

    if (request.id) {
      fetchRequestDetails();
    }
  }, [request.id, toast]);

  const handleItemChange = (itemId: string, field: 'quantity' | 'unit_price' | 'notes' | 'item_name' | 'image_url' | 'currency', value: string | number) => {
    setRequestItems(prev => {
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
    const updates = Array.from(requestItems.values()).map(item => ({
      id: item.id,
      purchase_request_id: item.purchase_request_id,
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
            .from('purchase_request_items')
            .upsert(updates);
        
        if (itemsError) throw itemsError;

        const { data: { user } } = await supabase.auth.getUser();
         if (!user) {
            toast({ title: 'Not authenticated', description: 'You must be logged in to update a request.', variant: 'destructive' });
            setIsSubmitting(false);
            return;
        }
        
        // After updating items, update the parent request's status
        const { error: requestError } = await supabase
          .from('purchase_requests')
          .update({ 
              status: RequestStatus.Updated, // Set status to Updated for re-approval
              updated_by: user.email,
              updated_date: new Date().toISOString()
            })
          .eq('id', request.id);

        if (requestError) throw requestError;


        toast({
            title: 'Request Updated!',
            description: 'The purchase request has been successfully updated and sent for re-approval.',
        });
        onRequestUpdated();

    } catch (error) {
        toast({
            title: 'Error Updating Request',
            description: (error as Error).message,
            variant: 'destructive',
        });
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const currentRequestItems = useMemo(() => Array.from(requestItems.values()), [requestItems]);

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
                <AlertTitle>Request Not Editable</AlertTitle>
                <AlertDescription>
                    This request has a status of "{request.status}" and can no longer be edited.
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
                <TableHead className="w-[120px]">Request Qty</TableHead>
                <TableHead className="w-[150px]">Unit Price</TableHead>
                <TableHead className="w-[150px]">Total Price</TableHead>
                <TableHead className="w-[120px]">Currency</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentRequestItems.length > 0 ? (
                currentRequestItems.map((item) => (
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
                    No items found in this request.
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
