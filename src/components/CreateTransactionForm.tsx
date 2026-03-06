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

const formatWithCommas = (value: string | number | undefined | null) => {
  if (value === undefined || value === null || value === '') return '';
  const stringValue = value.toString().replace(/,/g, '');
  const parts = stringValue.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
};

const formSchema = z.object({
  part_type: z.enum(['spare_parts', 'inventory_parts', 'asset_parts']),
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
    unit_of_measure: '',
    currency: 'USD',
    unit_price: 0,
    received_quantity: 0,
    issued_quantity: 0,
    total_price: 0,
    remarks: '',
    received_by: '',
    requested_by: '',
    issued_by: '',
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
          { data: inventoryPartsData, error: cpError },
          { data: assetPartsData, error: apError },
          { data: locationsData, error: locError },
      ] = await Promise.all([
          supabase.from('spare_parts').select('*, locations(name)').order('item_code', { ascending: true }),
          supabase.from('inventory_parts').select('*, locations(name)').order('item_code', { ascending: true }),
          supabase.from('asset_parts').select('*, locations(name)').order('item_code', { ascending: true }),
          supabase.from('locations').select('*').order('name', { ascending: true })
      ]);

      if (spError || cpError || apError || locError) {
          console.error(spError || cpError || apError || locError);
          return;
      }

      const combinedParts = [
          ...(sparePartsData || []).map(p => ({ ...p, part_type: 'spare_parts' })),
          ...(inventoryPartsData || []).map(p => ({ ...p, part_type: 'inventory_parts' })),
          ...(assetPartsData || []).map(p => ({ ...p, part_type: 'asset_parts' }))
      ];
      setAllParts(combinedParts as any);
      setAllLocations(locationsData || []);
    }

    fetchAllParts();
  }, []);

  const onSubmit = async (data: CreateTransactionFormValues) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in to create a transaction.');

      // Determine the transaction type specific values based on the form type
      let transactionData: any = {
          user_id: user.id,
          submitted_by: user.email,
          transaction_type: transactionType,
          part_type: data.part_type,
          item_code: data.item_code,
          item_name: data.item_name,
          unit_of_measure: data.unit_of_measure,
          unit_price: data.unit_price,
          currency: data.currency,
          location_id: data.location_id,
          remarks: data.remarks,
          approval_status: ApprovalStatus.Pending,
      };
        
      if (isReceive) {
          transactionData = {
              ...transactionData,
              pr_code: data.pr_code,
              received_quantity: data.received_quantity,
              total_price: data.total_price,
              total_price_lak: data.total_price_lak,
              received_by: data.received_by,
              receiving_type: data.receiving_type,
              receiving_datetime: data.receiving_datetime ? data.receiving_datetime.toISOString() : null,
          };
      } else if (isIssue) {
          transactionData = {
              ...transactionData,
              issued_quantity: data.issued_quantity,
              total_price_usd: data.total_price_usd,
              requested_by: data.requested_by,
              issued_by: data.issued_by,
              issue_date: data.issue_date ? data.issue_date.toISOString() : null,
              issue_time: data.issue_time,
          };
      }
        
      const { error } = await supabase
          .from('transactions')
          .insert([transactionData]);

      if (error) {
        throw error;
      }

      toast({
        title: 'Success!',
        description: 'Transaction created successfully.',
      });
      onTransactionCreated();
      form.reset(defaultValues);

    } catch (error) {
      toast({
        title: 'Error creating transaction',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  };

  const partTypeParts = useMemo(() => {
    return allParts.filter(part => (part as any).part_type === partType);
  }, [allParts, partType]);
  
  const handlePartSelect = async (itemCode: string) => {
    try {
      const selectedPart = partTypeParts.find(part => part.item_code === itemCode);
      if (selectedPart) {
           form.setValue('item_code', selectedPart.item_code!);
           form.setValue('item_name', selectedPart.item_name!);
           form.setValue('unit_of_measure', selectedPart.uom?.name || '');
           form.setValue('unit_price', selectedPart.unit_price_usd || 0);
           form.setValue('currency', selectedPart.original_currency || 'USD');
      }

    } catch (e) {
        toast({ title: 'Error pre-filling part data', description: (e as Error).message, variant: 'destructive' });
    }
    
    setItemSelectorOpen(false);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle>Transaction Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <FormField
              control={form.control}
              name="part_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Part Type</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="spare_parts">Spare Parts</SelectItem>
                      <SelectItem value="inventory_parts">Inventory Parts</SelectItem>
                      <SelectItem value="asset_parts">Asset Parts</SelectItem>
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
                  <FormLabel>Item Code</FormLabel>
                  <Popover open={isItemSelectorOpen} onOpenChange={setItemSelectorOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          role="combobox"
                          className={cn(
                            'w-full justify-between',
                            !field.value && 'text-muted-foreground'
                          )}
                        >
                          {field.value
                           ? `${field.value} - ${form.getValues('item_name')}`
                           : 'Select Item...'}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                      <Command>
                        <CommandInput placeholder="Search item..." />
                        <CommandList>
                          <CommandEmpty>No items found.</CommandEmpty>
                          <CommandGroup>
                            {partTypeParts.map((part) => (
                              <CommandItem
                                key={part.id}
                                value={part.item_code!}
                                onSelect={() => handlePartSelect(part.item_code!)}
                              >
                                <Check className={cn('mr-2 h-4 w-4', part.item_code === field.value ? 'opacity-100' : 'opacity-0')} />
                                {part.item_code} - {part.item_name}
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
            <FormField
              control={form.control}
              name="item_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Item Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Item Name" {...field} value={field.value ?? ''} readOnly/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="location_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Location</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a location" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {allLocations.map((location) => (
                        <SelectItem key={location.id} value={location.id}>
                          {location.name}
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
              name="unit_of_measure"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Unit of Measure</FormLabel>
                  <FormControl>
                    <Input placeholder="Unit of Measure" {...field} value={field.value ?? ''} readOnly/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="unit_price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Unit Price</FormLabel>
                  <FormControl>
                    <Input type="text" placeholder="0.00" {...field} value={formatWithCommas(field.value)} readOnly/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="currency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Currency</FormLabel>
                  <FormControl>
                    <Input placeholder="Currency" {...field} value={field.value ?? ''} readOnly/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="remarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Remarks</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Remarks" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>
        {isReceive && (
          <Card>
            <CardHeader>
              <CardTitle>Receive Details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <FormField
                control={form.control}
                name="pr_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>PR Code</FormLabel>
                    <FormControl>
                      <Input placeholder="PR Code" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="received_quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Received Quantity</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="Received Quantity" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="total_price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Total Price</FormLabel>
                    <FormControl>
                      <Input type="text" placeholder="0.00" {...field} value={formatWithCommas(field.value)} readOnly />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="total_price_lak"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Total Price LAK</FormLabel>
                    <FormControl>
                      <Input 
                        type="text" 
                        placeholder="0" 
                        value={formatWithCommas(field.value)}
                        onChange={(e) => {
                          const val = e.target.value.replace(/,/g, '');
                          if (val === '' || /^\d*\.?\d*$/.test(val)) {
                            field.onChange(val);
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="received_by"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Received By</FormLabel>
                    <FormControl>
                      <Input placeholder="Received By" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="receiving_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Receiving Type</FormLabel>
                    <FormControl>
                      <Input placeholder="Receiving Type" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="receiving_datetime"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Receiving Datetime</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant={'outline'}
                            className={cn(
                              'w-full pl-3 text-left font-normal',
                              !field.value && 'text-muted-foreground'
                            )}
                          >
                            {field.value ? (
                              format(field.value, 'PPP p')
                            ) : (
                              <span>Pick a date and time</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) =>
                            date > new Date() || date < new Date('1900-01-01')
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>
        )}
        {isIssue && (
          <Card>
            <CardHeader>
              <CardTitle>Issue Details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <FormField
                control={form.control}
                name="issued_quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Issued Quantity</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="Issued Quantity" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="total_price_usd"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Total Price USD</FormLabel>
                    <FormControl>
                      <Input type="text" placeholder="0.00" {...field} value={formatWithCommas(field.value)} readOnly />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="requested_by"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Requested By</FormLabel>
                    <FormControl>
                      <Input placeholder="Requested By" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="issued_by"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Issued By</FormLabel>
                    <FormControl>
                      <Input placeholder="Issued By" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="issue_date"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Issue Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant={'outline'}
                            className={cn(
                              'w-full pl-3 text-left font-normal',
                              !field.value && 'text-muted-foreground'
                            )}
                          >
                            {field.value ? (
                              format(field.value, 'PPP')
                            ) : (
                              <span>Pick a date</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) =>
                            date > new Date() || date < new Date('1900-01-01')
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="issue_time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Issue Time</FormLabel>
                    <FormControl>
                      <Input placeholder="Issue Time" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>
        )}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Submitting...' : 'Create Transaction'}
        </Button>
      </form>
    </Form>
  );
}
