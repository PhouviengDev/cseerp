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
import type { Manufacturer } from '@/types';

const formSchema = z.object({
  name: z.string().min(1, 'Name is required.'),
  url: z.string().url().optional().or(z.literal('')),
  support_url: z.string().url().optional().or(z.literal('')),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  notes: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
});

type ManufacturerFormValues = z.infer<typeof formSchema>;

interface ManufacturerFormProps {
  manufacturer: Manufacturer | null;
  onFormSubmitted: (manufacturer?: Manufacturer) => void;
}

export function ManufacturerForm({ manufacturer, onFormSubmitted }: ManufacturerFormProps) {
  const { toast } = useToast();
  
  const defaultValues: Partial<ManufacturerFormValues> = {
    name: manufacturer?.name || '',
    url: manufacturer?.url || '',
    support_url: manufacturer?.support_url || '',
    phone: manufacturer?.phone || '',
    email: manufacturer?.email || '',
    notes: manufacturer?.notes || '',
    image_url: manufacturer?.image_url || '',
  };

  const form = useForm<ManufacturerFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

  async function onSubmit(values: ManufacturerFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');

      if (manufacturer) {
        // Update existing manufacturer
        const { data: updatedManufacturer, error } = await supabase
          .from('manufacturers')
          .update(values)
          .eq('id', manufacturer.id)
          .select()
          .single();
        if (error) throw error;
        toast({ title: 'Success!', description: 'Manufacturer has been updated.' });
        onFormSubmitted(updatedManufacturer);
      } else {
        // Create new manufacturer
        const { data: newManufacturer, error } = await supabase
          .from('manufacturers')
          .insert([{ ...values, user_id: user.id }])
          .select()
          .single();
        if (error) throw error;
        toast({ title: 'Success!', description: 'New manufacturer has been created.' });
        onFormSubmitted(newManufacturer);
      }
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('manufacturers_name_key')) {
        toast({
            title: 'Duplicate Name',
            description: `A manufacturer with the name "${values.name}" already exists.`,
            variant: 'destructive',
        });
      } else {
        toast({
            title: 'Error saving manufacturer',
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
          <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="e.g. Adobe" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel>Image URL</FormLabel><FormControl><Input placeholder="e.g. https://logo.clearbit.com/adobe.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="url" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>URL</FormLabel><FormControl><Input placeholder="e.g. https://adobe.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="support_url" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Support URL</FormLabel><FormControl><Input placeholder="e.g. https://helpx.adobe.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="phone" render={({ field }) => (<FormItem><FormLabel>Phone</FormLabel><FormControl><Input placeholder="e.g. 1-800-585-0774" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" placeholder="e.g. support@adobe.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Any notes..." {...field} /></FormControl><FormMessage /></FormItem>)} />
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving...' : 'Save Manufacturer'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
