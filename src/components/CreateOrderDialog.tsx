

'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import type { PurchaseRequest, PurchaseRequestItem, Supplier, PartType } from '@/types';
import { RequestStatus, OrderStatus } from '@/types';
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
import { useToast } from '@/hooks/use-toast';
import { Send, ChevronsUpDown, Check } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Label } from './ui/label';
import { Skeleton } from './ui/skeleton';
import { cn } from '@/lib/utils';
import { Checkbox } from './ui/checkbox';


type OrderItem = {
  item: PurchaseRequestItem;
  quantity: number;
};

interface CreateOrderDialogProps {
    requests?: PurchaseRequest[];
    onOrderCreated: () => void;
}

export function CreateOrderDialog({ requests, onOrderCreated }: CreateOrderDialogProps) {
  const [loading, setLoading] = useState(true);
  const [confirmedRequests, setConfirmedRequests] = useState<PurchaseRequest[]>(requests || []);
  const [selectedRequest, setSelectedRequest] = useState<PurchaseRequest | null>(null);
  const [orderItems, setOrderItems] = useState<Map<string, OrderItem>>(new Map());
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRequestSelectorOpen, setRequestSelectorOpen] = useState(false);
  const [supplierInfo, setSupplierInfo] = useState('');
  const [allSuppliers, setAllSuppliers] = useState<Supplier[]>([]);
  const [isSupplierSelectorOpen, setSupplierSelectorOpen] = useState(false);


  const { toast } = useToast();
  
  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      try {
        const fetchPromises = [
            supabase.from('suppliers').select('*').order('supplier_company_name', { ascending: true })
        ];

        if (!requests) {
             fetchPromises.push(
                supabase
                    .from('purchase_requests')
                    .select(`
                        *,
                        locations ( name, code ),
                        purchase_request_items ( * )
                    `)
                    .in('status', [RequestStatus.Confirmed, RequestStatus.Processing])
             );
        }

        const [
            { data: suppliersData, error: suppliersError },
            requestsResponse
        ] = await Promise.all(fetchPromises);

        if (suppliersError) throw suppliersError;
        setAllSuppliers(suppliersData || []);

        if (requestsResponse) {
            const { data: requestsData, error: requestsError } = requestsResponse;
            if (requestsError) throw requestsError;
            setConfirmedRequests(requestsData as any || []);
        }

      } catch (error) {
        toast({
          title: 'Error fetching initial data',
          description: (error as Error).message,
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };
    fetchInitialData();
  }, [requests, toast]);

  const handleRequestSelect = (requestId: string) => {
    const request = confirmedRequests.find(r => r.id === requestId);
    if(request) {
        setSelectedRequest(request);
        // Only include items that are confirmed and not yet processing
        const availableItems = request.purchase_request_items.filter(item => item.status === RequestStatus.Confirmed);
        const newOrderItems = new Map(
            availableItems.map(item => [item.id, { item: item, quantity: item.quantity }])
        );
        setOrderItems(newOrderItems);
        setSelectedItems(new Set()); // Reset selection
    }
    setRequestSelectorOpen(false);
  }

  const handleSupplierSelect = (supplierName: string) => {
    setSupplierInfo(supplierName);
    setSupplierSelectorOpen(false);
  }

  // Auto-select the request if it's passed as a prop
  useEffect(() => {
    if (requests && requests.length === 1 && confirmedRequests.length > 0 && !selectedRequest) {
      handleRequestSelect(requests[0].id);
    }
  }, [requests, confirmedRequests, selectedRequest]);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allItemIds = Array.from(orderItems.keys());
      setSelectedItems(new Set(allItemIds));
    } else {
      setSelectedItems(new Set());
    }
  };

  const handleItemSelect = (itemId: string, checked: boolean) => {
    setSelectedItems(prev => {
      const newSelected = new Set(prev);
      if (checked) {
        newSelected.add(itemId);
      } else {
        newSelected.delete(itemId);
      }
      return newSelected;
    });
  };

  const handleCreateOrder = async () => {
    if (!selectedRequest) {
        toast({ title: 'No request selected', description: 'Please select a purchase request to create an order from.', variant: 'destructive' });
        return;
    }
    
    setIsSubmitting(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
         toast({ title: 'Not authenticated', variant: 'destructive' });
         setIsSubmitting(false);
         return;
    }
    
    const itemsForOrder = Array.from(orderItems.values()).filter(oi => selectedItems.has(oi.item.id));

    if (itemsForOrder.length === 0) {
      toast({ title: 'No items selected', description: 'Please select at least one item to create an order.', variant: 'destructive' });
      setIsSubmitting(false);
      return;
    }

    try {
        // 1. Create the main Purchase Order
        const totalCost = itemsForOrder.reduce((acc, current) => acc + (current.item.unit_price || 0) * current.quantity, 0);

        const { data: newOrder, error: orderError } = await supabase
            .from('purchase_orders')
            .insert({
                user_id: user.id,
                order_date: new Date().toISOString(),
                status: OrderStatus.Submitted,
                total_items: itemsForOrder.length,
                total_cost: totalCost,
                submitted_by: user.email,
                location_id: selectedRequest.location_id,
                supplier_info: supplierInfo,
            })
            .select()
            .single();
        
        if (orderError) throw orderError;

        // 2. Create the Purchase Order Items
        const poItemsToInsert = itemsForOrder.map(oi => ({
            purchase_order_id: newOrder.id,
            spare_part_id: oi.item.spare_part_id, // Keep for reference
            purchase_request_id: selectedRequest.id, // Link back to the PR
            quantity: oi.quantity,
            unit_price: oi.item.unit_price,
            total_price: (oi.item.unit_price || 0) * oi.quantity,
            currency: oi.item.currency,
            notes: oi.item.notes,
            item_name: oi.item.item_name,
            image_url: oi.item.image_url,
            part_type: oi.item.part_type as PartType,
        }));

        const { error: poItemsError } = await supabase.from('purchase_order_items').insert(poItemsToInsert);

        if (poItemsError) throw poItemsError;

        // 3. Update the status of the selected Purchase Request Items to 'Processing'
        const itemIdsToUpdate = itemsForOrder.map(oi => oi.item.id);
        const { error: prItemUpdateError } = await supabase
            .from('purchase_request_items')
            .update({ status: RequestStatus.Processing })
            .in('id', itemIdsToUpdate);
        
        if (prItemUpdateError) throw prItemUpdateError;

        // 4. Check if the original Purchase Request is fully processed or now partially processed
        const { data: remainingItems } = await supabase
          .from('purchase_request_items')
          .select('id')
          .eq('purchase_request_id', selectedRequest.id)
          .eq('status', RequestStatus.Confirmed);
        
        const newRequestStatus = (remainingItems && remainingItems.length > 0) ? RequestStatus.Processing : RequestStatus.Completed;

        const { error: requestUpdateError } = await supabase
            .from('purchase_requests')
            .update({ status: newRequestStatus })
            .eq('id', selectedRequest.id);
        
        if (requestUpdateError) throw requestUpdateError;

        toast({
            title: 'Purchase Order Created!',
            description: `Order #${newOrder.id.substring(0,8)} has been successfully created.`,
        });
        onOrderCreated();

    } catch (error) {
         toast({
            title: 'Error Creating Order',
            description: (error as Error).message,
            variant: 'destructive',
        });
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const currentOrderItems = Array.from(orderItems.values());
  const totalCost = currentOrderItems
    .filter(oi => selectedItems.has(oi.item.id))
    .reduce((acc, {item, quantity}) => acc + (Number(item.unit_price || 0) * quantity), 0);

  const allItemsInTableSelected = orderItems.size > 0 && selectedItems.size === orderItems.size;

  return (
      <div className="space-y-4 h-full flex flex-col">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
                 <Label>Select Confirmed Purchase Request</Label>
                  <Popover open={isRequestSelectorOpen} onOpenChange={setRequestSelectorOpen}>
                      <PopoverTrigger asChild>
                        <Button
                            variant="outline"
                            role="combobox"
                            className="w-full justify-between"
                            disabled={!!requests} // Disable if a request is passed in
                        >
                            {selectedRequest
                            ? `#${selectedRequest.id.substring(0, 8)} - ${selectedRequest.locations?.name}`
                            : "Select a request..."}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                          <Command>
                              <CommandInput placeholder="Search request ID..." />
                              <CommandList>
                                  <CommandEmpty>No confirmed requests found.</CommandEmpty>
                                  <CommandGroup>
                                      {confirmedRequests.map((req) => (
                                          <CommandItem
                                              value={req.id}
                                              key={req.id}
                                              onSelect={() => handleRequestSelect(req.id)}
                                          >
                                            <Check className={cn("mr-2 h-4 w-4", selectedRequest?.id === req.id ? "opacity-100" : "opacity-0")} />
                                            #{req.id.substring(0, 8)} ({req.locations?.name})
                                          </CommandItem>
                                      ))}
                                  </CommandGroup>
                              </CommandList>
                          </Command>
                      </PopoverContent>
                  </Popover>
            </div>
             <div>
                <Label htmlFor='supplier-info'>Supplier Info</Label>
                 <Popover open={isSupplierSelectorOpen} onOpenChange={setSupplierSelectorOpen}>
                    <PopoverTrigger asChild>
                        <Button
                            variant="outline"
                            role="combobox"
                            className="w-full justify-between"
                        >
                            {supplierInfo || "Select a supplier or type to add..."}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                        <Command>
                           <CommandInput 
                                placeholder="Search supplier or add new..." 
                                value={supplierInfo}
                                onValueChange={setSupplierInfo}
                            />
                            <CommandList>
                                <CommandEmpty>No supplier found. You can add a new one by typing.</CommandEmpty>
                                <CommandGroup>
                                    {allSuppliers.map((supplier) => (
                                        <CommandItem
                                            value={supplier.supplier_company_name!}
                                            key={supplier.id}
                                            onSelect={() => handleSupplierSelect(supplier.supplier_company_name!)}
                                        >
                                          <Check className={cn("mr-2 h-4 w-4", supplierInfo === supplier.supplier_company_name ? "opacity-100" : "opacity-0")} />
                                          {supplier.supplier_company_name}
                                        </CommandItem>
                                    ))}
                                </CommandGroup>
                            </CommandList>
                        </Command>
                    </PopoverContent>
                </Popover>
            </div>
        </div>

        <div className="rounded-md border flex-grow overflow-hidden">
          <div className="relative w-full overflow-auto h-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px] px-4">
                    <Checkbox
                      checked={allItemsInTableSelected}
                      onCheckedChange={(checked) => handleSelectAll(checked as boolean)}
                      aria-label="Select all"
                    />
                  </TableHead>
                  <TableHead className="w-[80px]">Image</TableHead>
                  <TableHead>Item Name</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Unit Price</TableHead>
                   <TableHead>Total Price</TableHead>
                  <TableHead>Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                    <TableRow><TableCell colSpan={7}><Skeleton className="h-20 w-full"/></TableCell></TableRow>
                ) : currentOrderItems.length > 0 ? (
                  currentOrderItems.map(({ item, quantity }) => (
                    <TableRow key={item.id} data-state={selectedItems.has(item.id) && "selected"}>
                        <TableCell className="px-4">
                           <Checkbox
                            checked={selectedItems.has(item.id)}
                            onCheckedChange={(checked) => handleItemSelect(item.id, checked as boolean)}
                            aria-label={`Select item ${item.item_name}`}
                          />
                        </TableCell>
                        <TableCell>
                            <img src={item.image_url || 'https://placehold.co/60'} alt={item.item_name || ''} className="w-12 h-12 object-cover rounded-md"/>
                        </TableCell>
                        <TableCell className="font-medium">{item.item_name}</TableCell>
                        <TableCell>{quantity}</TableCell>
                        <TableCell>
                          {item.currency === 'LAK'
                            ? `${(item.unit_price || 0).toLocaleString()} ₭`
                            : item.currency === 'THB'
                            ? `${(item.unit_price || 0).toLocaleString()} ฿`
                            : `$${(item.unit_price || 0).toFixed(2)}`}
                        </TableCell>
                        <TableCell>
                           {item.currency === 'LAK'
                            ? `${((item.unit_price || 0) * quantity).toLocaleString()} ₭`
                            : item.currency === 'THB'
                            ? `${((item.unit_price || 0) * quantity).toLocaleString()} ฿`
                            : `$${((item.unit_price || 0) * quantity).toFixed(2)}`}
                        </TableCell>
                        <TableCell>{item.notes}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center">
                      {selectedRequest ? 'No available items in this request.' : 'Please select a purchase request to see its items.'}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
         <div className="flex justify-between items-center pt-4">
             <div className="text-lg font-bold">
                Total Estimated Cost: ${totalCost.toFixed(2)}
            </div>
             <Button onClick={handleCreateOrder} disabled={isSubmitting || !selectedRequest || selectedItems.size === 0}>
                <Send className="mr-2" />
                {isSubmitting ? 'Creating...' : 'Create Purchase Order'}
            </Button>
         </div>
      </div>
  );
}
