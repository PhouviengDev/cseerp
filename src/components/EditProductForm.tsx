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
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import { useEffect } from 'react';
import type { SparePart } from '@/types';
import { Textarea } from './ui/textarea';

const formSchema = z.object({
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  manufacturer: z.string().optional().or(z.literal('')),
  model_number: z.string().optional().or(z.literal('')),
  purchase_value: z.coerce.number().optional(),
  notes: z.string().optional().or(z.literal('')),
});

export function EditProductForm({ product, onProductUpdated }: { product: SparePart, onProductUpdated: () => void }) {
  const { toast } = useToast();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        item_name: product.item_name || '',
        image_url: product.image_url || '',
        manufacturer: product.manufacturer || '',
        model_number: product.model_number || '',
        purchase_value: product.purchase_value || 0,
        notes: product.notes || '',
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const { error } = await supabase.from('asset_parts').update(values).eq('item_code', product.item_code!);
      if (error) throw error;
      toast({ title: 'Success!' });
      onProductUpdated();
    } catch (error) {
      toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>)} />
          <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea {...field} /></FormControl></FormItem>)} />
        </div>
        <Button type="submit" disabled={form.formState.isSubmitting}>Update Product</Button>
      </form>
    </Form>
  );
}
