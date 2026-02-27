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
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import type { Supplier } from '@/types';

const formSchema = z.object({
  supplier_company_name: z.string().min(2, 'Company Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  office_address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zip: z.string().optional(),
  country: z.string().optional(),
  coordinator_name: z.string().optional(),
  phone_number: z.string().optional(),
  fax: z.string().optional(),
  email: z.string().email('Invalid email address.').optional().or(z.literal('')),
  url: z.string().url().optional().or(z.literal('')),
  remarks: z.string().optional(),
});

type SupplierFormValues = z.infer<typeof formSchema>;

interface SupplierFormProps {
  supplier: Supplier | null;
  onFormSubmitted: (supplier?: Supplier) => void;
}

export function SupplierForm({ supplier, onFormSubmitted }: SupplierFormProps) {
  const { toast } = useToast();
  
  const defaultValues: Partial<SupplierFormValues> = {
    supplier_company_name: supplier?.supplier_company_name || '',
    image_url: supplier?.image_url || '',
    office_address: supplier?.office_address || '',
    city: supplier?.city || '',
    state: supplier?.state || '',
    zip: supplier?.zip || '',
    country: supplier?.country || '',
    coordinator_name: supplier?.coordinator_name || '',
    phone_number: supplier?.phone_number || '',
    fax: supplier?.fax || '',
    email: supplier?.email || '',
    url: supplier?.url || '',
    remarks: supplier?.remarks || '',
  };

  const form = useForm<SupplierFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

  async function onSubmit(values: SupplierFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');

      if (supplier) {
        // Update existing supplier
        const { data: updatedSupplier, error } = await supabase
          .from('suppliers')
          .update(values)
          .eq('id', supplier.id)
          .select()
          .single();
        if (error) throw error;
        toast({ title: 'Success!', description: 'Supplier has been updated.' });
        onFormSubmitted(updatedSupplier);
      } else {
        // Create new supplier
        const { data: newSupplier, error } = await supabase
          .from('suppliers')
          .insert([{ ...values, user_id: user.id }])
          .select()
          .single();
        if (error) throw error;
        toast({ title: 'Success!', description: 'New supplier has been created.' });
        onFormSubmitted(newSupplier);
      }
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('suppliers_supplier_company_name_key')) {
        toast({
            title: 'Duplicate Supplier Name',
            description: `A supplier with the name "${values.supplier_company_name}" already exists.`,
            variant: 'destructive',
        });
      } else {
        toast({
            title: 'Error saving supplier',
            description: err.message,
            variant: 'destructive',
        });
      }
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <FormField control={form.control} name="supplier_company_name" render={({ field }) => (<FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="e.g. ACME Inc." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel>Logo URL</FormLabel><FormControl><Input placeholder="e.g. https://logo.clearbit.com/acme.com" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          
          <FormField control={form.control} name="office_address" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Address</FormLabel><FormControl><Textarea placeholder="e.g. 123 Main St" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="city" render={({ field }) => (<FormItem><FormLabel>City</FormLabel><FormControl><Input placeholder="e.g. Vientiane" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="state" render={({ field }) => (<FormItem><FormLabel>State</FormLabel><FormControl><Input placeholder="e.g. Vientiane Prefecture" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="zip" render={({ field }) => (<FormItem><FormLabel>Zip</FormLabel><FormControl><Input placeholder="e.g. 01000" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="country" render={({ field }) => (<FormItem><FormLabel>Country</FormLabel><FormControl><Input placeholder="e.g. Laos" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />

          <FormField control={form.control} name="coordinator_name" render={({ field }) => (<FormItem><FormLabel>Contact</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="phone_number" render={({ field }) => (<FormItem><FormLabel>Phone</FormLabel><FormControl><Input placeholder="e.g. +856 20 1234 5678" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="fax" render={({ field }) => (<FormItem><FormLabel>Fax</FormLabel><FormControl><Input placeholder="e.g. +856 21 987 654" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" placeholder="e.g. contact@acme.com" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          
          <FormField control={form.control} name="url" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>URL</FormLabel><FormControl><Input placeholder="e.g. https://acme.com" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="remarks" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="e.g. Preferred supplier for electronics" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving...' : 'Save Supplier'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
