

'use client';

import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import { ChevronsUpDown, Check, Replace } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState, useMemo } from 'react';
import type { SparePart, Location, PartType } from '@/types';
import { TransactionType } from '@/types';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Skeleton } from './ui/skeleton';


const formSchema = z.object({
  part_type: z.enum(['spare_parts', 'consumable_parts', 'asset_parts'], { required_error: 'Part type is required.' }),
  part_id: z.string().min(1, 'You must select a part to transfer.'),
  source_location_id: z.string(),
  destination_location_id: z.string().min(1, 'You must select a destination.'),
  quantity: z.coerce.number().min(1, 'Quantity must be at least 1.'),
  remarks: z.string().optional(),
});

type TransferFormValues = z.infer<typeof formSchema>;

export function TransferForm() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [allParts, setAllParts] = useState<SparePart[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [isItemSelectorOpen, setItemSelectorOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);

  const form = useForm<TransferFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        part_type: 'spare_parts',
        part_id: '',
        remarks: '',
        quantity: 1,
        destination_location_id: '',
    },
  });

  const partType = form.watch('part_type');

  useEffect(() => {
    async function fetchInitialData() {
        setLoading(true);
        try {
            const [
                { data: sparePartsData, error: spError },
                { data: consumablePartsData, error: cpError },
                { data: assetPartsData, error: apError },
                { data: locationsData, error: locError },
            ] = await Promise.all([
                supabase.from('spare_parts').select('*, locations(id, name)'),
                supabase.from('consumable_parts').select('*, locations(id, name)'),
                supabase.from('asset_parts').select('*, locations(id, name)'),
                supabase.from('locations').select('*').order('name'),
            ]);

            if (spError || cpError || apError || locError) throw spError || cpError || apError || locError;

            const combinedParts = [
                ...(sparePartsData || []).map(p => ({...p, part_type: 'spare_parts'})),
                ...(consumablePartsData || []).map(p => ({...p, part_type: 'consumable_parts'})),
                ...(assetPartsData || []).map(p => ({...p, part_type: 'asset_parts'})),
            ];
            
            setAllParts(combinedParts as any);
            setLocations(locationsData || []);
        } catch(error) {
             toast({ title: 'Error fetching data', description: (error as Error).message, variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    }
    fetchInitialData();
  }, [toast]);
  
  const filteredParts = useMemo(() => {
    return allParts.filter((p: any) => p.part_type === partType);
  }, [allParts, partType]);

  const handlePartSelect = (partId: string) => {
    const part = allParts.find(p => p.id === partId);
    if(part) {
        setSelectedPart(part);
        form.reset({ // Reset the form with new defaults
            part_type: partType,
            part_id: part.id,
            source_location_id: part.location_id || '',
            destination_location_id: '',
            quantity: 1,
            remarks: ''
        });

        if (part.location_id === form.getValues('destination_location_id')) {
            form.setValue('destination_location_id', '');
        }
        form.trigger('part_id');
    }
    setItemSelectorOpen(false);
  }

  const availableLocations = useMemo(() => {
    return locations.filter(loc => loc.id !== selectedPart?.location_id);
  }, [locations, selectedPart]);


  async function onSubmit(values: TransferFormValues) {
    if (!selectedPart) {
      toast({ title: "Error", description: "No part selected for transfer.", variant: "destructive" });
      return;
    }

    if (values.quantity > (selectedPart.remaining_quantity || 0)) {
        form.setError('quantity', { type: 'manual', message: 'Transfer quantity cannot exceed remaining quantity.'});
        return;
    }
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('You must be logged in to perform a transfer.');

    try {
        // --- Transactional Logic ---
        let { data: destPart, error: findError } = await supabase
            .from(values.part_type)
            .select('*')
            .eq('item_code', selectedPart.item_code!)
            .eq('location_id', values.destination_location_id)
            .single();

        // If part does not exist at destination, create it
        if (findError && findError.code === 'PGRST116') {
            const { id, created_at, user_id, locations, groups, stocks, types, remaining_quantity, ...newPartData } = selectedPart;
            
            const partToCreate: any = {
                ...newPartData,
                location_id: values.destination_location_id,
                opening_balance_quantity: 0,
                opening_balance_value: 0,
                received_quantity: 0,
                total_quantity: 0,
                issued_quantity: 0,
                remaining_quantity: 0,
                user_id: user.id,
            };
            
            // Remove asset-specific fields if not an asset
            if (values.part_type !== 'asset_parts') {
                delete partToCreate.type_id;
                delete partToCreate.color;
                delete partToCreate.department;
                delete partToCreate.owner;
            }
             delete partToCreate.part_type; // remove internal-only field
            
            const { data: createdPart, error: createError } = await supabase
                .from(values.part_type)
                .insert(partToCreate)
                .select()
                .single();

            if (createError) {
                throw new Error(`Failed to create part record at destination: ${createError.message}`);
            }
            destPart = createdPart;
        } else if (findError) {
            throw new Error(`Error finding part at destination: ${findError.message}`);
        }

        // 2. Decrement quantity from the source part record
        const newSourceRemaining = (selectedPart.remaining_quantity || 0) - values.quantity;
        const { error: sourceUpdateError } = await supabase
            .from(values.part_type)
            .update({ remaining_quantity: newSourceRemaining })
            .eq('id', selectedPart.id);

        if (sourceUpdateError) throw new Error(`Failed to update source inventory: ${sourceUpdateError.message}`);

        // 3. Increment quantity at the destination part record
        const newDestRemaining = (destPart!.remaining_quantity || 0) + values.quantity;
         const { error: destUpdateError } = await supabase
            .from(values.part_type)
            .update({ remaining_quantity: newDestRemaining })
            .eq('id', destPart!.id);

        if (destUpdateError) throw new Error(`Failed to update destination inventory: ${destUpdateError.message}`);

        
        // 4. Log the two-part transfer transaction (Issue and Receive)
        const sourceLocation = locations.find(l => l.id === selectedPart.location_id);
        const destLocation = locations.find(l => l.id === values.destination_location_id);
        const now = new Date().toISOString();
        const transferRemark = `Transfer from ${sourceLocation?.name} to ${destLocation?.name}. ${values.remarks || ''}`.trim();

        const transactionsToInsert = [
            // Issue from source
            {
                user_id: user.id,
                transaction_type: TransactionType.Issue,
                part_type: values.part_type,
                item_code: selectedPart.item_code,
                item_name: selectedPart.item_name,
                image_url: selectedPart.image_url,
                issued_quantity: values.quantity,
                location_name: sourceLocation?.name,
                location_id: sourceLocation?.id,
                issue_date: now,
                issued_by: user.email,
                remarks: transferRemark,
                unit_price: selectedPart.unit_price_usd,
                total_price_usd: (selectedPart.unit_price_usd || 0) * values.quantity,
            },
             // Receive at destination
            {
                user_id: user.id,
                transaction_type: TransactionType.Receive,
                part_type: values.part_type,
                item_code: selectedPart.item_code,
                item_name: selectedPart.item_name,
                image_url: selectedPart.image_url,
                received_quantity: values.quantity,
                location_name: destLocation?.name,
                location_id: destLocation?.id,
                receiving_datetime: now,
                received_by: user.email,
                remarks: transferRemark,
                unit_price: selectedPart.unit_price_usd,
                total_price: (selectedPart.unit_price_usd || 0) * values.quantity,
            }
        ];

        const { error: transactionError } = await supabase.from('transactions').insert(transactionsToInsert);
        if (transactionError) throw new Error(`Failed to log transfer: ${transactionError.message}`);


        toast({
            title: 'Transfer Successful!',
            description: `${values.quantity} of "${selectedPart.item_name}" moved.`,
        });
        
        // Reset form and refetch data
        form.reset();
        setSelectedPart(null);
        // This is a simplified refresh, a full page reload might be better in a real app
        const currentPartType = values.part_type;
        const { data, error } = await supabase.from(currentPartType).select('*, locations(id, name)');
        if (data) {
           setAllParts(prev => [...prev.filter((p: any) => p.part_type !== currentPartType), ...data.map(p => ({...p, part_type: currentPartType}))] as any)
        }

    } catch (error) {
      toast({
        title: 'Error during transfer',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }
  
  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-10 w-32 self-end" />
      </div>
    )
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8" key={selectedPart?.id || 'new'}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField
                control={form.control}
                name="part_type"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>Part Type</FormLabel>
                    <Select onValueChange={(value) => { field.onChange(value); setSelectedPart(null); form.reset({ part_type: value as PartType, part_id: '', remarks: '', quantity: 1, destination_location_id: '' }); }} value={field.value}>
                    <FormControl>
                        <SelectTrigger>
                        <SelectValue />
                        </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                        <SelectItem value="spare_parts">Spare Part</SelectItem>
                        <SelectItem value="consumable_parts">Consumable</SelectItem>
                        <SelectItem value="asset_parts">Asset</SelectItem>
                    </SelectContent>
                    </Select>
                    <FormMessage />
                </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="part_id"
                render={({ field }) => (
                <FormItem className="flex flex-col">
                    <FormLabel>Select Part to Transfer</FormLabel>
                    <Popover open={isItemSelectorOpen} onOpenChange={setItemSelectorOpen}>
                    <PopoverTrigger asChild>
                        <FormControl>
                        <Button
                            variant="outline"
                            role="combobox"
                            className={cn("w-full justify-between", !field.value && "text-muted-foreground")}
                        >
                            {selectedPart ? `${selectedPart.item_name} (${selectedPart.item_code})` : "Select item"}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                        </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                        <Command>
                        <CommandInput placeholder="Search item..." />
                        <CommandList>
                            <CommandEmpty>No parts found for this type.</CommandEmpty>
                            <CommandGroup>
                            {filteredParts.map((part) => (
                                <CommandItem
                                value={`${part.item_code!} ${part.item_name!}`}
                                key={part.id}
                                onSelect={() => handlePartSelect(part.id)}
                                >
                                <Check className={cn("mr-2 h-4 w-4", part.id === field.value ? "opacity-100" : "opacity-0")} />
                                {part.item_name} ({part.item_code}) - {part.locations?.name}
                                </CommandItem>
                            ))}
                            </CommandGroup>
                        </CommandList>
                        </Command>
                    </PopoverContent>
                    </Popover>
                    <FormMessage />
                </FormItem>
                )}
            />
        </div>
        {selectedPart && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormItem>
                    <FormLabel>From Location</FormLabel>
                    <Input readOnly value={selectedPart.locations?.name || 'N/A'} />
                </FormItem>
                <FormItem>
                    <FormLabel>Remaining Quantity</FormLabel>
                    <Input readOnly type="number" value={selectedPart.remaining_quantity || 0} />
                </FormItem>
                <FormField
                    control={form.control}
                    name="destination_location_id"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>To Location</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                            <SelectTrigger>
                            <SelectValue placeholder="Select a destination" />
                            </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            {availableLocations.map(loc => (
                                <SelectItem key={loc.id} value={loc.id}>
                                    {loc.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                 <FormField
                    control={form.control}
                    name="quantity"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>Quantity to Transfer</FormLabel>
                        <FormControl>
                        <Input type="number" placeholder="0" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                 <FormField
                    control={form.control}
                    name="remarks"
                    render={({ field }) => (
                    <FormItem className="md:col-span-2">
                        <FormLabel>Remarks</FormLabel>
                        <FormControl>
                        <Textarea placeholder="Reason for transfer..." {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                    )}
                />
            </div>
        )}
        <div className="flex justify-end">
            <Button type="submit" disabled={form.formState.isSubmitting || !selectedPart}>
                 <Replace className="mr-2 h-4 w-4" />
                {form.formState.isSubmitting ? 'Transferring...' : 'Confirm Transfer'}
            </Button>
        </div>
      </form>
    </Form>
  );
}



