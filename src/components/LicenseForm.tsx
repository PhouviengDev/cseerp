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
  MessageSquare, 
  Image as ImageIcon,
  Tag,
  Hash,
  Package,
  Info,
  Building,
  KeyRound,
  Users,
  RefreshCw
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { useEffect, useState, useRef } from 'react';
import type { License, Supplier } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useLanguage } from '@/contexts/LanguageContext';

const formatWithCommas = (value: string | number | undefined | null) => {
  if (value === undefined || value === null || value === '') return '';
  const stringValue = value.toString().replace(/,/g, '');
  const parts = stringValue.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
};

const formSchema = z.object({
  name: z.string().min(1, 'License Name is required.'),
  product: z.string().min(1, 'Product Name is required.'),
  manufacturer: z.string().optional(),
  license_key: z.string().optional(),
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
  notes: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
});

type LicenseFormValues = z.infer<typeof formSchema>;

interface LicenseFormProps {
  license: License | null;
  onFormSubmitted: () => void;
}

export function LicenseForm({ license, onFormSubmitted }: LicenseFormProps) {
  const { t } = useLanguage();
  const { toast } = useToast();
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
      manufacturer: license?.manufacturer || '',
      license_key: license?.license_key || '',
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
        const { data: supRes } = await supabase.from('suppliers').select('*').order('supplier_company_name');
        setSuppliers(supRes || []);
      } catch (error) {
        console.error('Error fetching suppliers:', error);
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

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-2xl";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <ImageIcon className="h-3.5 w-3.5 text-primary"/>
              {t('Identity & Media')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="image_url" render={({ field }) => (
                <FormItem className="mb-8">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <ImageIcon className="h-3.5 w-3.5" />
                    {t('Software Logo / Box Shot')}
                  </FormLabel>
                  <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" />
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 mt-2">
                    <div className="h-32 w-32 rounded-2xl border-2 border-dashed bg-slate-50 flex items-center justify-center overflow-hidden shrink-0 transition-all hover:bg-slate-100">
                      {field.value ? (
                        <img src={field.value} alt="Preview" className="h-full w-full object-contain p-3" />
                      ) : (
                        <ImageIcon className="h-10 w-10 text-slate-200" />
                      )}
                    </div>
                    <div className="flex flex-col gap-3 justify-center">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="outline" onClick={handleUploadClick} disabled={isUploading} size="sm" className="rounded-xl h-10 border-slate-200 font-bold text-[10px] uppercase tracking-widest px-5">
                          {isUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <Upload className="mr-2 h-3.5 w-3.5" />}
                          {field.value ? t('Replace') : t('Upload Image')}
                        </Button>
                        {field.value && (
                          <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/5 rounded-xl h-10 font-bold text-[10px] uppercase tracking-widest px-5" onClick={() => field.onChange('')}>
                            <Trash2 className="mr-2 h-3.5 w-3.5" />{t('Remove')}
                          </Button>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium max-w-[240px] leading-relaxed">
                        {t('Add a visual reference for the software product.')}
                      </p>
                    </div>
                  </div>
                </FormItem>
              )} />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Info className="h-3.5 w-3.5" />{t('License Name')} *</FormLabel>
                      <FormControl><Input {...field} placeholder={t('e.g. Adobe Creative Cloud')} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="product" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Package className="h-3.5 w-3.5" />{t('Product')} *</FormLabel>
                      <FormControl><Input {...field} placeholder={t('e.g. Photoshop / Acrobat')} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="manufacturer" render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Building className="h-3.5 w-3.5" />{t('Manufacturer')}</FormLabel>
                      <FormControl><Input {...field} placeholder={t('e.g. Adobe')} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                    </FormItem>
                  )} />
              </div>
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <KeyRound className="h-3.5 w-3.5 text-primary"/>
              {t('Entitlement & Seats')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="license_key" render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><KeyRound className="h-3.5 w-3.5" />{t('License Key')}</FormLabel>
                  <FormControl><Input {...field} placeholder="XXXXX-XXXXX-XXXXX" className="h-10 font-mono bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="total_seats" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Users className="h-3.5 w-3.5" />{t('Total Seats')} *</FormLabel>
                  <FormControl><Input type="number" {...field} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="reorder_threshold" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Tag className="h-3.5 w-3.5" />{t('Reorder Threshold')}</FormLabel>
                  <FormControl><Input type="number" {...field} placeholder={t('Notify when seats reach...')} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="auto_renewal_enabled" render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-2xl border p-4 shadow-sm md:col-span-2 bg-slate-50/30 border-slate-100">
                  <div className="space-y-0.5">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-widest text-slate-600 flex items-center gap-2"><RefreshCw className="h-3.5 w-3.5" />{t('Auto-Renewal')}</FormLabel>
                    <p className="text-[10px] text-slate-400 font-medium leading-relaxed">{t('Check this if the license renews automatically.')}</p>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Banknote className="h-3.5 w-3.5 text-primary"/>
              {t('Finance & Lifecycle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <FormField control={form.control} name="purchase_date" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />{t('Purchase Date')}</FormLabel>
                  <Popover open={purchaseDateOpen} onOpenChange={setPurchaseDateOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button type="button" variant={'outline'} className={cn('w-full pl-4 h-10 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl text-xs', !field.value && 'text-muted-foreground')}>
                          {field.value ? format(field.value, 'MMM do, yyyy') : <span>{t('Pick a date')}</span>}
                          <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                      <CalendarComponent mode="single" selected={field.value} onSelect={(date) => { field.onChange(date); setPurchaseDateOpen(false); }} defaultMonth={field.value || new Date()} initialFocus />
                    </PopoverContent>
                  </Popover>
                </FormItem>
              )} />
              <FormField control={form.control} name="expiration_date" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />{t('Expiration Date')}</FormLabel>
                  <Popover open={expirationDateOpen} onOpenChange={setExpirationDateOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button type="button" variant={'outline'} className={cn('w-full pl-4 h-10 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl text-xs', !field.value && 'text-muted-foreground')}>
                          {field.value ? format(field.value, 'MMM do, yyyy') : <span>mm/dd/yyyy</span>}
                          <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                      <CalendarComponent mode="single" selected={field.value} onSelect={(date) => { field.onChange(date); setExpirationDateOpen(false); }} initialFocus />
                    </PopoverContent>
                  </Popover>
                </FormItem>
              )} />
              
              <div className="flex gap-0 items-end">
                <FormField control={form.control} name="purchase_currency" render={({ field }) => (
                  <FormItem className="w-[80px] shrink-0">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />{t('Curr.')}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger className="rounded-r-none border-r-0 h-10 bg-slate-50/50 border-slate-200 rounded-l-xl font-bold px-3 text-xs"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent className="rounded-xl border-none shadow-2xl">
                        <SelectItem value="USD">USD</SelectItem>
                        <SelectItem value="LAK">LAK</SelectItem>
                        <SelectItem value="THB">THB</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="purchase_cost" render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">{t('Purchase Cost')}</FormLabel>
                    <FormControl>
                      <Input 
                        type="text" 
                        placeholder="0" 
                        {...field} 
                        value={formatWithCommas(field.value)}
                        onChange={(e) => {
                          const val = e.target.value.replace(/,/g, '');
                          if (val === '' || /^\d*\.?\d*$/.test(val)) {
                            field.onChange(val);
                          }
                        }}
                        className="rounded-l-none h-10 bg-slate-50/50 border-slate-200 rounded-r-xl font-bold px-4 text-xs" 
                      />
                    </FormControl>
                  </FormItem>
                )} />
              </div>

              {purchaseCurrency !== 'USD' && (
                <>
                  <FormField control={form.control} name="exchange_rate" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <RefreshCw className="h-3.5 w-3.5" />
                        {t('Exchange Rate')}
                      </FormLabel>
                      <FormControl>
                        <Input 
                          type="text" 
                          placeholder={t('Rate to 1 USD')} 
                          value={formatWithCommas(field.value)}
                          onChange={(e) => {
                            const val = e.target.value.replace(/,/g, '');
                            if (val === '' || /^\d*\.?\d*$/.test(val)) {
                              field.onChange(val);
                            }
                          }}
                          className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <Banknote className="h-3.5 w-3.5" />
                        {t('Cost (USD)')}
                      </FormLabel>
                      <FormControl>
                        <Input 
                          type="text" 
                          readOnly 
                          className="h-10 bg-primary/5 border-primary/10 rounded-xl font-bold px-4 text-xs text-primary shadow-inner" 
                          {...field} 
                          value={formatWithCommas(field.value)} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </>
              )}

              <FormField control={form.control} name="order_number" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Hash className="h-3.5 w-3.5" />{t('Order Number')}</FormLabel>
                  <FormControl><Input {...field} placeholder={t('PO Number')} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="supplier" render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Building className="h-3.5 w-3.5" />{t('Supplier')}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl><SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"><SelectValue placeholder={t('Select supplier')} /></SelectTrigger></FormControl>
                    <SelectContent className="rounded-xl border-none shadow-2xl">{suppliers.map(s => <SelectItem key={s.id} value={s.supplier_company_name!} className="text-xs py-2.5">{s.supplier_company_name}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <MessageSquare className="h-3.5 w-3.5 text-primary"/>
              {t('Notes')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormControl><Textarea placeholder={t('Any additional information about this license...')} className="min-h-[100px] resize-none bg-slate-50/50 border-slate-200 rounded-2xl font-medium focus:bg-white transition-colors py-3 text-xs" {...field} value={field.value ?? ''}/></FormControl>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 pb-8">
            <Button type="submit" size="lg" disabled={form.formState.isSubmitting} className="min-w-[180px] h-12 rounded-xl shadow-lg font-bold text-sm bg-slate-900 hover:bg-slate-800 transition-all active:scale-95">
              {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {license ? t('Update License') : t('Save License')}
            </Button>
        </div>
      </form>
    </Form>
  );
}
