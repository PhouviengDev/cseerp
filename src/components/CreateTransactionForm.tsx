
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
import { ApprovalStatus, TransactionType } from '@/types';
import React, { useEffect, useState } from 'react';
import type { SparePart } from '@/types';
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
  item_code: z.string().optional(),
  item_name: z.string().min(2, 'Name must be at least 2 chars.'),
  group_code: z.string().optional(),
  group_name: z.string().optional(),
  category_code: z.string().optional(),
  category_name: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
  unit_of_measure: z.string().optional(),
  unit_price: z.coerce.number().optional(),
  currency: z.string().optional(),
  exchange_rate: z.coerce.number().optional(),
  equivalent_in_usd: z.coerce.number().optional(),
  location_code: z.string().optional(),
  approval_status: z.nativeEnum(ApprovalStatus).optional(),
  approver_email: z.string().email().optional().or(z.literal('')),
  approval_date: z.date().optional(),
  remarks: z.string().optional(),
  
  // Receive specific
  pr_code: z.string().optional(),
  received_quantity: z.coerce.number().optional(),
  total_price: z.coerce.number().optional(),
  total_price_lak: z.coerce.number().optional(),
  exchange_input: z.coerce.number().optional(),
  exchange_multiplier: z.coerce.number().optional(),
  received_by: z.string().optional(),
  receiving_type: z.string().optional(),
  receiving_datetime: z.date().optional(),
  exchange_id: z.string().optional(),
  
  // Issue specific
  issued_quantity: z.coerce.number().optional(),
  total_price_usd: z.coerce.number().optional(),
  requested_by: z.string().optional(),
  issued_by: z.string().optional(),
  issue_date: z.date().optional(),
  issue_time: z.string().optional(),
  
  // Order specific
  order_quantity: z.coerce.number().optional(),
  
  // Universal
  remaining_quantity: z.coerce.number().optional(),
});

type CreateTransactionFormValues = z.infer<typeof formSchema>;

interface CreateTransactionFormProps {
  transactionType: TransactionType;
  onTransactionCreated: () => void;
}

