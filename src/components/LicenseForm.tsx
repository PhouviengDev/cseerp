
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
import { 
  Calendar as CalendarIcon, 
  Save, 
  Loader2, 
  Upload, 
  Trash2, 
  Banknote, 
  MapPin, 
  MessageSquare, 
  Image as ImageIcon,
  Tag,
  Hash,
  Package,
  Info,
  Building,
  KeyRound,
  Users,
  Bell,
  RefreshCw,
  Briefcase,
  ShieldCheck
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { format, addMonths, isValid } from 'date-fns';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { useEffect, useState, useRef } from 'react';
import type { License, Category, Location, Department, Supplier } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';

const formSchema = z.object({
  name: z.string().min(1, 'License Name is required.'),
  product: z.string().min(1, 'Product Name is required.'),
  category_id: z.string().optional(),
  manufacturer: z.string().optional(),
  license_key: z.string().optional(),
  serial_number: z.string().optional(),
  total_seats: z.coerce.number().min(1, 'Total seats must be at least 1.'),
  reorder_threshold: z.coerce.number().optional(),
  auto_renewal_enabled: z.boolean().default(false),
  purchase_date: z.date().optional(),
  expiration_date: z.date().optional(),
  purchase_cost: z.coerce.number().optional(),
  purchase_currency: z.string().default('USD'),
  exchange_rate: z.coerce.number().optional(),
  equivalent_in_usd: z.coerce.number().optional(),
  order_number: z.string().optional(),
  supplier: z.string().optional(),
  location_id: z.string().optional(),
  department_id: z.string().optional(),
  notes: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
});

type LicenseFormValues = z.infer<typeof formSchema>;

interface LicenseFormProps {
  license: License | null;
  onFormSubmitted: () => void;
}

export function LicenseForm({ license, onFormSubmitted }: LicenseFormProps) {
  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [purchaseDateOpen, setPurchaseDateOpen] = useState(false);
  const [expirationDateOpen, setExpirationDateOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<LicenseFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: license?.name || '',
      product: license?.product || '',
      category_id: license?.category_id || '',
      manufacturer: license?.manufacturer || '',
      license_key: license?.license_key || '',
      serial_number: license?.serial_number || '',
      total_seats: license?.total_seats || 1,
      reorder_threshold: license?.reorder_threshold || 0,
      auto_renewal_enabled: license?.auto_renewal_enabled || false,
      purchase_date: license?.purchase_date ? new Date(license.purchase_date) : undefined,
      expiration_date: license?.expiration_date ? new Date(license.expiration_date) : undefined,
      purchase_cost: license?.purchase_cost || 0,
      purchase_currency: license?.purchase_currency || 'USD',
      exchange_rate: license?.exchange_rate || 1,
      equivalent_in_usd: license?.equivalent_in_usd || 0,
      order_number: license?.order_number || '',
      supplier: license?.supplier || '',
      location_id: license?.location_id || '',
      department_id: license?.department_id || '',
      notes: license?.notes || '',
      image_url: license?.image_url || '',
    },
  });

  const purchaseCurrency = form.watch('purchase_currency');
  const purchaseCost = form.watch('purchase_cost');
  const exchangeRate = form.watch('exchange_rate');

  useEffect(() => {
    if (purchaseCurrency === 'USD') {
      form.setValue('equivalent_in_usd', purchaseCost || 0);
      form.setValue('exchange_rate', 1);
    } else if (purchaseCost && exchangeRate && exchangeRate > 0) {
      form.setValue('equivalent_in_usd', purchaseCost / exchangeRate);
    }
  }, [purchaseCurrency, purchaseCost, exchangeRate, form]);

  useEffect(() => {
    async function fetchData() {
      try {
        const [catRes, locRes, depRes, supRes] = await Promise.all([
          supabase.from('categories').select('*').order('name'),
          supabase.from('locations').select('*').order('name'),
          supabase.from('departments').select('*').order('name'),
          supabase.from('suppliers').select('*').order('supplier_company_name'),
        ]);
        setCategories(catRes.data || []);
        setLocations(locRes.data || []);
        setDepartments(depRes.data || []);
        setSuppliers(supRes.data || []);
      } catch (error) {
        console.error('Error fetching form data:', error);
      }
    }
    fetchData();
  }, []);

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated.');
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `licenses/${fileName}`;
      const { error: uploadError } = await supabase.storage.from('images').upload(filePath, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
      form.setValue('image_url', publicUrl, { shouldValidate: true });
      toast({ title: 'Image uploaded successfully!' });
    } catch (error) {
      toast({ title: 'Upload Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  async function onSubmit(values: LicenseFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const submissionValues: any = {
        ...values,
        user_id: user.id,
        purchase_date: values.purchase_date?.toISOString(),
        expiration_date: values.expiration_date?.toISOString(),
      };

      // Clean empty strings for UUID fields
      const uuidFields = ['category_id', 'location_id', 'department_id'];
      uuidFields.forEach(field => {
        if (submissionValues[field] === '') submissionValues[field] = null;
      });

      if (license) {
        const { error } = await supabase.from('licenses').update(submissionValues).eq('id', license.id);
        if (error) throw error;
        toast({ title: 'License Updated Successfully' });
      } else {
        const { error } = await supabase.from('licenses').insert(submissionValues);
        if (error) throw error;
        toast({ title: 'License Created Successfully' });
      }
      onFormSubmitted();
    } catch (error) {
      toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    }
  }

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-primary"/>
              Identity & Media
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="image_url" render={({ field }) => (
                <FormItem className="mb-8">
                  <FormLabel className="text-muted-foreground flex items-center gap-2">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Software Logo / Box Shot
                  </FormLabel>
                  <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" />
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 mt-2">
                    <div className="h-32 w-32 rounded-xl border-2 border-dashed bg-muted/20 flex items-center justify-center overflow-hidden shrink-0 transition-all hover:bg-muted/30">
                      {field.value ? (
                        <img src={field.value} alt="Preview" className="h-full w-full object-contain p-2" />
                      ) : (
                        <ImageIcon className="h-10 w-10 text-muted-foreground/30" />
                      )}
                    </div>
                    <div className="flex flex-col gap-3 justify-center">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="outline" onClick={handleUploadClick} disabled={isUploading} size="sm">
                          {isUploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="mr-2 h-4 w-4" />}
                          {field.value ? 'Replace' : 'Upload Image'}
                        </Button>
                        {field.value && (
                          <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10" onClick={() => field.onChange('')}>
                            <Trash2 className="mr-2 h-4 w-4" />Remove
                          </Button>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground max-w-[240px]">
                        Add a visual reference for the software product.
                      </p>
                    </div>
                  </div>
                </FormItem>
              )} />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Info className="h-3.5 w-3.5" />License Name *</FormLabel>
                      <FormControl><Input {...field} placeholder="e.g. Adobe Creative Cloud" className="bg-muted/10"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="product" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Package className="h-3.5 w-3.5" />Product *</FormLabel>
                      <FormControl><Input {...field} placeholder="e.g. Photoshop / Acrobat" className="bg-muted/10"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="category_id" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Tag className="h-3.5 w-3.5" />Category</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl><SelectTrigger className="bg-muted/10"><SelectValue placeholder="Select category" /></SelectTrigger></FormControl>
                        <SelectContent>{categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="manufacturer" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2"><Building className="h-3.5 w-3.5" />Manufacturer</FormLabel>
                      <FormControl><Input {...field} placeholder="e.g. Adobe" className="bg-muted/10"/></FormControl>
                    </FormItem>
                  )} />
              </div>
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary"/>
              Entitlement & Seats
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="license_key" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2"><KeyRound className="h-3.5 w-3.5" />License Key</FormLabel>
                  <FormControl><Input {...field} placeholder="XXXXX-XXXXX-XXXXX" className="font-mono bg-muted/10"/></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="serial_number" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2"><Hash className="h-3.5 w-3.5" />Serial Number</FormLabel>
                  <FormControl><Input {...field} placeholder="S/N or Activation Code" className="bg-muted/10"/></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="total_seats" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2"><Users className="h-3.5 w-3.5" />Total Seats *</FormLabel>
                  <FormControl><Input type="number" {...field} className="bg-muted/10"/></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="reorder_threshold" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2"><Bell className="h-3.5 w-3.5" />Reorder Threshold</FormLabel>
                  <FormControl><Input type="number" {...field} placeholder="Notify when seats reach..." className="bg-muted/10"/></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="auto_renewal_enabled" render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm md:col-span-2">
                  <div className="space-y-0.5">
                    <FormLabel className="flex items-center gap-2"><RefreshCw className="h-3.5 w-3.5" />Auto-Renewal</FormLabel>
                    <p className="text-xs text-muted-foreground">Enabled if this license renews automatically.</p>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Banknote className="h-5 w-5 text-primary"/>
              Finance & Lifecycle
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <FormField control={form.control} name="purchase_date" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />Purchase Date</FormLabel>
                  <Popover open={purchaseDateOpen} onOpenChange={setPurchaseDateOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button type="button" variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>
                          {field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                      <CalendarComponent mode="single" selected={field.value} onSelect={(date) => { field.onChange(date); setPurchaseDateOpen(false); }} defaultMonth={field.value || new Date()} initialFocus />
                    </PopoverContent>
                  </Popover>
                </FormItem>
              )} />
              <FormField control={form.control} name="expiration_date" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />Expiration Date</FormLabel>
                  <Popover open={expirationDateOpen} onOpenChange={setExpirationDateOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button type="button" variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>
                          {field.value ? format(field.value, 'PPP') : <span>mm/dd/yyyy</span>}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                      <CalendarComponent mode="single" selected={field.value} onSelect={(date) => { field.onChange(date); setExpirationDateOpen(false); }} initialFocus />
                    </PopoverContent>
                  </Popover>
                </FormItem>
              )} />
              
              <div className="flex gap-0 items-end">
                <FormField control={form.control} name="purchase_currency" render={({ field }) => (
                  <FormItem className="w-[100px] shrink-0">
                    <FormLabel className="flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Currency</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger className="rounded-r-none border-r-0 bg-muted/10"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="USD">USD</SelectItem>
                        <SelectItem value="LAK">LAK</SelectItem>
                        <SelectItem value="THB">THB</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="purchase_cost" render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel className="flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Cost</FormLabel>
                    <FormControl><Input type="number" step="0.01" {...field} className="rounded-l-none bg-muted/10" /></FormControl>
                  </FormItem>
                )} />
              </div>

              {purchaseCurrency !== 'USD' && (
                <>
                  <FormField control={form.control} name="exchange_rate" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <RefreshCw className="h-3.5 w-3.5" />
                        Exchange Rate
                      </FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" placeholder="Rate to 1 USD" {...field} value={field.value ?? ''} className="bg-muted/10" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Banknote className="h-3.5 w-3.5" />
                        Cost (USD)
                      </FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" readOnly className="bg-muted/20" {...field} value={field.value ?? ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </>
              )}

              <FormField control={form.control} name="order_number" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2"><Hash className="h-3.5 w-3.5" />Order Number</FormLabel>
                  <FormControl><Input {...field} placeholder="PO Number" className="bg-muted/10"/></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="supplier" render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel className="flex items-center gap-2"><Building className="h-3.5 w-3.5" />Supplier</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl><SelectTrigger className="bg-muted/10"><SelectValue placeholder="Select supplier" /></SelectTrigger></FormControl>
                    <SelectContent>{suppliers.map(s => <SelectItem key={s.id} value={s.supplier_company_name!}>{s.supplier_company_name}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <MapPin className="h-5 w-5 text-primary"/>
              Logistics
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="location_id" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Primary Location</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl><SelectTrigger className="bg-muted/10"><SelectValue placeholder="Select location" /></SelectTrigger></FormControl>
                    <SelectContent>{locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="department_id" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2"><Briefcase className="h-3.5 w-3.5" />Department</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl><SelectTrigger className="bg-muted/10"><SelectValue placeholder="Select department" /></SelectTrigger></FormControl>
                    <SelectContent>{departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary"/>
              Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormControl><Textarea placeholder="Any additional information about this license..." className="min-h-[120px] resize-none bg-muted/10 focus:bg-background transition-colors" {...field} value={field.value ?? ''}/></FormControl>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-6">
            <Button type="submit" size="lg" disabled={form.formState.isSubmitting} className="min-w-[160px] shadow-lg">
              {form.formState.isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
              {license ? 'Update License' : 'Save License'}
            </Button>
        </div>
      </form>
    </Form>
  );
}
