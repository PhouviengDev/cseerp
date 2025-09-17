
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
import { CalendarIcon, ChevronsUpDown, Check } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import { ApprovalStatus } from '@/types';
import React, { useEffect, useState, useMemo } from 'react';
import type { SparePart, PartType, Location } from '@/types';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

const formSchema = z.object({
  part_type: z.enum(['spare_parts', 'consumable_parts', 'asset_parts']),
  item_code: z.string().min(1, "Please select an item."),
  item_name: z.string().min(2, 'Name must be at least 2 chars.'),
  unit_of_measure: z.string().optional(),
  unit_price: z.coerce.number().optional(),
  currency: z.string().optional(),
  location_id: z.string().optional(),
  remarks: z.string().optional(),
  
  // Receive specific
  pr_code: z.string().optional(),
  received_quantity: z.coerce.number().optional(),
  total_price: z.coerce.number().optional(),
  total_price_lak: z.coerce.number().optional(),
  received_by: z.string().optional(),
  receiving_type: z.string().optional(),
  receiving_datetime: z.date().optional(),
  
  // Issue specific
  issued_quantity: z.coerce.number().optional(),
  total_price_usd: z.coerce.number().optional(),
  requested_by: z.string().optional(),
  issued_by: z.string().optional(),
  issue_date: z.date().optional(),
  issue_time: z.string().optional(),
  
  // Universal
  remaining_quantity: z.coerce.number().optional(),
});

type CreateTransactionFormValues = z.infer<typeof formSchema>;

interface CreateTransactionFormProps {
  transactionType: 'Receive' | 'Issue';
  onTransactionCreated: () => void;
}

