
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
import type { Depreciation } from '@/types';
import { Info, Clock, Banknote, MessageSquare, Save, Loader2 } from 'lucide-react';

const formSchema = z.object({
  name: z.string().min(1, 'Name is required.'),
  duration_months: z.coerce.number().min(1, 'Duration must be at least 1 month.'),
  minimum_value: z.coerce.number().min(0, 'Minimum value cannot be negative.'),
  notes: z.string().optional(),
});

type DepreciationFormValues = z.infer<typeof formSchema>;

interface DepreciationFormProps {
  depreciation: Depreciation | null;
  onFormSubmitted: (depreciation?: Depreciation) => void;
}

export function DepreciationForm({ depreciation, onFormSubmitted }: DepreciationFormProps) {
  const { toast } = useToast();
  
  const defaultValues: Partial<DepreciationFormValues> = {
    name: depreciation?.name || '',
    duration_months: depreciation?.duration_months || undefined,
    minimum_value: depreciation?.minimum_value || undefined,
    notes: depreciation?.notes || '',
  };

  const form = useForm<DepreciationFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

  async function onSubmit(values: DepreciationFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');

      if (depreciation) {
        const { data: updatedDepreciation, error } = await supabase
          .from('depreciations')
          .update(values)
          .eq('id', depreciation.id)
          .select()
          .single();
        if (error) throw error;
        toast({ title: 'Success!', description: 'Depreciation rule has been updated.' });
        onFormSubmitted(updatedDepreciation);
      } else {
        const { data: newDepreciation, error } = await supabase
          .from('depreciations')
          .insert([{ ...values, user_id: user.id }])
          .select()
          .single();
        if (error) throw error;
        toast({ title: 'Success!', description: 'New depreciation rule has been created.' });
        onFormSubmitted(newDepreciation);
      }
    } catch (error) {
      toast({
        title: 'Error saving depreciation rule',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 gap-4">
          <FormField control={form.control} name="name" render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2"><Info className="h-3.5 w-3.5" />Rule Name *</FormLabel>
              <FormControl><Input placeholder="e.g. Laptop Depreciation" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="duration_months" render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2"><Clock className="h-3.5 w-3.5" />Duration (Months)</FormLabel>
              <FormControl><Input type="number" placeholder="e.g. 36" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="minimum_value" render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Minimum Value (USD)</FormLabel>
              <FormControl><Input type="number" step="0.01" placeholder="e.g. 200" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="notes" render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5" />Notes</FormLabel>
              <FormControl><Textarea placeholder="Any other relevant details..." {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {form.formState.isSubmitting ? 'Saving...' : 'Save Rule'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
