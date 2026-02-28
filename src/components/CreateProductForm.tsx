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
import { CalendarIcon, Loader2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState } from 'react';
import type { Category, Group, Type, Supplier, Location } from '@/types';
import { Textarea } from './ui/textarea';

const formSchema = z.object({
  item_code: z.string().min(1, 'Item code is required.'),
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  category_id: z.string().optional(),
  group_id: z.string().optional(),
  type_id: z.string().optional(),
  location_id: z.string().min(1, 'Location is required.'),
  manufacturer: z.string().optional().or(z.literal('')),
  model_number: z.string().optional().or(z.literal('')),
  end_of_life_date: z.date().optional(),
  purchase_value: z.coerce.number().optional(),
  original_currency: z.string().optional(),
  supplier: z.string().optional().or(z.literal('')),
  minimum_quantity: z.coerce.number().optional(),
  notes: z.string().optional().or(z.literal('')),
});

export function CreateProductForm({ onProductCreated }: { onProductCreated: () => void }) {
  const { toast } = useToast();
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { item_code: '', item_name: '', original_currency: 'USD' },
  });

  useEffect(() => {
    async function fetchData() {
      const [catRes, grpRes, typeRes, supRes, locRes] = await Promise.all([
        supabase.from('categories').select('*'), supabase.from('groups').select('*'),
        supabase.from('types').select('*').eq('category', 'A-TYPE'),
        supabase.from('suppliers').select('*').order('supplier_company_name'),
        supabase.from('locations').select('*'),
      ]);
      setAllCategories(catRes.data || []);
      setAllGroups(grpRes.data || []);
      setTypes(typeRes.data || []);
      setSuppliers(supRes.data || []);
      setLocations(locRes.data || []);
    }
    fetchData();
  }, []);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { category_id, ...finalValues } = values;
      const { error } = await supabase.from('asset_parts').insert({ ...finalValues, user_id: user.id });
      if (error) throw error;
      toast({ title: 'Success!' });
      onProductCreated();
    } catch (error) {
      toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField control={form.control} name="item_code" render={({ field }) => (<FormItem><FormLabel>Item Code *</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>)} />
          <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name *</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>)} />
          <FormField control={form.control} name="location_id" render={({ field }) => (<FormItem><FormLabel>Location *</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger></FormControl><SelectContent>{locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select></FormItem>)} />
          <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea {...field} /></FormControl></FormItem>)} />
        </div>
        <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? 'Saving...' : 'Create Product'}</Button>
      </form>
    </Form>
  );
}
