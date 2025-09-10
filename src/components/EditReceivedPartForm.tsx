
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
import { CalendarIcon } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import type { ReceivedPart } from '@/types';
import { ApprovalStatus } from '@/types';
import { useEffect } from 'react';


const formSchema = z.object({
  spare_part_type_code: z.string().optional(),
  spare_part_type_name: z.string().min(2, 'Name must be at least 2 chars.'),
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

type EditReceivedPartFormValues = z.infer<typeof formSchema>;

interface EditReceivedPartFormProps {
  part: ReceivedPart;
  onPartUpdated: () => void;
}

export function EditReceivedPartForm({ part, onPartUpdated }: EditReceivedPartFormProps) {
  const { toast } = useToast();

  const getDefaultValues = (partToEdit: ReceivedPart) => {
    const values: Partial<EditReceivedPartFormValues> = {};
    for (const key in formSchema.shape) {
      if (key in partToEdit) {
        const partKey = key as keyof ReceivedPart;
        const value = partToEdit[partKey];
        if ((key === 'receiving_datetime' || key === 'approval_date') && typeof value === 'string') {
          (values as any)[key] = new Date(value);
        } else if(value !== null && value !== undefined) {
          (values as any)[key] = value;
        }
      }
    }
    return values;
  };
  
  const form = useForm<EditReceivedPartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(part),
  });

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
            <FormField control={form.control} name="spare_part_type_code" render={({ field }) => (<FormItem><FormLabel>Spare Part Type Code</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="spare_part_type_name" render={({ field }) => (<FormItem><FormLabel>Spare Part Type Name</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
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