export function CreateTransactionForm({ transactionType, onTransactionCreated }: CreateTransactionFormProps) {
  const { toast } = useToast();
  const [spareParts, setSpareParts] = useState<SparePart[]>([]);
  const [isItemSelectorOpen, setItemSelectorOpen] = useState(false);
  
  const isReceive = transactionType === TransactionType.Receive;
  const isIssue = transactionType === TransactionType.Issue;
  const isOrder = transactionType === TransactionType.Order;


  const defaultValues: Partial<CreateTransactionFormValues> = {
    item_code: '',
    item_name: '',
    approval_status: ApprovalStatus.Pending,
    currency: 'USD',
    exchange_rate: 1,
    unit_price: 0,
    received_quantity: 0,
    issued_quantity: 0,
    order_quantity: 0,
    total_price: 0,
  };

  const form = useForm<CreateTransactionFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

  useEffect(() => {
    async function fetchSpareParts() {
      const { data, error } = await supabase
        .from('spare_parts')
        .select(`
          *,
          groups (
            name,
            code,
            categories (
              name,
              code
            )
          ),
          locations (name),
          stocks (name)
        `);
      if (error) {
        toast({ title: 'Error fetching spare parts', description: error.message, variant: 'destructive' });
      } else if (data) {
        const uniqueParts = data.filter((part, index, self) =>
            part.item_code && self.findIndex(p => p.item_code === part.item_code) === index
        );
        setSpareParts(uniqueParts);
      }
    }
    fetchSpareParts();
  }, [toast]);
  
  const received_quantity = form.watch('received_quantity');
  const issued_quantity = form.watch('issued_quantity');
  const order_quantity = form.watch('order_quantity');
  const unit_price = form.watch('unit_price');

  React.useEffect(() => {
    const qty = Number(isReceive ? received_quantity : isIssue ? issued_quantity : order_quantity) || 0;
    const price = Number(unit_price) || 0;
    const total = qty * price;
    if (isReceive) {
        form.setValue('total_price', total);
    } else if (isIssue) {
        form.setValue('total_price_usd', total);
        form.setValue('equivalent_in_usd', total); // Assuming USD
    } else if (isOrder) {
        form.setValue('total_price', total);
    }
  }, [received_quantity, issued_quantity, order_quantity, unit_price, form, isReceive, isIssue, isOrder]);
  
  const handlePartSelect = (itemCode: string) => {
    const selectedPart = spareParts.find(p => p.item_code === itemCode);
    if(selectedPart) {
      form.setValue('item_code', selectedPart.item_code || '');
      form.setValue('item_name', selectedPart.item_name || '');
      form.setValue('group_code', selectedPart.groups?.code || '');
      form.setValue('group_name', selectedPart.groups?.name || '');
      form.setValue('category_code', selectedPart.groups?.categories?.code || '');
      form.setValue('category_name', selectedPart.groups?.categories?.name || '');
      form.setValue('unit_of_measure', selectedPart.unit_of_measure || '');
      form.setValue('unit_price', selectedPart.unit_price_usd || 0);
      form.setValue('remaining_quantity', selectedPart.remaining_quantity || 0);
      form.setValue('location_code', selectedPart.locations?.name || '');
      form.setValue('image_url', selectedPart.image_url || '');
    }
    setItemSelectorOpen(false);
  }

  async function onSubmit(values: CreateTransactionFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in to create a record.');
      
      if (isIssue) {
        const originalRemaining = spareParts.find(p => p.item_code === values.item_code)?.remaining_quantity || 0;
        if ((values.issued_quantity || 0) > originalRemaining) {
          toast({
              title: 'Insufficient stock',
              description: `Cannot issue ${values.issued_quantity} items. Only ${originalRemaining} remaining.`,
              variant: 'destructive',
          });
          return;
        }
      }

      const submissionValues = {
        ...values,
        transaction_type: transactionType,
        user_id: user.id,
        issue_date: values.issue_date?.toISOString().split('T')[0],
        receiving_datetime: values.receiving_datetime?.toISOString(),
        approval_date: values.approval_date?.toISOString(),
      };

      const { error: insertError } = await supabase
        .from('transactions')
        .insert([submissionValues]);

      if (insertError) throw insertError;
      
      // Update catalog only for Receive and Issue
      if ((isReceive || isIssue) && values.item_code) {
          const { data: catalogPart, error: fetchError } = await supabase
            .from('spare_parts')
            .select('*')
            .eq('item_code', values.item_code)
            .single();

          if (fetchError) throw new Error(`Failed to fetch catalog part for update: ${fetchError.message}`);

          if(catalogPart) {
            let updatePayload = {};
            if(isReceive && values.received_quantity) {
              const newReceived = (catalogPart.received_quantity || 0) + values.received_quantity;
              const newTotal = (catalogPart.opening_balance_quantity || 0) + newReceived;
              updatePayload = {
                received_quantity: newReceived,
                total_quantity: newTotal,
                remaining_quantity: newTotal - (catalogPart.issued_quantity || 0)
              };
            } else if (isIssue && values.issued_quantity) {
              const newIssued = (catalogPart.issued_quantity || 0) + values.issued_quantity;
              const newRemaining = (catalogPart.remaining_quantity || 0) - values.issued_quantity;
              updatePayload = {
                issued_quantity: newIssued,
                remaining_quantity: newRemaining,
                issued_value_usd: (catalogPart.issued_value_usd || 0) + (values.total_price_usd || 0),
                remaining_value_usd: (catalogPart.remaining_value_usd || 0) - (values.total_price_usd || 0),
              }
            }
             const { error: updateError } = await supabase
              .from('spare_parts')
              .update(updatePayload)
              .eq('id', catalogPart.id);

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
    <>
      <FormField control={form.control} name="received_quantity" render={({ field }) => (<FormItem><FormLabel>Received Quantity</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="unit_of_measure" render={({ field }) => (<FormItem><FormLabel>Unit of Measure</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="unit_price" render={({ field }) => (<FormItem><FormLabel>Unit Price</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="total_price" render={({ field }) => (<FormItem><FormLabel>Total Price</FormLabel><FormControl><Input type="number" step="0.01" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="currency" render={({ field }) => (<FormItem><FormLabel>Currency</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select currency" /></SelectTrigger></FormControl><SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="LAK">LAK</SelectItem><SelectItem value="THB">THB</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="total_price_lak" render={({ field }) => (<FormItem><FormLabel>Total Price (LAK)</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="exchange_input" render={({ field }) => (<FormItem><FormLabel>Exchange Input</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="exchange_multiplier" render={({ field }) => (<FormItem><FormLabel>Exchange Multiplier</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
      <FormField control={form.control} name="pr_code" render={({ field }) => (<FormItem><FormLabel>PR Code</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
    </>
  )

  const renderIssueFields = () => (
     <>
        <FormField control={form.control} name="remaining_quantity" render={({ field }) => (<FormItem><FormLabel>Remaining Quantity</FormLabel><FormControl><Input type="number" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="issued_quantity" render={({ field }) => (<FormItem><FormLabel>Issued Quantity</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="unit_of_measure" render={({ field }) => (<FormItem><FormLabel>Unit of Measure</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="unit_price" render={({ field }) => (<FormItem><FormLabel>Unit Price (USD)</FormLabel><FormControl><Input type="number" step="0.01" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="total_price_usd" render={({ field }) => (<FormItem><FormLabel>Total Price (USD)</FormLabel><FormControl><Input type="number" step="0.01" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="currency" render={({ field }) => (<FormItem><FormLabel>Currency</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select currency" /></SelectTrigger></FormControl><SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="LAK">LAK</SelectItem><SelectItem value="THB">THB</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="exchange_rate" render={({ field }) => (<FormItem><FormLabel>Exchange Rate</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (<FormItem><FormLabel>Equivalent in USD</FormLabel><FormControl><Input type="number" step="0.01" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
    </>
  )
  
  const renderOrderFields = () => (
     <>
      <Card>
        <CardHeader>
          <CardTitle>Order Zone</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                            "w-full justify-between",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          {field.value
                            ? spareParts.find(
                                (part) => part.item_code === field.value
                              )?.item_code
                            : "Select item code"}
                           <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                       <Command>
                        <CommandInput placeholder="Search item code..." />
                        <CommandList>
                          <CommandEmpty>No item found.</CommandEmpty>
                          <CommandGroup>
                            {spareParts.map((part) => (
                              <CommandItem
                                value={part.item_code!}
                                key={part.id}
                                onSelect={() => {
                                  form.setValue("item_code", part.item_code!);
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
            <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel>Image URL</FormLabel><FormControl><Input placeholder="https://example.com/image.png" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="remaining_quantity" render={({ field }) => (<FormItem><FormLabel>Remaining Quantity</FormLabel><FormControl><Input type="number" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="order_quantity" render={({ field }) => (<FormItem><FormLabel>Order Quantity</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="unit_of_measure" render={({ field }) => (<FormItem><FormLabel>Unit of Measure</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="remarks" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Remarks / Notes</FormLabel><FormControl><Textarea placeholder="Any additional notes..." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Procurement Zone</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField control={form.control} name="unit_price" render={({ field }) => (<FormItem><FormLabel>Unit Price</FormLabel><FormControl><Input type="number" step="0.01" placeholder="0.00" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="total_price" render={({ field }) => (<FormItem><FormLabel>Total Price</FormLabel><FormControl><Input type="number" step="0.01" placeholder="0.00" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="currency" render={({ field }) => (<FormItem><FormLabel>Currency</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select currency" /></SelectTrigger></FormControl><SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="LAK">LAK</SelectItem><SelectItem value="THB">THB</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
        </CardContent>
      </Card>
    </>
  )

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        { isOrder ? renderOrderFields() :
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Column 1 - Common Fields */}
            <div className="space-y-4">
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
                              "w-full justify-between",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            {field.value
                              ? spareParts.find(
                                  (part) => part.item_code === field.value
                                )?.item_code
                              : "Select item code"}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                        <Command>
                          <CommandInput placeholder="Search item code..." />
                          <CommandList>
                            <CommandEmpty>No item found.</CommandEmpty>
                            <CommandGroup>
                              {spareParts.map((part) => (
                                <CommandItem
                                  value={part.item_code!}
                                  key={part.id}
                                  onSelect={() => {
                                    form.setValue("item_code", part.item_code!);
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
              <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              { isOrder ? null :
                <>
                  <FormField control={form.control} name="group_code" render={({ field }) => (<FormItem><FormLabel>Group Code</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="group_name" render={({ field }) => (<FormItem><FormLabel>Group Name</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="category_code" render={({ field }) => (<FormItem><FormLabel>Category Code</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="category_name" render={({ field }) => (<FormItem><FormLabel>Category Name</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                </>
              }
              <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel>Image URL</FormLabel><FormControl><Input placeholder="https://example.com/image.png" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            </div>

            {/* Column 2 - Type-Specific Fields */}
            <div className="space-y-4">
              {isReceive && renderReceiveFields()}
              {isIssue && renderIssueFields()}
            </div>

            {/* Column 3 - Common and Type-Specific */}
            <div className="space-y-4">
              {isReceive ? (
                  <>
                    <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (<FormItem><FormLabel>Equivalent in USD</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="received_by" render={({ field }) => (<FormItem><FormLabel>Received By</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="receiving_type" render={({ field }) => (<FormItem><FormLabel>Receiving Type</FormLabel><FormControl><Input placeholder="e.g. PO" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="location_code" render={({ field }) => (<FormItem><FormLabel>Location Code</FormLabel><FormControl><Input placeholder="e.g. WH-A1" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="receiving_datetime" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Receiving Date/Time</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP p')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                  </>
              ) : isIssue ? (
                  <>
                    <FormField control={form.control} name="requested_by" render={({ field }) => (<FormItem><FormLabel>Requested By</FormLabel><FormControl><Input placeholder="e.g. Jane Smith" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="issued_by" render={({ field }) => (<FormItem><FormLabel>Issued By</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="location_code" render={({ field }) => (<FormItem><FormLabel>Location Code</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="issue_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Issue Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="issue_time" render={({ field }) => (<FormItem><FormLabel>Issue Time</FormLabel><FormControl><Input type="time" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  </>
              ) : null }
              
              { isOrder ? null :
                <>
                  <FormField control={form.control} name="approval_status" render={({ field }) => (<FormItem><FormLabel>Approval Status</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger></FormControl><SelectContent><SelectItem value="Pending">Pending</SelectItem><SelectItem value="Approved">Approved</SelectItem><SelectItem value="Rejected">Rejected</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="approver_email" render={({ field }) => (<FormItem><FormLabel>Approver Email</FormLabel><FormControl><Input type="email" placeholder="approver@example.com" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="approval_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Approval Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                </>
              }

              {isReceive && <FormField control={form.control} name="exchange_id" render={({ field }) => (<FormItem><FormLabel>Exchange ID</FormLabel><FormControl><Input placeholder="e.g. EX-54321" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} /> }
              
              { isOrder ? null : <FormField control={form.control} name="remarks" render={({ field }) => (<FormItem><FormLabel>Remarks / Notes</FormLabel><FormControl><Textarea placeholder="Any additional notes..." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} /> }
            </div>
          </div>
        }

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Submitting...' : `Create ${transactionType} Record`}
        </Button>
      </form>
    </Form>
  );
}
