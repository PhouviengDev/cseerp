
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

const formSchema = z.object({
  item_code: z.string().optional(),
  item_name: z.string().min(2, 'Name must be at least 2 chars.'),
  group_code: z.string().optional(),
  group_name: z.string().optional(),
  category_code: z.string().optional(),
  category_name: z.string().optional(),
  pr_code: z.string().optional(),
  received_quantity: z.coerce.number().min(0, 'Must be a positive number'),
  unit_of_measure: z.string().optional(),
  unit_price: z.coerce.number().min(0, 'Must be a positive number'),
  total_price: z.coerce.number(),
  total_price_lak: z.coerce.number().optional(),
  currency: z.string().optional(),
  exchange_input: z.coerce.number().optional(),
  exchange_multiplier: z.coerce.number().optional(),
  equivalent_in_usd: z.coerce.number().optional(),
  received_by: z.string().optional(),
  receiving_type: z.string().optional(),
  location_code: z.string().optional(),
  receiving_datetime: z.date().optional(),
  approval_status: z.nativeEnum(ApprovalStatus),
  approver_email: z.string().email().optional().or(z.literal('')),
  approval_date: z.date().optional(),
  exchange_id: z.string().optional(),
  remarks: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
});

type CreateReceivedPartFormValues = z.infer<typeof formSchema>;

const defaultValues: CreateReceivedPartFormValues = {
  item_code: '',
  item_name: '',
  group_code: '',
  group_name: '',
  category_code: '',
  category_name: '',
  pr_code: '',
  received_quantity: 0,
  unit_of_measure: '',
  unit_price: 0,
  total_price: 0,
  total_price_lak: 0,
  currency: '',
  exchange_input: 0,
  exchange_multiplier: 0,
  equivalent_in_usd: 0,
  received_by: '',
  receiving_type: '',
  location_code: '',
  receiving_datetime: undefined,
  approval_status: ApprovalStatus.Pending,
  approver_email: '',
  approval_date: undefined,
  exchange_id: '',
  remarks: '',
  image_url: '',
};

interface CreateReceivedPartFormProps {
  onPartCreated: () => void;
}

