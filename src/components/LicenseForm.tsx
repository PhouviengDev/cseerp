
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
import { CalendarIcon, Save } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState } from 'react';
import type { Category, Supplier, License } from '@/types';
import { Textarea } from './ui/textarea';

const formSchema = z.object({
  name: z.string().min(1, 'License Name is required.'),
  product: z.string().min(1, 'Product is required.'),
  manufacturer: z.string().optional(),
  category_id: z.string().optional(),
  license_key: z.string().optional(),
  serial_number: z.string().optional(),
  purchase_date: z.date().optional(),
  purchase_cost: z.coerce.number().optional(),
  order_number: z.string().optional(),
  supplier: z.string().optional(),
  expiration_date: z.date().optional(),
  total_seats: z.coerce.number().min(1, 'Total seats must be at least 1.'),
  notes: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
  reorder_threshold: z.coerce.number().optional(),
});

type LicenseFormValues = z.infer<typeof formSchema>;

interface LicenseFormProps {
  license: License | null;
  onFormSubmitted: () => void;
}

export function LicenseForm({ license, onFormSubmitted }: LicenseFormProps) {
  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  const form = useForm<LicenseFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: license?.name || '',
      product: license?.product || '',
      manufacturer: license?.manufacturer || '',
      category_id: license?.category_id || '',
      license_key: license?.license_key || '',
      serial_number: license?.serial_number || '',
      purchase_date: license?.purchase_date ? new Date(license.purchase_date) : undefined,
      purchase_cost: license?.purchase_cost ?? '',
      order_number: license?.order_number || '',
      supplier: license?.supplier || '',
      expiration_date: license?.expiration_date ? new Date(license.expiration_date) : undefined,
      total_seats: license?.total_seats || 1,
      notes: license?.notes || '',
      image_url: license?.image_url || '',
      reorder_threshold: license?.reorder_threshold ?? '',
    },
  });

  useEffect(() => {
    async function fetchFormData() {
      try {
        const [
          { data: categoriesData, error: catError },
          { data: suppliersData, error: supError },
        ] = await Promise.all([
          supabase.from('categories').select('*').order('name'),
          supabase.from('suppliers').select('*').order('supplier_company_name'),
        ]);

        if (catError) throw catError;
        if (supError) throw supError;

        setCategories(categoriesData || []);
        setSuppliers(suppliersData || []);
      } catch (error) {
        toast({ title: 'Error fetching form data', description: (error as Error).message, variant: 'destructive' });
      }
    }
    fetchFormData();
  }, [toast]);

  async function onSubmit(values: LicenseFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');

      const submissionData = {
        ...values,
        purchase_date: values.purchase_date?.toISOString() || null,
        expiration_date: values.expiration_date?.toISOString() || null,
        user_id: user.id,
      };

      if (license) {
        const { error } = await supabase.from('licenses').update(submissionData).eq('id', license.id);
        if (error) throw error;
        toast({ title: 'Success!', description: 'License has been updated.' });
      } else {
        const { error } = await supabase.from('licenses').insert(submissionData);
        if (error) throw error;
        toast({ title: 'Success!', description: 'New license has been created.' });
      }
      onFormSubmitted();
    } catch (error) {
      toast({ title: 'Error saving license', description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>License Name *</FormLabel><FormControl><Input placeholder="e.g. Microsoft Office 2021" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="product" render={({ field }) => (<FormItem><FormLabel>Product *</FormLabel><FormControl><Input placeholder="e.g. Office Professional Plus" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="manufacturer" render={({ field }) => (<FormItem><FormLabel>Manufacturer</FormLabel><FormControl><Input placeholder="e.g. Microsoft" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="category_id" render={({ field }) => (<FormItem><FormLabel>Category</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger></FormControl><SelectContent>{categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="license_key" render={({ field }) => (<FormItem><FormLabel>License Key</FormLabel><FormControl><Input placeholder="XXXX-XXXX-XXXX-XXXX" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="serial_number" render={({ field }) => (<FormItem><FormLabel>Serial Number</FormLabel><FormControl><Input placeholder="Serial Number" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="total_seats" render={({ field }) => (<FormItem><FormLabel>Total Seats *</FormLabel><FormControl><Input type="number" min="1" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="reorder_threshold" render={({ field }) => (<FormItem><FormLabel>Low Seat Threshold</FormLabel><FormControl><Input type="number" min="0" placeholder="Notify when available seats fall to..." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="supplier" render={({ field }) => (<FormItem><FormLabel>Supplier</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select a supplier" /></SelectTrigger></FormControl><SelectContent>{suppliers.map(s => <SelectItem key={s.id} value={s.supplier_company_name!}>{s.supplier_company_name}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="order_number" render={({ field }) => (<FormItem><FormLabel>Order Number</FormLabel><FormControl><Input placeholder="Order Number" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="purchase_cost" render={({ field }) => (<FormItem><FormLabel>Purchase Cost</FormLabel><FormControl><Input type="number" step="0.01" placeholder="0.00" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="purchase_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Purchase Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full justify-start text-left font-normal', !field.value && 'text-muted-foreground')}><CalendarIcon className="mr-2 h-4 w-4" />{field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}</Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="expiration_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Expiration Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full justify-start text-left font-normal', !field.value && 'text-muted-foreground')}><CalendarIcon className="mr-2 h-4 w-4" />{field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}</Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Any relevant notes about this license..." {...field} /></FormControl><FormMessage /></FormItem>)} />
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            <Save className="mr-2 h-4 w-4" />
            {form.formState.isSubmitting ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
