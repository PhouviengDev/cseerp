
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
  remaining_quantity: z.coerce.number().optional(),
  issued_quantity: z.coerce.number().min(0, 'Must be a positive number'),
  unit_of_measure: z.string().optional(),
  unit_price: z.coerce.number().optional(),
  total_price_usd: z.coerce.number().optional(),
  currency: z.string().optional(),
  exchange_rate: z.coerce.number().optional(),
  equivalent_in_usd: z.coerce.number().optional(),
  requested_by: z.string().optional(),
  issued_by: z.string().optional(),
  location_code: z.string().optional(),
  issue_date: z.date().optional(),
  issue_time: z.string().optional(),
  approval_status: z.nativeEnum(ApprovalStatus),
  approver_email: z.string().email().optional().or(z.literal('')),
  approval_date: z.date().optional(),
  remarks: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
});

type CreateIssuedPartFormValues = z.infer<typeof formSchema>;

const defaultValues: CreateIssuedPartFormValues = {
  item_code: '',
  item_name: '',
  group_code: '',
  group_name: '',
  category_code: '',
  category_name: '',
  remaining_quantity: 0,
  issued_quantity: 0,
  unit_of_measure: '',
  unit_price: 0,
  total_price_usd: 0,
  currency: 'USD',
  exchange_rate: 1,
  equivalent_in_usd: 0,
  requested_by: '',
  issued_by: '',
  location_code: '',
  issue_date: undefined,
  issue_time: '',
  approval_status: ApprovalStatus.Pending,
  approver_email: '',
  approval_date: undefined,
  remarks: '',
  image_url: '',
};

interface CreateIssuedPartFormProps {
  onPartCreated: () => void;
}