export function CreateReceivedPartForm({ onPartCreated }: CreateReceivedPartFormProps) {
  const { toast } = useToast();
  const [spareParts, setSpareParts] = useState<SparePart[]>([]);
  const [isItemSelectorOpen, setItemSelectorOpen] = useState(false);

  const form = useForm<CreateReceivedPartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: defaultValues,
  });

  useEffect(() => {
    async function fetchSpareParts() {
      const { data, error } = await supabase
        .from('spare_parts')
        .select('*');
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
  const unit_price = form.watch('unit_price');

  React.useEffect(() => {
    const qty = Number(received_quantity) || 0;
    const price = Number(unit_price) || 0;
    form.setValue('total_price', qty * price);
  }, [received_quantity, unit_price, form]);
  
  const handlePartSelect = (itemCode: string) => {
    const selectedPart = spareParts.find(p => p.item_code === itemCode);
    if(selectedPart) {
      form.setValue('item_code', selectedPart.item_code || '');
      form.setValue('item_name', selectedPart.item_name || '');
      form.setValue('group_code', selectedPart.group_code || '');
      form.setValue('group_name', selectedPart.group_name || '');
      form.setValue('category_code', selectedPart.category_code || '');
      form.setValue('category_name', selectedPart.category_name || '');
      form.setValue('unit_of_measure', selectedPart.unit_of_measure || '');
      form.setValue('image_url', selectedPart.image_url || '');
    }
    setItemSelectorOpen(false);
  }

  async function onSubmit(values: CreateReceivedPartFormValues) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in to create a record.');

      const submissionValues = {
        ...values,
        receiving_datetime: values.receiving_datetime?.toISOString(),
        approval_date: values.approval_date?.toISOString(),
        user_id: user.id,
      };

      const { error: insertError } = await supabase
        .from('received_parts')
        .insert([submissionValues]);

      if (insertError) throw insertError;
      
      // Now update the catalog
      if (values.item_code && values.received_quantity) {
        const { data: catalogPart, error: fetchError } = await supabase
          .from('spare_parts')
          .select('*')
          .eq('item_code', values.item_code)
          .single();

        if (fetchError) {
            console.error('Error fetching catalog part for update:', fetchError);
            toast({
                title: 'Warning',
                description: `Received record created, but failed to update catalog: ${fetchError.message}`,
                variant: 'destructive',
            });
        } else if (catalogPart) {
            const currentReceived = catalogPart.received_quantity || 0;
            const newReceived = currentReceived + values.received_quantity;

            const opening_balance = catalogPart.opening_balance_quantity || 0;
            const newTotalQuantity = opening_balance + newReceived;
            const issued = catalogPart.issued_quantity || 0;
            const newRemainingQuantity = newTotalQuantity - issued;

            const { error: updateError } = await supabase
              .from('spare_parts')
              .update({ 
                  received_quantity: newReceived,
                  total_quantity: newTotalQuantity,
                  remaining_quantity: newRemainingQuantity,
              })
              .eq('id', catalogPart.id);

            if (updateError) {
                console.error('Error updating catalog part:', updateError);
                toast({
                    title: 'Warning',
                    description: `Received record created, but failed to update catalog: ${updateError.message}`,
                    variant: 'destructive',
                });
            }
        }
      }


      toast({
        title: 'Success!',
        description: 'New received part record has been added and catalog updated.',
      });
      onPartCreated();
    } catch (error) {
      toast({
        title: 'Error creating record',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Column 1 */}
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
            <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name</FormLabel><FormControl><Input placeholder="e.g. Engine Filter" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="group_code" render={({ field }) => (<FormItem><FormLabel>Group Code</FormLabel><FormControl><Input placeholder="e.g. GRP-A" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="group_name" render={({ field }) => (<FormItem><FormLabel>Group Name</FormLabel><FormControl><Input placeholder="e.g. Filters" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="category_code" render={({ field }) => (<FormItem><FormLabel>Category Code</FormLabel><FormControl><Input placeholder="e.g. CAT-01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="category_name" render={({ field }) => (<FormItem><FormLabel>Category Name</FormLabel><FormControl><Input placeholder="e.g. Maintenance" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="pr_code" render={({ field }) => (<FormItem><FormLabel>Purchase Request (PR) Code</FormLabel><FormControl><Input placeholder="e.g. PR-12345" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel>Image URL</FormLabel><FormControl><Input placeholder="https://example.com/image.png" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          </div>

          {/* Column 2 */}
          <div className="space-y-4">
            <FormField control={form.control} name="received_quantity" render={({ field }) => (<FormItem><FormLabel>Received Quantity</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="unit_of_measure" render={({ field }) => (<FormItem><FormLabel>Unit of Measure</FormLabel><FormControl><Input placeholder="e.g. PCS" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="unit_price" render={({ field }) => (<FormItem><FormLabel>Unit Price</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="total_price" render={({ field }) => (<FormItem><FormLabel>Total Price</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} readOnly /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="currency" render={({ field }) => (<FormItem><FormLabel>Currency</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select currency" /></SelectTrigger></FormControl><SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="LAK">LAK</SelectItem><SelectItem value="THB">THB</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="total_price_lak" render={({ field }) => (<FormItem><FormLabel>Total Price (LAK)</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="exchange_input" render={({ field }) => (<FormItem><FormLabel>Exchange Input</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="exchange_multiplier" render={({ field }) => (<FormItem><FormLabel>Exchange Multiplier</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            
          </div>

          {/* Column 3 */}
          <div className="space-y-4">
            <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (<FormItem><FormLabel>Equivalent in USD</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="received_by" render={({ field }) => (<FormItem><FormLabel>Received By</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="receiving_type" render={({ field }) => (<FormItem><FormLabel>Receiving Type</FormLabel><FormControl><Input placeholder="e.g. PO" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="location_code" render={({ field }) => (<FormItem><FormLabel>Location Code</FormLabel><FormControl><Input placeholder="e.g. WH-A1" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="receiving_datetime" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Receiving Date/Time</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP p')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="approval_status" render={({ field }) => (<FormItem><FormLabel>Approval Status</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger></FormControl><SelectContent><SelectItem value="Pending">Pending</SelectItem><SelectItem value="Approved">Approved</SelectItem><SelectItem value="Rejected">Rejected</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="approver_email" render={({ field }) => (<FormItem><FormLabel>Approver Email</FormLabel><FormControl><Input type="email" placeholder="approver@example.com" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="approval_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Approval Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="exchange_id" render={({ field }) => (<FormItem><FormLabel>Exchange ID</FormLabel><FormControl><Input placeholder="e.g. EX-54321" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="remarks" render={({ field }) => (<FormItem><FormLabel>Remarks / Notes</FormLabel><FormControl><Textarea placeholder="Any additional notes..." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          </div>
        </div>

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Creating...' : 'Create Record'}
        </Button>
      </form>
    </Form>
  );
}

    