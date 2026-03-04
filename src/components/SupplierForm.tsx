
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
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Info, ImageIcon, MapPin, User, Phone, Mail, Globe, MessageSquare, Save, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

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
      toast({
        title: 'Error saving supplier',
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
              Company Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="supplier_company_name" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Info className="h-3.5 w-3.5" />Company Name *</FormLabel><FormControl><Input placeholder="e.g. ACME Inc." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><ImageIcon className="h-3.5 w-3.5" />Logo URL</FormLabel><FormControl><Input placeholder="e.g. https://logo.clearbit.com/acme.com" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <MapPin className="h-5 w-5 text-primary"/>
              Office Location
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <FormField control={form.control} name="office_address" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Address</FormLabel><FormControl><Textarea placeholder="e.g. 123 Main St" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <FormField control={form.control} name="city" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />City</FormLabel><FormControl><Input placeholder="Vientiane" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
              <FormField control={form.control} name="state" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />State</FormLabel><FormControl><Input placeholder="Prefecture" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
              <FormField control={form.control} name="zip" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Zip</FormLabel><FormControl><Input placeholder="01000" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
              <FormField control={form.control} name="country" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Country</FormLabel><FormControl><Input placeholder="Laos" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
            </div>
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="h-5 w-5 text-primary"/>
              Point of Contact
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FormField control={form.control} name="coordinator_name" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><User className="h-3.5 w-3.5" />Contact Person</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
            <FormField control={form.control} name="phone_number" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" />Phone</FormLabel><FormControl><Input placeholder="+856 20 ..." {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
            <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" />Email</FormLabel><FormControl><Input type="email" placeholder="contact@supplier.com" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="fax" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" />Fax</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
            <FormField control={form.control} name="url" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel className="flex items-center gap-2"><Globe className="h-3.5 w-3.5" />Website URL</FormLabel><FormControl><Input placeholder="https://..." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary"/>
              Additional Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <FormField control={form.control} name="remarks" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5" />Internal Notes</FormLabel><FormControl><Textarea placeholder="Any other relevant details..." className="min-h-[100px]" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
          </CardContent>
        </Card>

        <div className="flex justify-end pt-4">
          <Button type="submit" size="lg" disabled={form.formState.isSubmitting} className="min-w-[160px] shadow-lg">
            {form.formState.isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
            {form.formState.isSubmitting ? 'Saving...' : 'Save Supplier'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
