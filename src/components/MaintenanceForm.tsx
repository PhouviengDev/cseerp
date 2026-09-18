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
  ChevronsUpDown, 
  Check, 
  Save, 
  Loader2, 
  Search, 
  Wrench, 
  Building, 
  Clock, 
  Banknote, 
  ImageIcon, 
  MessageSquare, 
  Info,
  Package,
  CalendarCheck
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState, useRef } from 'react';
import type { AssetMaintenance, SparePart, Supplier } from '@/types';
import { Textarea } from './ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';

const formSchema = z.object({
  asset_id: z.string().min(1, 'Asset is required.'),
  maintenance_type: z.string().min(1, 'Maintenance type is required.'),
  title: z.string().min(1, 'Title is required.'),
  start_date: z.date({ required_error: 'Start date is required.' }),
  completion_date: z.date().optional(),
  cost: z.coerce.number().optional(),
  currency: z.string().optional(),
  supplier_id: z.string().optional(),
  notes: z.string().optional(),
  attachment: z.any().optional(),
});

type MaintenanceFormValues = z.infer<typeof formSchema>;

interface MaintenanceFormProps {
  maintenance: AssetMaintenance | null;
  onFormSubmitted: () => void;
  defaultAssetId?: string;
}

export function MaintenanceForm({ maintenance, onFormSubmitted, defaultAssetId }: MaintenanceFormProps) {
  const { toast } = useToast();
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isAssetSelectorOpen, setIsAssetSelectorOpen] = useState(false);
  const [isSupplierSelectorOpen, setIsSupplierSelectorOpen] = useState(false);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<MaintenanceFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        asset_id: maintenance?.asset_id || defaultAssetId || '',
        maintenance_type: maintenance?.maintenance_type || undefined,
        title: maintenance?.title || '',
        start_date: maintenance?.start_date ? new Date(maintenance.start_date) : new Date(),
        completion_date: maintenance?.completion_date ? new Date(maintenance.completion_date) : undefined,
        cost: maintenance?.cost || undefined,
        currency: (maintenance as any)?.currency || 'USD',
        supplier_id: maintenance?.supplier_id || '',
        notes: maintenance?.notes || '',
    },
  });

  useEffect(() => {
    if (!maintenance && defaultAssetId) {
      form.setValue('asset_id', defaultAssetId);
    }
  }, [defaultAssetId, maintenance, form]);

  useEffect(() => {
    async function fetchData() {
        try {
            const [
                { data: assetsData, error: assetsError },
                { data: suppliersData, error: suppliersError },
            ] = await Promise.all([
                supabase.from('asset_parts').select('id, asset_name, item_code').neq('status', 'Disposed'),
                supabase.from('suppliers').select('id, supplier_company_name'),
            ]);
            if (assetsError) throw assetsError;
            if (suppliersError) throw suppliersError;
            setAssets(assetsData || []);
            setSuppliers(suppliersData || []);
        } catch (error) {
            toast({ title: 'Error fetching data', description: (error as Error).message, variant: 'destructive'});
        }
    }
    fetchData();
  }, [toast]);

  async function onSubmit(values: MaintenanceFormValues) {
    setIsSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');
      
      let attachmentUrl: string | undefined = maintenance?.attachment_url || undefined;
      
      const fileToUpload = attachmentFile || (values.attachment && values.attachment.length > 0 ? values.attachment[0] : null);

      if (fileToUpload) {
        const sanitizedFileName = fileToUpload.name.replace(/[^\w.-]/g, '_');
        const fileName = `${user.id}-${Date.now()}-${sanitizedFileName}`;
        const filePath = `maintenance-attachments/${fileName}`;

        const { error: uploadError } = await supabase.storage
            .from('images')
            .upload(filePath, fileToUpload);

        if (uploadError) throw new Error(`Failed to upload attachment: ${uploadError.message}`);

        const { data: { publicUrl } } = supabase.storage
            .from('images')
            .getPublicUrl(filePath);
        
        attachmentUrl = publicUrl;
      }
      
      const { attachment, ...dataToSaveWithoutAttachment } = values;

      const dataToSave = {
          ...dataToSaveWithoutAttachment,
          start_date: values.start_date.toISOString(),
          completion_date: values.completion_date?.toISOString() || null,
          user_id: user.id,
          supplier_id: values.supplier_id || null,
          attachment_url: attachmentUrl,
      };

      if (maintenance) {
        const { error } = await supabase.from('asset_maintenances').update(dataToSave).eq('id', maintenance.id);
        if (error) throw error;
        toast({ title: 'Success!', description: 'Maintenance record has been updated.' });
      } else {
        const { error } = await supabase.from('asset_maintenances').insert(dataToSave);
        if (error) throw error;
        toast({ title: 'Success!', description: 'New maintenance record has been created.' });
      }
      onFormSubmitted();
    } catch (error) {
      toast({ title: 'Error saving record', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  }

  const [isSubmitting, setIsSubmitting] = useState(false);
  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-2xl overflow-hidden";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        
        {/* Section 1: Entity Linkage */}
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Package className="h-3.5 w-3.5 text-primary"/>
              Resource Linkage
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField
                control={form.control}
                name="asset_id"
                render={({ field }) => (
                <FormItem className="flex flex-col">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                      <Search className="h-3.5 w-3.5" /> Hardware Asset *
                    </FormLabel>
                    <Popover open={isAssetSelectorOpen} onOpenChange={setIsAssetSelectorOpen}>
                        <PopoverTrigger asChild>
                            <FormControl>
                            <Button variant="outline" role="combobox" className={cn('w-full justify-between h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs', !field.value && 'text-muted-foreground')}>
                                <span className="truncate">{field.value ? `${assets.find(a => a.id === field.value)?.asset_name} (${assets.find(a => a.id === field.value)?.item_code})` : 'Search for hardware...'}</span>
                                <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                            </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                            <Command>
                                <CommandInput placeholder="Type tag or name..." className="h-10" />
                                <CommandList>
                                <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No asset found.</CommandEmpty>
                                <CommandGroup>
                                    {assets.map(asset => (
                                      <CommandItem value={`${asset.asset_name} ${asset.item_code}`} key={asset.id} onSelect={() => { form.setValue('asset_id', asset.id); setIsAssetSelectorOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
                                        <Check className={cn('mr-2 h-3.5 w-3.5 text-primary', asset.id === field.value ? 'opacity-100' : 'opacity-0')}/>
                                        <div className="flex flex-col">
                                          <span className="font-bold text-slate-900">{asset.asset_name || 'Generic Asset'}</span>
                                          <span className="text-[10px] text-slate-400 font-mono">TAG: {asset.item_code}</span>
                                        </div>
                                      </CommandItem>
                                    ))}
                                </CommandGroup>
                                </CommandList>
                            </Command>
                        </PopoverContent>
                    </Popover>
                    <FormMessage />
                </FormItem>
            )} />

             <FormField
                control={form.control}
                name="supplier_id"
                render={({ field }) => (
                <FormItem className="flex flex-col">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                      <Building className="h-3.5 w-3.5" /> Service Provider
                    </FormLabel>
                    <Popover open={isSupplierSelectorOpen} onOpenChange={setIsSupplierSelectorOpen}>
                        <PopoverTrigger asChild>
                            <FormControl>
                            <Button variant="outline" role="combobox" className={cn('w-full justify-between h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs', !field.value && 'text-muted-foreground')}>
                                <span className="truncate">{field.value ? suppliers.find(s => s.id === field.value)?.supplier_company_name : 'Select external partner...'}</span>
                                <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                            </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                            <Command>
                            <CommandInput placeholder="Search suppliers..." className="h-10" />
                            <CommandList>
                              <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No supplier found.</CommandEmpty>
                              <CommandGroup>
                                {suppliers.map(s => (
                                  <CommandItem value={s.supplier_company_name!} key={s.id} onSelect={() => { form.setValue('supplier_id', s.id); setIsSupplierSelectorOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
                                    <Check className={cn('mr-2 h-3.5 w-3.5 text-primary', s.id === field.value ? 'opacity-100' : 'opacity-0')}/>
                                    {s.supplier_company_name}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                            </Command>
                        </PopoverContent>
                    </Popover>
                    <FormMessage />
                </FormItem>
            )} />
          </CardContent>
        </Card>

        {/* Section 2: Event Details */}
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-primary"/>
              Maintenance Profile & Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FormField control={form.control} name="maintenance_type" render={({ field }) => (
              <FormItem className="md:col-span-1">
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Wrench className="h-3.5 w-3.5" />Event Category *</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent className="rounded-xl border-none shadow-2xl">
                    <SelectItem value="Maintenance" className="text-xs py-2.5">Routine Maintenance</SelectItem>
                    <SelectItem value="Repair" className="text-xs py-2.5">Unscheduled Repair</SelectItem>
                    <SelectItem value="Software" className="text-xs py-2.5">Software Update</SelectItem>
                    <SelectItem value="Upgrade" className="text-xs py-2.5">Hardware Upgrade</SelectItem>
                    <SelectItem value="PAT Test" className="text-xs py-2.5">Safety (PAT) Test</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="title" render={({ field }) => (
              <FormItem className="md:col-span-2">
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Info className="h-3.5 w-3.5" />Entry Title *</FormLabel>
                <FormControl><Input placeholder="e.g. Annual LCD Screen Calibration" {...field} value={field.value ?? ''} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="start_date" render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />Initiation Date *</FormLabel>
                <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button variant={'outline'} className={cn('w-full h-10 pl-4 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl text-xs shadow-sm', !field.value && 'text-muted-foreground')}>
                        {field.value ? format(field.value, 'MMM do, yyyy') : <span>Pick date</span>}
                        <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false}>
                    <Calendar mode="single" selected={field.value} onSelect={(d) => { field.onChange(d); setStartDateOpen(false); }} initialFocus />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )} />

            <FormField control={form.control} name="completion_date" render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><CalendarCheck className="h-3.5 w-3.5" />Completion Date</FormLabel>
                <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button variant={'outline'} className={cn('w-full h-10 pl-4 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl text-xs shadow-sm', !field.value && 'text-muted-foreground')}>
                        {field.value ? format(field.value, 'MMM do, yyyy') : <span>In Progress</span>}
                        <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false}>
                    <Calendar mode="single" selected={field.value} onSelect={(d) => { field.onChange(d); setEndDateOpen(false); }} />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )} />
          </CardContent>
        </Card>

        {/* Section 3: Finance & Evidence */}
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Banknote className="h-3.5 w-3.5 text-primary"/>
              Procurement & Media
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Cost Recognition</FormLabel>
                  <div className="flex items-start">
                      <FormField
                      control={form.control}
                      name="currency"
                      render={({ field }) => (
                          <FormItem className="w-[100px] shrink-0">
                          <Select onValueChange={field.onChange} value={field.value || 'USD'}>
                              <FormControl>
                              <SelectTrigger className="rounded-r-none border-r-0 h-10 bg-slate-50/50 border-slate-200 rounded-l-xl font-bold px-3 text-xs">
                                  <SelectValue />
                              </SelectTrigger>
                              </FormControl>
                              <SelectContent className="rounded-xl border-none shadow-2xl">
                                <SelectItem value="USD" className="text-xs py-2.5">USD</SelectItem>
                                <SelectItem value="LAK" className="text-xs py-2.5">LAK</SelectItem>
                                <SelectItem value="THB" className="text-xs py-2.5">THB</SelectItem>
                              </SelectContent>
                          </Select>
                          </FormItem>
                      )}
                      />
                      <FormField
                      control={form.control}
                      name="cost"
                      render={({ field }) => (
                          <FormItem className="flex-1">
                          <FormControl>
                              <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              className="rounded-l-none h-10 bg-slate-50/50 border-slate-200 rounded-r-xl font-bold px-4 text-xs"
                              {...field}
                              value={field.value ?? ''}
                              />
                          </FormControl>
                          <FormMessage />
                          </FormItem>
                      )}
                      />
                  </div>
              </div>
              
              <FormItem>
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><ImageIcon className="h-3.5 w-3.5" />Service Evidence (Invoice/Photo)</FormLabel>
                <FormControl>
                  <div className="flex items-center gap-3">
                    <Input
                      type="file"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={(e) => setAttachmentFile(e.target.files ? e.target.files[0] : null)}
                      disabled={isSubmitting}
                    />
                    <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isSubmitting} className="w-full justify-start font-bold h-10 bg-slate-50/50 border-slate-200 rounded-xl px-4 border-dashed hover:border-solid hover:bg-slate-100 transition-all text-xs">
                      <ImageIcon className="mr-2 h-3.5 w-3.5 text-primary" />
                      <span className="truncate">{attachmentFile ? attachmentFile.name : 'Upload file...'}</span>
                    </Button>
                  </div>
                </FormControl>
              </FormItem>
            </div>

            <FormField control={form.control} name="notes" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5" />Technical Remarks</FormLabel>
                <FormControl>
                  <Textarea 
                    placeholder="Document specific service steps, parts replaced, or diagnostic observations..." 
                    className="min-h-[120px] rounded-2xl bg-slate-50/50 border-slate-200 font-medium focus:bg-white transition-all py-3 text-xs resize-none shadow-inner" 
                    {...field} 
                    value={field.value ?? ''} 
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
          </CardContent>
        </Card>

        <div className="flex justify-end pt-4 pb-10">
          <Button type="submit" size="lg" disabled={form.formState.isSubmitting || isUploading} className="min-w-[200px] h-14 rounded-2xl shadow-xl font-bold text-sm bg-slate-900 hover:bg-slate-800 transition-all active:scale-95 uppercase tracking-[0.2em]">
             {isUploading || form.formState.isSubmitting ? <Loader2 className="mr-3 h-5 w-5 animate-spin" /> : <Save className="mr-3 h-5 w-5" />}
            {isUploading ? 'Uploading Media...' : form.formState.isSubmitting ? 'Archiving Event...' : 'Authorize Event'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