export function CreateTransactionForm({ transactionType, onTransactionCreated }: CreateTransactionFormProps) {
  const { toast } = useToast();
  const [allParts, setAllParts] = useState<SparePart[]>([]);
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const [isItemSelectorOpen, setItemSelectorOpen] = useState(false);
  
  const isReceive = transactionType === 'Receive';
  const isIssue = transactionType === 'Issue';

  const defaultValues: Partial<CreateTransactionFormValues> = {
    part_type: 'spare_parts',
    item_code: '',
    item_name: '',
    currency: 'USD',
    unit_price: 0,
    received_quantity: 0,
    issued_quantity: 0,
    total_price: 0,
  };

  const form = useForm<CreateTransactionFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

  const partType = form.watch('part_type');

  useEffect(() => {
    async function fetchAllParts() {
      const [
          { data: sparePartsData, error: spError },
          { data: consumablePartsData, error: cpError },
          { data: assetPartsData, error: apError },
          { data: locationsData, error: locError },
      ] = await Promise.all([
          supabase.from('spare_parts').select('*, locations(name)'),
          supabase.from('consumable_parts').select('*, locations(name)'),
          supabase.from('asset_parts').select('*, locations(name)'),
          supabase.from('locations').select('*'),
      ]);

      if(spError || cpError || apError || locError) {
          toast({ title: 'Error fetching data', description: (spError || cpError || apError || locError)?.message, variant: 'destructive' });
      } else {
        const combinedParts = [
          ...(sparePartsData || []).map(p => ({...p, part_type: 'spare_parts'})),
          ...(consumablePartsData || []).map(p => ({...p, part_type: 'consumable_parts'})),
          ...(assetPartsData || []).map(p => ({...p, part_type: 'asset_parts'})),
        ]
        setAllParts(combinedParts as any);
        setAllLocations(locationsData || []);
      }
    }
    fetchAllParts();
  }, [toast]);
  
  const filteredParts = useMemo(() => {
    return allParts.filter((p: any) => p.part_type === partType);
  }, [allParts, partType]);

  const received_quantity = form.watch('received_quantity');
  const issued_quantity = form.watch('issued_quantity');
  const unit_price = form.watch('unit_price');

  React.useEffect(() => {
    const qty = Number(isReceive ? received_quantity : issued_quantity) || 0;
    const price = Number(unit_price) || 0;
    const total = qty * price;
    if (isReceive) {
        form.setValue('total_price', total);
    } else if (isIssue) {
        form.setValue('total_price_usd', total);
    }
  }, [received_quantity, issued_quantity, unit_price, form, isReceive, isIssue]);
  
  const handlePartSelect = (itemCode: string) => {
    const selectedPart = allParts.find(p => p.item_code === itemCode && (p as any).part_type === partType);
    if(selectedPart) {
      form.setValue('item_code', selectedPart.item_code || '');
      form.setValue('item_name', selectedPart.item_name || '');
      form.setValue('unit_of_measure', selectedPart.unit_of_measure || '');
      form.setValue('unit_price', selectedPart.unit_price_usd || 0);
      form.setValue('remaining_quantity', selectedPart.remaining_quantity || 0);
      if(isIssue) {
        form.setValue('location_id', selectedPart.location_id || '');
      }
    }
    setItemSelectorOpen(false);
  }

  async function onSubmit(values: CreateTransactionFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in to create a record.');
      
      const partTable = values.part_type;
      const { data: selectedPart, error: partError } = await supabase
        .from(partTable)
        .select('*')
        .eq('item_code', values.item_code!)
        .eq('location_id', (isIssue ? values.location_id : form.getValues('location_id'))!)
        .single();
        
      if (partError && partError.code !== 'PGRST116') throw partError;


      if (isIssue) {
        if (!selectedPart) {
          toast({ title: 'Part not found', description: 'The selected part does not exist at the specified location.', variant: 'destructive' });
          return;
        }
        const originalRemaining = selectedPart.remaining_quantity || 0;
        if ((values.issued_quantity || 0) > originalRemaining) {
          toast({
              title: 'Insufficient stock',
              description: `Cannot issue ${values.issued_quantity} items. Only ${originalRemaining} remaining.`,
              variant: 'destructive',
          });
          return;
        }
      }
      
      const location = allLocations.find(l => l.id === values.location_id);

      const submissionValues = {
        ...values,
        image_url: selectedPart?.image_url || undefined,
        location_name: location?.name,
        transaction_type: transactionType,
        user_id: user.id,
        issue_date: values.issue_date?.toISOString().split('T')[0],
        receiving_datetime: values.receiving_datetime?.toISOString(),
        approval_status: ApprovalStatus.Approved, // Default to approved for now
      };

      const { error: insertError } = await supabase
        .from('transactions')
        .insert([submissionValues]);

      if (insertError) throw insertError;
      
      // Update catalog for Receive and Issue
      if ((isReceive || isIssue) && values.item_code && values.location_id) {
          if (isReceive) {
            let partToUpdate = selectedPart;
            if (!partToUpdate) {
                // If part does not exist at location, we need to create it.
                // We must find a representative part to copy from.
                const representativePart = allParts.find(p => p.item_code === values.item_code && (p as any).part_type === values.part_type);
                if (!representativePart) throw new Error("Could not find a representative part to create new inventory record.");
                
                const { id, created_at, locations, groups, stocks, types, ...newPartData } = representativePart;
                const { data: newDbPart, error: createError } = await supabase
                    .from(partTable)
                    .insert({
                        ...newPartData,
                        location_id: values.location_id,
                        opening_balance_quantity: 0,
                        opening_balance_value: 0,
                        received_quantity: 0,
                        issued_quantity: 0,
                        user_id: user.id,
                    })
                    .select()
                    .single();

                if (createError) throw new Error(`Failed to create part at destination: ${createError.message}`);
                partToUpdate = newDbPart;

            }
            
            const newReceived = (partToUpdate.received_quantity || 0) + (values.received_quantity || 0);
            const newTotal = (partToUpdate.opening_balance_quantity || 0) + newReceived;
            const newRemaining = newTotal - (partToUpdate.issued_quantity || 0);
            
            const { error: updateError } = await supabase
                .from(partTable)
                .update({ 
                    received_quantity: newReceived,
                    total_quantity: newTotal,
                    remaining_quantity: newRemaining,
                })
                .eq('id', partToUpdate.id);

            if (updateError) throw new Error(`Failed to update catalog: ${updateError.message}`);
          } else if (isIssue && selectedPart && values.issued_quantity) {
              const newIssued = (selectedPart.issued_quantity || 0) + values.issued_quantity;
              const newRemaining = (selectedPart.remaining_quantity || 0) - values.issued_quantity;
              const { error: updateError } = await supabase
                .from(partTable)
                .update({
                  issued_quantity: newIssued,
                  remaining_quantity: newRemaining,
                  issued_value_usd: (selectedPart.issued_value_usd || 0) + (values.total_price_usd || 0),
                  remaining_value_usd: (selectedPart.remaining_value_usd || 0) - (values.total_price_usd || 0),
                })
                .eq('id', selectedPart.id);

              if (updateError) throw new Error(`Failed to update catalog: ${updateError.message}`);
          }
      }

      toast({
        title: 'Success!',
        description: `New ${transactionType} transaction has been added.`,
      });
      onTransactionCreated();
    } catch (error) {
      toast({
        title: `Error creating ${transactionType} record`,
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }

  const renderReceiveFields = () => (
    <React.Fragment>
      <FormField control={form.control} name="received_quantity" render={({ field }) => (<FormItem><FormLabel>Received Quantity</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="unit_of_measure" render={({ field }) => (<FormItem><FormLabel>Unit of Measure</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="unit_price" render={({ field }) => (<FormItem><FormLabel>Unit Price</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="total_price" render={({ field }) => (<FormItem><FormLabel>Total Price</FormLabel><FormControl><Input type="number" step="0.01" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="currency" render={({ field }) => (<FormItem><FormLabel>Currency</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select currency" /></SelectTrigger></FormControl><SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="LAK">LAK</SelectItem><SelectItem value="THB">THB</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="total_price_lak" render={({ field }) => (<FormItem><FormLabel>Total Price (LAK)</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="pr_code" render={({ field }) => (<FormItem><FormLabel>PR Code</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
    </React.Fragment>
  )

  const renderIssueFields = () => (
     <React.Fragment>
        <FormField control={form.control} name="remaining_quantity" render={({ field }) => (<FormItem><FormLabel>Remaining Quantity</FormLabel><FormControl><Input type="number" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="issued_quantity" render={({ field }) => (<FormItem><FormLabel>Issued Quantity</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="unit_of_measure" render={({ field }) => (<FormItem><FormLabel>Unit of Measure</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="unit_price" render={({ field }) => (<FormItem><FormLabel>Unit Price (USD)</FormLabel><FormControl><Input type="number" step="0.01" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="total_price_usd" render={({ field }) => (<FormItem><FormLabel>Total Price (USD)</FormLabel><FormControl><Input type="number" step="0.01" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
    </React.Fragment>
  )

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Column 1 - Common Fields */}
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="part_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Part Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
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
                name="item_code"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Item</FormLabel>
                    <Popover open={isItemSelectorOpen} onOpenChange={setItemSelectorOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            className={cn(
                              "w-full justify-between",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            {field.value
                              ? filteredParts.find(part => part.item_code === field.value)?.item_name
                              : "Select item"}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                        <Command>
                          <CommandInput placeholder="Search item..." />
                          <CommandList>
                            <CommandEmpty>No item found for this type.</CommandEmpty>
                            <CommandGroup>
                              {filteredParts.map((part) => (
                                <CommandItem
                                  value={`${part.item_code!} ${part.item_name!}`}
                                  key={part.id}
                                  onSelect={() => {
                                    handlePartSelect(part.item_code!);
                                    setItemSelectorOpen(false);
                                  }}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      part.item_code === field.value
                                        ? "opacity-100"
                                        : "opacity-0"
                                    )}
                                  />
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

            {/* Column 2 - Type-Specific Fields */}
            <div className="space-y-4">
              {isReceive && renderReceiveFields()}
              {isIssue && renderIssueFields()}
            </div>

            {/* Column 3 - Common and Type-Specific */}
            <div className="space-y-4">
              {isReceive ? (
                  <React.Fragment>
                    <FormField control={form.control} name="received_by" render={({ field }) => (<FormItem><FormLabel>Received By</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="receiving_type" render={({ field }) => (<FormItem><FormLabel>Receiving Type</FormLabel><FormControl><Input placeholder="e.g. PO" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                     <FormField
                        control={form.control}
                        name="location_id"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Location Name</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select location" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {allLocations.map((loc) => (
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
                    <FormField control={form.control} name="receiving_datetime" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Receiving Date/Time</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP p')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                  </React.Fragment>
              ) : isIssue ? (
                  <React.Fragment>
                    <FormField control={form.control} name="requested_by" render={({ field }) => (<FormItem><FormLabel>Requested By</FormLabel><FormControl><Input placeholder="e.g. Jane Smith" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="issued_by" render={({ field }) => (<FormItem><FormLabel>Issued By</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                     <FormField
                        control={form.control}
                        name="location_id"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Location Name</FormLabel>
                             <Input readOnly value={allLocations.find(l => l.id === field.value)?.name || 'N/A'} />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    <FormField control={form.control} name="issue_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Issue Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="issue_time" render={({ field }) => (<FormItem><FormLabel>Issue Time</FormLabel><FormControl><Input type="time" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  </React.Fragment>
              ) : null }
              
              <FormField control={form.control} name="remarks" render={({ field }) => (<FormItem><FormLabel>Remarks / Notes</FormLabel><FormControl><Textarea placeholder="Any additional notes..." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            </div>
          </div>
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Submitting...' : `Create ${transactionType} Record`}
        </Button>
      </form>
    </Form>
  );
}
