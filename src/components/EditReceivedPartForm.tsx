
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
import { CalendarIcon, Check, ChevronsUpDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import type { ReceivedPart, SparePart } from '@/types';
import { ApprovalStatus } from '@/types';
import { useEffect, useState } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';


const formSchema = z.object({
  item_code: z.string().optional().or(z.literal('')),
  item_name: z.string().min(2, 'Name must be at least 2 chars.'),
  group_code: z.string().optional().or(z.literal('')),
  group_name: z.string().optional().or(z.literal('')),
  category_code: z.string().optional().or(z.literal('')),
  category_name: z.string().optional().or(z.literal('')),
  pr_code: z.string().optional().or(z.literal('')),
  received_quantity: z.coerce.number().min(0, 'Must be a positive number'),
  unit_of_measure: z.string().optional().or(z.literal('')),
  unit_price: z.coerce.number().min(0, 'Must be a positive number'),
  total_price: z.coerce.number(),
  total_price_lak: z.coerce.number().optional(),
  currency: z.string().optional().or(z.literal('')),
  exchange_input: z.coerce.number().optional(),
  exchange_multiplier: z.coerce.number().optional(),
  equivalent_in_usd: z.coerce.number().optional(),
  received_by: z.string().optional().or(z.literal('')),
  receiving_type: z.string().optional().or(z.literal('')),
  location_code: z.string().optional().or(z.literal('')),
  receiving_datetime: z.date().optional(),
  approval_status: z.nativeEnum(ApprovalStatus),
  approver_email: z.string().email().optional().or(z.literal('')),
  approval_date: z.date().optional(),
  exchange_id: z.string().optional().or(z.literal('')),
  remarks: z.string().optional().or(z.literal('')),
  image_url: z.string().url().optional().or(z.literal('')),
});

type EditReceivedPartFormValues = z.infer<typeof formSchema>;

interface EditReceivedPartFormProps {
  part: ReceivedPart;
  onPartUpdated: () => void;
}

export function EditReceivedPartForm({ part, onPartUpdated }: EditReceivedPartFormProps) {
  const { toast } = useToast();
  const [spareParts, setSpareParts] = useState<SparePart[]>([]);
  const [isItemSelectorOpen, setItemSelectorOpen] = useState(false);

  const getDefaultValues = (partToEdit: ReceivedPart): EditReceivedPartFormValues => {
    const values: Partial<EditReceivedPartFormValues> = {};
    for (const key in formSchema.shape) {
        const partKey = key as keyof ReceivedPart;
        const formKey = key as keyof EditReceivedPartFormValues;
        const value = partToEdit[partKey];

        if ((key === 'receiving_datetime' || key === 'approval_date') && typeof value === 'string') {
          (values as any)[key] = new Date(value);
        } else if (value !== null && value !== undefined) {
          (values as any)[key] = value;
        }
    }

    return {
        item_code: values.item_code ?? '',
        item_name: values.item_name ?? '',
        group_code: values.group_code ?? '',
        group_name: values.group_name ?? '',
        category_code: values.category_code ?? '',
        category_name: values.category_name ?? '',
        pr_code: values.pr_code ?? '',
        received_quantity: values.received_quantity ?? 0,
        unit_of_measure: values.unit_of_measure ?? '',
        unit_price: values.unit_price ?? 0,
        total_price: values.total_price ?? 0,
        total_price_lak: values.total_price_lak ?? 0,
        currency: values.currency ?? '',
        exchange_input: values.exchange_input ?? 0,
        exchange_multiplier: values.exchange_multiplier ?? 0,
        equivalent_in_usd: values.equivalent_in_usd ?? 0,
        received_by: values.received_by ?? '',
        receiving_type: values.receiving_type ?? '',
        location_code: values.location_code ?? '',
        receiving_datetime: values.receiving_datetime,
        approval_status: values.approval_status ?? ApprovalStatus.Pending,
        approver_email: values.approver_email ?? '',
        approval_date: values.approval_date,
        exchange_id: values.exchange_id ?? '',
        remarks: values.remarks ?? '',
        image_url: values.image_url ?? '',
    };
  };
  
  const form = useForm<EditReceivedPartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(part),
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

  useEffect(() => {
    const qty = Number(received_quantity) || 0;
    const price = Number(unit_price) || 0;
    form.setValue('total_price', qty * price);
  }, [received_quantity, unit_price, form]);

  useEffect(() => {
    form.reset(getDefaultValues(part));
  }, [part, form]);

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

  async function onSubmit(values: EditReceivedPartFormValues) {
    try {
      const submissionValues = {
        ...values,
        receiving_datetime: values.receiving_datetime?.toISOString(),
        approval_date: values.approval_date?.toISOString(),
      };

      const { error } = await supabase
        .from('received_parts')
        .update(submissionValues)
        .eq('id', part.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: 'Received part record has been updated.',
      });
      onPartUpdated();
    } catch (error) {
      toast({
        title: 'Error updating record',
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
            <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="group_code" render={({ field }) => (<FormItem><FormLabel>Group Code</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="group_name" render={({ field }) => (<FormItem><FormLabel>Group Name</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="category_code" render={({ field }) => (<FormItem><FormLabel>Category Code</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="category_name" render={({ field }) => (<FormItem><FormLabel>Category Name</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="pr_code" render={({ field }) => (<FormItem><FormLabel>Purchase Request (PR) Code</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel>Image URL</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          </div>

          {/* Column 2 */}
          <div className="space-y-4">
            <FormField control={form.control} name="received_quantity" render={({ field }) => (<FormItem><FormLabel>Received Quantity</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="unit_of_measure" render={({ field }) => (<FormItem><FormLabel>Unit of Measure</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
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
            <FormField control={form.control} name="received_by" render={({ field }) => (<FormItem><FormLabel>Received By</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="receiving_type" render={({ field }) => (<FormItem><FormLabel>Receiving Type</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="location_code" render={({ field }) => (<FormItem><FormLabel>Location Code</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="receiving_datetime" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Receiving Date/Time</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP p')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="approval_status" render={({ field }) => (<FormItem><FormLabel>Approval Status</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger></FormControl><SelectContent><SelectItem value="Pending">Pending</SelectItem><SelectItem value="Approved">Approved</SelectItem><SelectItem value="Rejected">Rejected</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="approver_email" render={({ field }) => (<FormItem><FormLabel>Approver Email</FormLabel><FormControl><Input type="email" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="approval_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Approval Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal',!field.value && 'text-muted-foreground')}><>{field.value ? (format(field.value, 'PPP')) : (<span>Pick a date</span>)}</> <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="exchange_id" render={({ field }) => (<FormItem><FormLabel>Exchange ID</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="remarks" render={({ field }) => (<FormItem><FormLabel>Remarks / Notes</FormLabel><FormControl><Textarea {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          </div>
        </div>

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Updating...' : 'Update Record'}
        </Button>
      </form>
    </Form>
  );
}

    