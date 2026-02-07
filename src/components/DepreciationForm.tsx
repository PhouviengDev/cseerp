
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
        // Update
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
        // Create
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
      const err = error as Error;
      if (err.message.includes('depreciations_name_key')) {
        toast({
            title: 'Duplicate Name',
            description: `A depreciation rule with the name "${values.name}" already exists.`,
            variant: 'destructive',
        });
      } else {
        toast({
            title: 'Error saving depreciation rule',
            description: err.message,
            variant: 'destructive',
        });
      }
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 gap-4">
          <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="e.g. Laptop Depreciation" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="duration_months" render={({ field }) => (<FormItem><FormLabel>Duration (in months)</FormLabel><FormControl><Input type="number" placeholder="e.g. 36" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="minimum_value" render={({ field }) => (<FormItem><FormLabel>Minimum Value (USD)</FormLabel><FormControl><Input type="number" step="0.01" placeholder="e.g. 200" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Any notes..." {...field} /></FormControl><FormMessage /></FormItem>)} />
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving...' : 'Save Rule'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
