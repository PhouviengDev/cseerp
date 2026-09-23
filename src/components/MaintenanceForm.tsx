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
  CalendarCheck,
  X,
  Upload
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState, useRef } from 'react';
import type { AssetMaintenance, SparePart, Supplier } from '@/types';
import { Textarea } from './ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { useLanguage } from '@/contexts/LanguageContext';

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
  onClose?: () => void;
}

export function MaintenanceForm({ maintenance, onFormSubmitted, defaultAssetId, onClose }: MaintenanceFormProps) {
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isAssetSelectorOpen, setIsAssetSelectorOpen] = useState(false);
  const [isSupplierSelectorOpen, setIsSupplierSelectorOpen] = useState(false);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<MaintenanceFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      asset_id: maintenance?.asset_id || defaultAssetId || '',
      maintenance_type: maintenance?.maintenance_type || 'Maintenance',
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
          supabase.from('asset_parts').select('id, item_name, item_code, image_url').neq('status', 'Disposed'),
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
        completion_date: values.completion_date ? values.completion_date.toISOString() : null,
        user_id: user.id,
        supplier_id: values.supplier_id || null,
        attachment_url: attachmentUrl,
      };

      if (maintenance) {
        const { error } = await (supabase.from('asset_maintenances') as any).update(dataToSave).eq('id', maintenance.id);
        if (error) throw error;
        toast({ 
          title: language === 'lo' ? 'ສຳເລັດແລ້ວ!' : 'Success!', 
          description: language === 'lo' ? 'ອັບເດດບັນທຶກການສ້ອມແປງສຳເລັດແລ້ວ.' : 'Maintenance record has been updated.' 
        });
      } else {
        const { error } = await (supabase.from('asset_maintenances') as any).insert(dataToSave);
        if (error) throw error;
        toast({ 
          title: language === 'lo' ? 'ສຳເລັດແລ້ວ!' : 'Success!', 
          description: language === 'lo' ? 'ສ້າງບັນທຶກການສ້ອມແປງໃໝ່ສຳເລັດແລ້ວ.' : 'New maintenance record has been created.' 
        });
      }
      onFormSubmitted();
      if (onClose) onClose();
    } catch (error) {
      toast({ title: 'Error saving record', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  }

  const selectedAsset = assets.find(a => a.id === form.watch('asset_id'));
  const selectedSupplier = suppliers.find(s => s.id === form.watch('supplier_id'));

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col min-h-0">
        
        {/* Top Sticky Header Bar */}
        <div className="flex items-center justify-between px-6 sm:px-7 py-4 sm:py-5 bg-white border-b border-slate-100 shrink-0 sticky top-0 z-30 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div className="flex items-center gap-3.5">
            <div className="size-11 rounded-2xl bg-blue-50/90 border border-blue-100 flex items-center justify-center text-blue-600 shadow-sm shrink-0">
              <Wrench className="size-6 stroke-[1.8]" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                {maintenance 
                  ? (language === 'lo' ? 'ແກ້ໄຂບັນທຶກສ້ອມແປງ' : t('Edit Maintenance Record'))
                  : (language === 'lo' ? 'ບັນທຶກການສ້ອມແປງໃໝ່' : t('New Maintenance Record'))}
              </h2>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                {language === 'lo' 
                  ? 'ບັນທຶກປະຫວັດການສ້ອມແປງ ຫຼື ບຳລຸງຮັກສາສຳລັບຊັບສິນນີ້' 
                  : t('Log a repair, service, or inspection event for this asset')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70 text-xs font-semibold">
              <span className="size-2 rounded-full bg-blue-500 animate-pulse" />
              <span>{language === 'lo' ? 'ການບໍລິການເຕັກນິກ' : 'Technical Service'}</span>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="size-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                title={language === 'lo' ? 'ປິດ' : 'Close'}
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 md:p-8 space-y-6 bg-[#F8FAFC] overflow-y-auto flex-1">
          
          {/* Section 1: Resource Linkage */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="size-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <Package className="size-4.5 stroke-[1.8]"/>
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 tracking-tight">
                  {language === 'lo' ? 'ການເຊື່ອມໂຍງຊັບສິນ & ຜູ້ໃຫ້ບໍລິການ' : t('Resource Linkage')}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">
                  {language === 'lo' ? 'ເລືອກຊັບສິນທີ່ຕ້ອງການສ້ອມແປງ ແລະ ຄູ່ຮ່ວມງານຜູ້ໃຫ້ບໍລິການ' : t('Link target hardware asset and external service partner')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Hardware Asset */}
              <FormField
                control={form.control}
                name="asset_id"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                      <Search className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ຊັບສິນຮາດແວ' : t('Hardware Asset')} <span className="text-red-500 font-bold">*</span>
                    </FormLabel>
                    <Popover open={isAssetSelectorOpen} onOpenChange={setIsAssetSelectorOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button 
                            variant="outline" 
                            role="combobox" 
                            className={cn(
                              'w-full justify-between h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all', 
                              !field.value && 'text-slate-400 font-normal'
                            )}
                          >
                            <span className="truncate">
                              {selectedAsset 
                                ? `${selectedAsset.item_name} (${selectedAsset.item_code || '—'})` 
                                : field.value 
                                  ? (language === 'lo' ? 'ກຳລັງໂຫລດຂໍ້ມູນຊັບສິນ...' : 'Loading asset...')
                                  : (language === 'lo' ? 'ເລືອກຊັບສິນຮາດແວ...' : 'Search for hardware...')}
                            </span>
                            <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາຊື່ ຫຼື ລະຫັດ...' : 'Type tag or name...'} className="h-10 text-xs" />
                          <CommandList>
                            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">
                              {language === 'lo' ? 'ບໍ່ພົບຊັບສິນ' : 'No asset found.'}
                            </CommandEmpty>
                            <CommandGroup>
                              {assets.map(asset => (
                                <CommandItem 
                                  value={`${asset.item_name} ${asset.item_code} ${asset.id}`} 
                                  key={asset.id} 
                                  onSelect={() => { form.setValue('asset_id', asset.id, { shouldValidate: true }); setIsAssetSelectorOpen(false); }} 
                                  className="py-2.5 px-4 text-xs font-medium cursor-pointer"
                                >
                                  <Check className={cn('mr-2 size-3.5 text-blue-600', asset.id === field.value ? 'opacity-100' : 'opacity-0')}/>
                                  <div className="flex flex-col">
                                    <span className="font-bold text-slate-900">{asset.item_name || 'Generic Asset'}</span>
                                    <span className="text-[10px] text-slate-400 font-mono">TAG: {asset.item_code || '—'}</span>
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
                )} 
              />

              {/* Service Provider */}
              <FormField
                control={form.control}
                name="supplier_id"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                      <Building className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ຜູ້ໃຫ້ບໍລິການ / ຮ້ານສ້ອມແປງ' : t('Service Provider')}
                    </FormLabel>
                    <Popover open={isSupplierSelectorOpen} onOpenChange={setIsSupplierSelectorOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button 
                            variant="outline" 
                            role="combobox" 
                            className={cn(
                              'w-full justify-between h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all', 
                              !field.value && 'text-slate-400 font-normal'
                            )}
                          >
                            <span className="truncate">
                              {selectedSupplier 
                                ? selectedSupplier.supplier_company_name 
                                : (language === 'lo' ? 'ເລືອກຄູ່ຮ່ວມງານພາຍນອກ (ຖ້າມີ)...' : 'Select external partner...')}
                            </span>
                            <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາຜູ້ສະໜອງ/ຮ້ານ...' : 'Search suppliers...'} className="h-10 text-xs" />
                          <CommandList>
                            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">
                              {language === 'lo' ? 'ບໍ່ພົບຜູ້ສະໜອງ' : 'No supplier found.'}
                            </CommandEmpty>
                            <CommandGroup>
                              {suppliers.map(s => (
                                <CommandItem 
                                  value={s.supplier_company_name || ''} 
                                  key={s.id} 
                                  onSelect={() => { form.setValue('supplier_id', s.id); setIsSupplierSelectorOpen(false); }} 
                                  className="py-2.5 px-4 text-xs font-medium cursor-pointer"
                                >
                                  <Check className={cn('mr-2 size-3.5 text-blue-600', s.id === field.value ? 'opacity-100' : 'opacity-0')}/>
                                  <span className="font-semibold text-slate-800">{s.supplier_company_name}</span>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )} 
              />
            </div>
          </div>

          {/* Section 2: Maintenance Profile & Schedule */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="size-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <Clock className="size-4.5 stroke-[1.8]"/>
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 tracking-tight">
                  {language === 'lo' ? 'ລາຍລະອຽດການສ້ອມແປງ & ກຳນົດເວລາ' : t('Maintenance Profile & Schedule')}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">
                  {language === 'lo' ? 'ລະບຸປະເພດການສ້ອມແປງ, ຫົວຂໍ້, ວັນທີເລີ່ມ ແລະ ວັນທີສຳເລັດ' : t('Specify category, entry title, initiation date, and completion date')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Event Category */}
              <FormField 
                control={form.control} 
                name="maintenance_type" 
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                      <Wrench className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ປະເພດການສ້ອມແປງ' : t('Event Category')} <span className="text-red-500 font-bold">*</span>
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all">
                          <SelectValue placeholder={language === 'lo' ? 'ເລືອກປະເພດ...' : 'Select type'} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl border border-slate-100 shadow-2xl p-1">
                        <SelectItem value="Maintenance" className="text-xs py-2.5 rounded-lg font-medium">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-blue-500" />
                            <span>{language === 'lo' ? 'ບຳລຸງຮັກສາຕາມກຳນົດ (Routine Maintenance)' : 'Routine Maintenance'}</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="Repair" className="text-xs py-2.5 rounded-lg font-medium">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-rose-500" />
                            <span>{language === 'lo' ? 'ສ້ອມແປງດ່ວນ (Unscheduled Repair)' : 'Unscheduled Repair'}</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="Software" className="text-xs py-2.5 rounded-lg font-medium">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-purple-500" />
                            <span>{language === 'lo' ? 'ອັບເດດຊອບແວ (Software Update)' : 'Software Update'}</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="Upgrade" className="text-xs py-2.5 rounded-lg font-medium">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-amber-500" />
                            <span>{language === 'lo' ? 'ອັບເກຣດຮາດແວ (Hardware Upgrade)' : 'Hardware Upgrade'}</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="PAT Test" className="text-xs py-2.5 rounded-lg font-medium">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-emerald-500" />
                            <span>{language === 'lo' ? 'ກວດສອບຄວາມປອດໄພ (Safety / PAT Test)' : 'Safety (PAT) Test'}</span>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} 
              />

              {/* Entry Title */}
              <FormField 
                control={form.control} 
                name="title" 
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                      <Info className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ຫົວຂໍ້ການສ້ອມແປງ' : t('Entry Title')} <span className="text-red-500 font-bold">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input 
                        placeholder={language === 'lo' ? 'ຕົວຢ່າງ: ປ່ຽນໜ້າຈໍ LCD, ປ່ຽນໝໍ້ໄຟ...' : 'e.g. Annual LCD Screen Calibration'} 
                        {...field} 
                        value={field.value ?? ''} 
                        className="h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} 
              />

              {/* Initiation Date */}
              <FormField 
                control={form.control} 
                name="start_date" 
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                      <CalendarIcon className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ວັນທີເລີ່ມສ້ອມແປງ' : t('Initiation Date')} <span className="text-red-500 font-bold">*</span>
                    </FormLabel>
                    <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button 
                            variant="outline" 
                            className={cn(
                              'w-full justify-between h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all', 
                              !field.value && 'text-slate-400 font-normal'
                            )}
                          >
                            <span>{field.value ? format(field.value, 'MMM do, yyyy') : (language === 'lo' ? 'ເລືອກວັນທີ' : 'Pick date')}</span>
                            <CalendarIcon className="size-4 text-slate-400 opacity-70" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false}>
                        <Calendar 
                          mode="single" 
                          selected={field.value} 
                          onSelect={(d) => { field.onChange(d); setStartDateOpen(false); }} 
                          initialFocus 
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )} 
              />

              {/* Completion Date */}
              <FormField 
                control={form.control} 
                name="completion_date" 
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <div className="flex items-center justify-between mb-1.5">
                      <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                        <CalendarCheck className="size-3.5 text-slate-400" />
                        {language === 'lo' ? 'ວັນທີສຳເລັດ' : t('Completion Date')}
                      </FormLabel>
                      {field.value && (
                        <button
                          type="button"
                          onClick={() => field.onChange(undefined)}
                          className="text-[10px] text-blue-600 hover:underline font-semibold"
                        >
                          {language === 'lo' ? 'ກຳລັງດຳເນີນການ' : 'Mark In Progress'}
                        </button>
                      )}
                    </div>
                    <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button 
                            variant="outline" 
                            className={cn(
                              'w-full justify-between h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all', 
                              !field.value && 'text-slate-400 font-normal'
                            )}
                          >
                            <span>
                              {field.value 
                                ? format(field.value, 'MMM do, yyyy') 
                                : <span className="inline-flex items-center gap-1.5 text-amber-600 font-semibold"><span className="size-1.5 rounded-full bg-amber-500" />{language === 'lo' ? 'ກຳລັງດຳເນີນການ (In Progress)' : 'In Progress'}</span>}
                            </span>
                            <CalendarIcon className="size-4 text-slate-400 opacity-70" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false}>
                        <Calendar 
                          mode="single" 
                          selected={field.value} 
                          onSelect={(d) => { field.onChange(d); setEndDateOpen(false); }} 
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )} 
              />
            </div>
          </div>

          {/* Section 3: Procurement & Media */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="size-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <Banknote className="size-4.5 stroke-[1.8]"/>
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 tracking-tight">
                  {language === 'lo' ? 'ຄ່າໃຊ້ຈ່າຍ & ຫຼັກຖານການສ້ອມແປງ' : t('Procurement & Media')}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">
                  {language === 'lo' ? 'ບັນທຶກມູນຄ່າການສ້ອມແປງ, ແນບເອກະສານ/ໃບເກັບເງິນ ແລະ ບັນທຶກເຕັກນິກ' : t('Log recognized service costs, attach evidence or invoice, and technical remarks')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Cost Recognition */}
              <div className="space-y-1.5">
                <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                  <Banknote className="size-3.5 text-slate-400" />
                  {language === 'lo' ? 'ຄ່າໃຊ້ຈ່າຍຕົວຈິງ' : t('Cost Recognition')}
                </FormLabel>
                <div className="flex items-center">
                  <FormField
                    control={form.control}
                    name="currency"
                    render={({ field }) => (
                      <FormItem className="w-[100px] shrink-0">
                        <Select onValueChange={field.onChange} value={field.value || 'USD'}>
                          <FormControl>
                            <SelectTrigger className="rounded-r-none border-r-0 h-11 bg-white border-slate-200 rounded-l-xl font-bold px-3 text-xs shadow-none">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="rounded-xl border border-slate-100 shadow-2xl p-1">
                            <SelectItem value="USD" className="text-xs py-2 rounded-lg font-bold">USD ($)</SelectItem>
                            <SelectItem value="LAK" className="text-xs py-2 rounded-lg font-bold">LAK (₭)</SelectItem>
                            <SelectItem value="THB" className="text-xs py-2 rounded-lg font-bold">THB (฿)</SelectItem>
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
                            className="rounded-l-none h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-r-xl font-semibold px-4 text-xs shadow-none transition-all"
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
              
              {/* Service Evidence Upload */}
              <FormItem>
                <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                  <ImageIcon className="size-3.5 text-slate-400" />
                  {language === 'lo' ? 'ຫຼັກຖານການສ້ອມແປງ (ໃບຮັບເງິນ / ຮູບ)' : t('Service Evidence (Invoice/Photo)')}
                </FormLabel>
                <input
                  type="file"
                  className="hidden"
                  ref={fileInputRef}
                  accept="image/*,.pdf"
                  onChange={(e) => setAttachmentFile(e.target.files ? e.target.files[0] : null)}
                  disabled={isSubmitting}
                />
                {attachmentFile ? (
                  <div className="flex items-center justify-between p-3 rounded-xl border border-blue-200 bg-blue-50/30 h-11">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-7 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                        <ImageIcon className="size-3.5" />
                      </div>
                      <span className="text-xs font-bold text-slate-800 truncate">{attachmentFile.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachmentFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                      title={language === 'lo' ? 'ລຶບໄຟລ໌' : 'Remove file'}
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="h-11 rounded-xl border-2 border-dashed border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/30 transition-all flex items-center justify-center gap-2 px-4 cursor-pointer group"
                  >
                    <Upload className="size-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
                    <span className="text-xs font-semibold text-slate-600 group-hover:text-blue-600">
                      {language === 'lo' ? 'ເລືອກໄຟລ໌ ຫຼື ຮູບພາບ...' : 'Upload invoice / photo...'}
                    </span>
                  </div>
                )}
              </FormItem>
            </div>

            {/* Technical Remarks */}
            <FormField 
              control={form.control} 
              name="notes" 
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                    <MessageSquare className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ບັນທຶກເຕັກນິກ & ລາຍລະອຽດອາໄຫຼ່ທີ່ປ່ຽນ' : t('Technical Remarks')}
                  </FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder={language === 'lo' ? 'ບັນທຶກຂັ້ນຕອນການສ້ອມແປງ, ລາຍການອາໄຫຼ່ທີ່ປ່ຽນໃໝ່, ຜົນການກວດສອບ ຫຼື ຂໍ້ຄວນລະວັງ...' : 'Document specific service steps, parts replaced, or diagnostic observations...'} 
                      className="min-h-[100px] rounded-xl bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-medium p-3 text-xs resize-none shadow-none transition-all" 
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

        {/* Sticky Bottom Action Footer */}
        <div className="flex items-center justify-between px-6 sm:px-7 py-4 bg-white border-t border-slate-100 shrink-0 sticky bottom-0 z-30 shadow-[0_-1px_3px_rgba(0,0,0,0.02)]">
          {onClose ? (
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-11 px-5 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs shadow-none"
            >
              {language === 'lo' ? 'ຍົກເລີກ' : t('Cancel')}
            </Button>
          ) : <div />}
          <Button 
            type="submit" 
            disabled={isSubmitting} 
            className="h-11 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/25 active:scale-95 transition-all inline-flex items-center"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 mr-2 animate-spin text-white" />
                {language === 'lo' ? 'ກຳລັງບັນທຶກ...' : 'Saving...'}
              </>
            ) : (
              <>
                <Save className="size-4 mr-2" />
                {maintenance 
                  ? (language === 'lo' ? 'ບັນທຶກການແກ້ໄຂ' : 'Update Record') 
                  : (language === 'lo' ? 'ຢືນຢັນການບັນທຶກ' : 'Authorize Event')}
              </>
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
