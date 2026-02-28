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
import type { Category, Supplier, License, Department, Location } from '@/types';
import { Textarea } from './ui/textarea';
import { Switch } from './ui/switch';

const formSchema = z.object({
  name: z.string().min(1, 'License Name is required.'),
  product: z.string().min(1, 'Product is required.'),
  category_id: z.string().optional(),
  total_seats: z.coerce.number().min(1, 'Total seats must be at least 1.'),
  expiration_date: z.date().optional(),
  purchase_cost: z.coerce.number().optional(),
  location_id: z.string().optional(),
  notes: z.string().optional(),
});

export function LicenseForm({ license, onFormSubmitted }: { license: License | null, onFormSubmitted: () => void }) {
  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: license?.name || '',
      product: license?.product || '',
      category_id: license?.category_id || '',
      total_seats: license?.total_seats || 1,
      expiration_date: license?.expiration_date ? new Date(license.expiration_date) : undefined,
      purchase_cost: license?.purchase_cost ?? 0,
      location_id: license?.location_id || '',
      notes: license?.notes || '',
    },
  });

  useEffect(() => {
    async function fetchData() {
      const [catRes, locRes] = await Promise.all([
        supabase.from('categories').select('*'),
        supabase.from('locations').select('*'),
      ]);
      setCategories(catRes.data || []);
      setLocations(locRes.data || []);
    }
    fetchData();
  }, []);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const dataToSave = { ...values, user_id: user.id, expiration_date: values.expiration_date?.toISOString() };
      if (license) {
        await supabase.from('licenses').update(dataToSave).eq('id', license.id);
      } else {
        await supabase.from('licenses').insert(dataToSave);
      }
      toast({ title: 'Success!' });
      onFormSubmitted();
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Name *</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>)} />
          <FormField control={form.control} name="total_seats" render={({ field }) => (<FormItem><FormLabel>Seats *</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>)} />
          <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea {...field} /></FormControl></FormItem>)} />
        </div>
        <Button type="submit"><Save className="mr-2 h-4 w-4" />Save License</Button>
      </form>
    </Form>
  );
}
