

'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { SparePart, Location, PartType } from '@/types';
import { RequestStatus } from '@/types';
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
import { Send, PlusCircle, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Label } from './ui/label';

type RequestItem = {
  part: SparePart;
  quantity: number;
  notes: string;
};

interface CreateRequestDialogProps {
    onRequestCreated: () => void;
}

export function CreateRequestDialog({ onRequestCreated }: CreateRequestDialogProps) {
  const [loading, setLoading] = useState(true);
  const [allParts, setAllParts] = useState<SparePart[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string | undefined>(undefined);
  const [selectedPartType, setSelectedPartType] = useState<PartType>('spare_parts');
  const [requestItems, setRequestItems] = useState<Map<string, RequestItem>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPartSelectorOpen, setPartSelectorOpen] = useState(false);

  const { toast } = useToast();
  
  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      try {
        const [
          { data: sparePartsData, error: spError },
          { data: consumablePartsData, error: cpError },
          { data: assetPartsData, error: apError },
          { data: locationsData, error: locationsError },
        ] = await Promise.all([
           supabase.from('spare_parts').select('*, locations(*)').order('item_code', { ascending: true }),
           supabase.from('consumable_parts').select('*, locations(*)').order('item_code', { ascending: true }),
           supabase.from('asset_parts').select('*, locations(*)').order('item_code', { ascending: true }),
           supabase.from('locations').select('*').order('name', { ascending: true })
        ]);

        if (spError || cpError || apError || locationsError) {
          throw spError || cpError || apError || locationsError;
        }

        const combinedParts = [
          ...(sparePartsData || []).map(p => ({...p, part_type: 'spare_parts'})),
          ...(consumablePartsData || []).map(p => ({...p, part_type: 'consumable_parts'})),
          ...(assetPartsData || []).map(p => ({...p, part_type: 'asset_parts'})),
        ]
        setAllParts(combinedParts as any);
        if (locationsData) setLocations(locationsData);

      } catch (error) {
        toast({
          title: 'Error fetching data',
          description: (error as Error).message,
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };
    fetchInitialData();
  }, [toast]);
  
  const filteredParts = useMemo(() => {
    if (!selectedLocationId || !selectedPartType) return [];
    return allParts.filter(part => part.location_id === selectedLocationId && (part as any).part_type === selectedPartType);
  }, [allParts, selectedLocationId, selectedPartType]);
  
  const addPartToRequest = (part: SparePart) => {
     setRequestItems(prev => {
      if (prev.has(part.id)) {
        toast({ title: 'Item already in request', description: `${part.item_name} is already in the purchase request.` });
        return prev;
      }
      const newItems = new Map(prev);
      newItems.set(part.id, { part, quantity: 1, notes: '' });
      return newItems;
    });
    setPartSelectorOpen(false);
  }

  const removePartFromRequest = (partId: string) => {
    setRequestItems(prev => {
      const newItems = new Map(prev);
      newItems.delete(partId);
      return newItems;
    });
  }


  const handleRequestItemChange = (partId: string, field: 'quantity' | 'notes', value: string | number) => {
    setRequestItems(prev => {
      const newItems = new Map(prev);
      const item = newItems.get(partId);
      if (!item) return prev;

      if (field === 'quantity') {
        const quantity = Number(value);
        item.quantity = isNaN(quantity) || quantity < 0 ? 0 : quantity;
      } else {
        item.notes = String(value);
      }

      newItems.set(partId, item);
      return newItems;
    });
  };

  const handleCreateRequest = async () => {
    setIsSubmitting(true);
    const requestData = Array.from(requestItems.values()).filter(item => item.quantity > 0);

    if (requestData.length === 0) {
        toast({
            title: 'Request is empty',
            description: 'Please add items with a quantity greater than zero.',
            variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
    }

    if (!selectedLocationId) {
        toast({
            title: 'Location not selected',
            description: 'Please select a destination location for the request.',
            variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
    }
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
         toast({ title: 'Not authenticated', description: 'You must be logged in to create a request.', variant: 'destructive' });
         setIsSubmitting(false);
         return;
    }

    try {
        const now = new Date().toISOString();
        // 1. Create the main purchase request record
        const { data: request, error: requestError } = await supabase
            .from('purchase_requests')
            .insert({
                user_id: user.id,
                submitted_by: user.email,
                request_date: now,
                order_date: now, // Legacy column to prevent crash
                status: RequestStatus.Submitted,
                total_items: requestData.length,
                location_id: selectedLocationId
            })
            .select()
            .single();

        if (requestError) throw requestError;

        // 2. Create the items for that request
        const itemsToInsert = requestData.map(item => ({
            purchase_request_id: request.id,
            spare_part_id: item.part.id, // This is not a strict FK anymore, just for reference
            quantity: item.quantity,
            unit_price: item.part.unit_price_usd || 0,
            notes: item.notes,
            part_type: (item.part as any).part_type,
            item_name: item.part.item_name,
            image_url: item.part.image_url,
            currency: item.part.original_currency || 'USD',
        }));
        
        const { error: itemsError } = await supabase
            .from('purchase_request_items')
            .insert(itemsToInsert);
        
        if (itemsError) throw itemsError;


        toast({
            title: 'Request Submitted!',
            description: `Your request with ${requestData.length} item(s) has been created.`,
        });
        setRequestItems(new Map());
        onRequestCreated();
    } catch(error) {
         toast({
            title: 'Error Creating Request',
            description: (error as Error).message,
            variant: 'destructive',
        });
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const currentRequestItems = useMemo(() => Array.from(requestItems.values()), [requestItems]);

  return (
      <div className="space-y-4 h-full flex flex-col">
        <div className="p-4 border rounded-lg bg-card grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <Label htmlFor='location-select'>Destination Location</Label>
               <Select onValueChange={setSelectedLocationId} value={selectedLocationId}>
                <SelectTrigger id="location-select">
                  <SelectValue placeholder="Select a location..." />
                </SelectTrigger>
                <SelectContent>
                  {locations.map(loc => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
             <div>
              <Label htmlFor='part-type-select'>Part Type</Label>
               <Select onValueChange={(v) => setSelectedPartType(v as PartType)} value={selectedPartType}>
                <SelectTrigger id="part-type-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="spare_parts">Spare Parts</SelectItem>
                  <SelectItem value="consumable_parts">Consumables</SelectItem>
                  <SelectItem value="asset_parts">Assets</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Add Item to Request</Label>
              <Popover open={isPartSelectorOpen} onOpenChange={setPartSelectorOpen}>
                  <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full" disabled={!selectedLocationId}>
                          <PlusCircle className="mr-2" />
                          {selectedLocationId ? 'Search and add a part...' : 'Select a location first'}
                      </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                      <Command>
                          <CommandInput placeholder="Search by item code or name..." />
                          <CommandList>
                              <CommandEmpty>No part found for this location.</CommandEmpty>
                              <CommandGroup>
                                  {filteredParts.map((part) => (
                                      <CommandItem
                                          value={`${part.item_code} ${part.item_name}`}
                                          key={part.id}
                                          onSelect={() => addPartToRequest(part)}
                                          disabled={requestItems.has(part.id)}
                                      >
                                        {part.item_code} - {part.item_name}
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
          <div className="relative w-full overflow-auto max-h-[50vh]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">Item Code</TableHead>
                  <TableHead>Item Name</TableHead>
                  <TableHead className="w-[80px]">Image</TableHead>
                  <TableHead className="w-[100px]">Rem. Qty</TableHead>
                  <TableHead className="w-[80px]">UoM</TableHead>
                  <TableHead className="w-[120px]">Request Qty</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead className="w-[50px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentRequestItems.length > 0 ? (
                  currentRequestItems.map(({ part, quantity, notes }) => (
                    <TableRow key={part.id}>
                      <TableCell className="font-medium">{part.item_code || 'N/A'}</TableCell>
                      <TableCell className="font-medium">{part.item_name || 'N/A'}</TableCell>
                      <TableCell>
                        <img 
                            src={part.image_url || 'https://placehold.co/60'} 
                            alt={part.item_name || 'Part image'} 
                            className="w-12 h-12 object-cover rounded-md" 
                        />
                      </TableCell>
                      <TableCell>{part.remaining_quantity ?? 0}</TableCell>
                      <TableCell>{part.unit_of_measure || 'N/A'}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min="0"
                          value={quantity}
                          onChange={(e) => handleRequestItemChange(part.id, 'quantity', e.target.value)}
                          className="w-full"
                          placeholder="0"
                        />
                      </TableCell>
                      <TableCell>
                        <Textarea
                          value={notes}
                          onChange={(e) => handleRequestItemChange(part.id, 'notes', e.target.value)}
                          placeholder="Add a note..."
                          className="w-full"
                          rows={1}
                        />
                      </TableCell>
                       <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => removePartFromRequest(part.id)}>
                            <X className="h-4 w-4 text-red-500" />
                            <span className="sr-only">Remove</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center">
                      No items added to the request yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
         <div className="flex justify-end pt-4">
             <Button onClick={handleCreateRequest} disabled={isSubmitting || requestItems.size === 0}>
                <Send className="mr-2" />
                {isSubmitting ? 'Submitting...' : 'Create Request'}
            </Button>
         </div>
      </div>
  );
}