export function CreateIssuedPartForm({ onPartCreated }: CreateIssuedPartFormProps) {
  const { toast } = useToast();
  const [spareParts, setSpareParts] = useState<SparePart[]>([]);
  const [isItemSelectorOpen, setItemSelectorOpen] = useState(false);

  const form = useForm<CreateIssuedPartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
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
  
  const issued_quantity = form.watch('issued_quantity');
  const unit_price = form.watch('unit_price');

  React.useEffect(() => {
    const qty = Number(issued_quantity) || 0;
    const price = Number(unit_price) || 0;
    const totalPrice = qty * price;
    form.setValue('total_price_usd', totalPrice);
    form.setValue('equivalent_in_usd', totalPrice); // Assuming USD, so equivalent is the same
  }, [issued_quantity, unit_price, form]);
  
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
      form.setValue('unit_price', selectedPart.unit_price_usd || 0);
      form.setValue('remaining_quantity', selectedPart.remaining_quantity || 0);
      form.setValue('location_code', selectedPart.location_code || '');
      form.setValue('image_url', selectedPart.image_url || '');
    }
    setItemSelectorOpen(false);
  }

  async function onSubmit(values: CreateIssuedPartFormValues) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in to create a record.');
      
      const originalRemaining = spareParts.find(p => p.item_code === values.item_code)?.remaining_quantity || 0;
      if (values.issued_quantity > originalRemaining) {
        toast({
            title: 'Insufficient stock',
            description: `Cannot issue ${values.issued_quantity} items. Only ${originalRemaining} remaining.`,
            variant: 'destructive',
        });
        return;
      }

      const submissionValues = {
        ...values,
        issue_date: values.issue_date?.toISOString().split('T')[0],
        approval_date: values.approval_date?.toISOString(),
        user_id: user.id,
      };

      const { error: insertError } = await supabase
        .from('issued_parts')
        .insert([submissionValues]);

      if (insertError) throw insertError;
      
      // Now update the catalog
      if (values.item_code && values.issued_quantity) {
        const { data: catalogPart, error: fetchError } = await supabase
          .from('spare_parts')
          .select('*')
          .eq('item_code', values.item_code)
          .single();

        if (fetchError) {
            console.error('Error fetching catalog part for update:', fetchError);
            toast({
                title: 'Warning',
                description: `Issued record created, but failed to update catalog: ${fetchError.message}`,
                variant: 'destructive',
            });
        } else if (catalogPart) {
            const currentIssued = catalogPart.issued_quantity || 0;
            const newIssued = currentIssued + values.issued_quantity;
            const newRemainingQuantity = (catalogPart.remaining_quantity || 0) - values.issued_quantity;
            const newIssuedValue = (catalogPart.issued_value_usd || 0) + (values.total_price_usd || 0);
            const newRemainingValue = (catalogPart.remaining_value_usd || 0) - (values.total_price_usd || 0);


            const { error: updateError } = await supabase
              .from('spare_parts')
              .update({ 
                  issued_quantity: newIssued,
                  remaining_quantity: newRemainingQuantity,
                  issued_value_usd: newIssuedValue,
                  remaining_value_usd: newRemainingValue,
              })
              .eq('id', catalogPart.id);

            if (updateError) {
                console.error('Error updating catalog part:', updateError);
                toast({
                    title: 'Warning',
                    description: `Issued record created, but failed to update catalog: ${updateError.message}`,
                    variant: 'destructive',
                });
            }
        }
      }

      toast({
        title: 'Success!',
        description: 'New issued part record has been added and catalog updated.',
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
            <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="group_code" render={({ field }) => (<FormItem><FormLabel>Group Code</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="group_name" render={({ field }) => (<FormItem><FormLabel>Group Name</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="category_code" render={({ field }) => (<FormItem><FormLabel>Category Code</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="category_name" render={({ field }) => (<FormItem><FormLabel>Category Name</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel>Image URL</FormLabel><FormControl><Input placeholder="https://example.com/image.png" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          </div>

          {/* Column 2 */}
          <div className="space-y-4">
            <FormField control={form.control} name="remaining_quantity" render={({ field }) => (<FormItem><FormLabel>Remaining Quantity</FormLabel><FormControl><Input type="number" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="issued_quantity" render={({ field }) => (<FormItem><FormLabel>Issued Quantity</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="unit_of_measure" render={({ field }) => (<FormItem><FormLabel>Unit of Measure</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="unit_price" render={({ field }) => (<FormItem><FormLabel>Unit Price (USD)</FormLabel><FormControl><Input type="number" step="0.01" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="total_price_usd" render={({ field }) => (<FormItem><FormLabel>Total Price (USD)</FormLabel><FormControl><Input type="number" step="0.01" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="currency" render={({ field }) => (<FormItem><FormLabel>Currency</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select currency" /></SelectTrigger></FormControl><SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="LAK">LAK</SelectItem><SelectItem value="THB">THB</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="exchange_rate" render={({ field }) => (<FormItem><FormLabel>Exchange Rate</FormLabel><FormControl><Input type="number" step="0.01" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (<FormItem><FormLabel>Equivalent in USD</FormLabel><FormControl><Input type="number" step="0.01" readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          </div>

          {/* Column 3 */}
          <div className="space-y-4">
            <FormField control={form.control} name="requested_by" render={({ field }) => (<FormItem><FormLabel>Requested By</FormLabel><FormControl><Input placeholder="e.g. Jane Smith" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="issued_by" render={({ field }) => (<FormItem><FormLabel>Issued By</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="location_code" render={({ field }) => (<FormItem><FormLabel>Location Code</FormLabel><FormControl><Input readOnly {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="issue_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Issue Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="issue_time" render={({ field }) => (<FormItem><FormLabel>Issue Time</FormLabel><FormControl><Input type="time" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="approval_status" render={({ field }) => (<FormItem><FormLabel>Approval Status</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger></FormControl><SelectContent><SelectItem value="Pending">Pending</SelectItem><SelectItem value="Approved">Approved</SelectItem><SelectItem value="Rejected">Rejected</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="approver_email" render={({ field }) => (<FormItem><FormLabel>Approver Email</FormLabel><FormControl><Input type="email" placeholder="approver@example.com" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="approval_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Approval Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="remarks" render={({ field }) => (<FormItem><FormLabel>Remarks / Notes</FormLabel><FormControl><Textarea placeholder="Any additional notes..." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          </div>
        </div>

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Issuing...' : 'Issue Part'}
        </Button>
      </form>
    </Form>
  );
}

    