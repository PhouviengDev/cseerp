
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
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Info, ImageIcon, Globe, Phone, Mail, MessageSquare, Save, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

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
      toast({
        title: 'Error saving manufacturer',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Info className="h-5 w-5 text-primary"/>
              Identification
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Info className="h-3.5 w-3.5" />Name *</FormLabel><FormControl><Input placeholder="e.g. Adobe" {...field} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><ImageIcon className="h-3.5 w-3.5" />Logo URL</FormLabel><FormControl><Input placeholder="e.g. https://logo.clearbit.com/adobe.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary"/>
              Online Presence
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="url" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Globe className="h-3.5 w-3.5" />Main Website</FormLabel><FormControl><Input placeholder="e.g. https://adobe.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="support_url" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Globe className="h-3.5 w-3.5" />Support Portal</FormLabel><FormControl><Input placeholder="e.g. https://helpx.adobe.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Phone className="h-5 w-5 text-primary"/>
              Contact Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="phone" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" />Phone</FormLabel><FormControl><Input placeholder="e.g. 1-800-585-0774" {...field} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" />Email</FormLabel><FormControl><Input type="email" placeholder="e.g. support@adobe.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary"/>
              Additional Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5" />Notes</FormLabel><FormControl><Textarea placeholder="Any notes..." className="min-h-[100px]" {...field} /></FormControl><FormMessage /></FormItem>)} />
          </CardContent>
        </Card>

        <div className="flex justify-end pt-4">
          <Button type="submit" size="lg" disabled={form.formState.isSubmitting} className="min-w-[160px] shadow-lg">
            {form.formState.isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
            {form.formState.isSubmitting ? 'Saving...' : 'Save Manufacturer'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
