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
  score: z.coerce.number().optional(),
  grade: z.string().optional(),
  coordinator_name: z.string().optional(),
  phone_number: z.string().optional(),
  email: z.string().email('Invalid email address.').optional().or(z.literal('')),
  location: z.string().optional(),
  office_address: z.string().optional(),
  department: z.string().optional(),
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
    score: supplier?.score || undefined,
    grade: supplier?.grade || '',
    coordinator_name: supplier?.coordinator_name || '',
    phone_number: supplier?.phone_number || '',
    email: supplier?.email || '',
    location: supplier?.location || '',
    office_address: supplier?.office_address || '',
    department: supplier?.department || '',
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
          <FormField control={form.control} name="supplier_company_name" render={({ field }) => (<FormItem><FormLabel>Supplier Company Name</FormLabel><FormControl><Input placeholder="e.g. ACME Inc." {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="coordinator_name" render={({ field }) => (<FormItem><FormLabel>Coordinator Name</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" placeholder="e.g. contact@acme.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="phone_number" render={({ field }) => (<FormItem><FormLabel>Phone Number</FormLabel><FormControl><Input placeholder="e.g. +1-555-123-4567" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="location" render={({ field }) => (<FormItem><FormLabel>Location</FormLabel><FormControl><Input placeholder="e.g. Vientiane" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="department" render={({ field }) => (<FormItem><FormLabel>Department</FormLabel><FormControl><Input placeholder="e.g. Sales" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="score" render={({ field }) => (<FormItem><FormLabel>Score</FormLabel><FormControl><Input type="number" placeholder="e.g. 85" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="grade" render={({ field }) => (<FormItem><FormLabel>Grade</FormLabel><FormControl><Input placeholder="e.g. A+" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="office_address" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Office Address</FormLabel><FormControl><Textarea placeholder="e.g. 123 Main St, Vientiane, Laos" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="remarks" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Remarks</FormLabel><FormControl><Textarea placeholder="e.g. Preferred supplier for electronics" {...field} /></FormControl><FormMessage /></FormItem>)} />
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
