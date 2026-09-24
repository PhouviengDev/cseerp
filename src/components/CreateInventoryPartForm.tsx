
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
  Boxes, 
  Banknote, 
  Hash, 
  Tag, 
  CheckCircle2, 
  Info, 
  Layers, 
  RefreshCw,
  ClipboardList,
  Image as ImageIcon,
  Package,
  Maximize,
  Trash2,
  Briefcase,
  Check,
  ChevronsUpDown,
  ChevronDown,
  MapPin,
  ShieldCheck,
  User,
  MessageSquare,
  X,
  FileText
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { useEffect, useState, useRef, useCallback } from 'react';
import type { Category, Group, Project, Uom, Location, Department } from '@/types';
import { cn } from '@/lib/utils';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Textarea } from '@/components/ui/textarea';
import { useLanguage } from '@/contexts/LanguageContext';

const formatWithCommas = (value: string | number | undefined | null) => {
  if (value === undefined || value === null || value === '') return '';
  const stringValue = value.toString().replace(/,/g, '');
  const parts = stringValue.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
};

const formSchema = z.object({
  item_name: z.string().min(2, 'Item Name is required.'),
  item_code: z.string().min(1, 'Item Code is required.'),
  brand: z.string().optional().or(z.literal('')),
  size: z.string().optional().or(z.literal('')),
  image_url: z.string().url().optional().or(z.literal('')),
  group_id: z.string().min(1, 'Group classification is required.'),
  category_id: z.string().optional(),
  project_id: z.string().optional(),
  location_id: z.string().min(1, 'Location is required.'),
  department_id: z.string().optional(),
  uom_id: z.string().min(1, 'Unit of Measure is required.'),
  opening_balance_quantity: z.coerce.number().min(0),
  opening_balance_value: z.coerce.number().min(0),
  original_currency: z.string().default('USD'),
  exchange_rate: z.coerce.number().min(0).default(1),
  equivalent_in_usd: z.coerce.number().optional(),
  unit_price_usd: z.coerce.number().optional(),
  recorded_by: z.string().optional(),
  record_date: z.date().optional(),
  minimum_quantity: z.coerce.number().optional().default(0),
});

type CreateInventoryPartFormValues = z.infer<typeof formSchema>;

interface CreateInventoryPartFormProps {
  onPartCreated: () => void;
  onClose?: () => void;
}

export function CreateInventoryPartForm({ onPartCreated, onClose }: CreateInventoryPartFormProps) {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const [categories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [uoms, setUoms] = useState<Uom[]>([]);
  
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [recordDateOpen, setRecordDateOpen] = useState(false);
  const [categoryPopoverOpen, setCategoryPopoverOpen] = useState(false);
  const [groupPopoverOpen, setGroupPopoverOpen] = useState(false);
  const [projectPopoverOpen, setProjectPopoverOpen] = useState(false);
  const [locationPopoverOpen, setLocationPopoverOpen] = useState(false);

  const form = useForm<CreateInventoryPartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      item_name: '',
      item_code: '',
      brand: '',
      size: '',
      image_url: '',
      group_id: '',
      category_id: '',
      project_id: '',
      location_id: '',
      department_id: '',
      uom_id: '',
      opening_balance_quantity: 0,
      opening_balance_value: 0,
      original_currency: 'USD',
      exchange_rate: 1,
      equivalent_in_usd: 0,
      unit_price_usd: 0,
      recorded_by: '',
      record_date: new Date(),
      minimum_quantity: 0,
    },
  });

  const watchedCategoryId = form.watch('category_id');
  const watchedGroupId = form.watch('group_id');
  const watchedOpeningQty = form.watch('opening_balance_quantity');
  const watchedOpeningValue = form.watch('opening_balance_value');
  const watchedExchangeRate = form.watch('exchange_rate');
  const watchedCurrency = form.watch('original_currency');

  useEffect(() => {
    async function fetchUserData() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.email) {
        form.setValue('recorded_by', session.user.email);
      }
    }
    fetchUserData();
  }, [form]);

  useEffect(() => {
    async function fetchData() {
      try {
        const [catRes, grpRes, projRes, locRes, uomRes, deptRes] = await Promise.all([
          supabase.from('categories').select('*').eq('module', 'inventory_parts').order('name'),
          supabase.from('groups').select('*').order('name'),
          supabase.from('projects').select('*').order('name'),
          supabase.from('locations').select('*').order('name'),
          supabase.from('uom').select('*').order('name'),
          supabase.from('departments').select('*').order('name')
        ]);
        setAllCategories(catRes.data || []);
        setAllGroups(grpRes.data || []);
        setProjects(projRes.data || []);
        setLocations(locRes.data || []);
        setUoms(uomRes.data || []);
        setDepartments(deptRes.data || []);
      } catch (err) {
        console.error(err);
      }
    }
    fetchData();
  }, []);

  const handleCategoryChange = (val: string) => {
    form.setValue('category_id', val);
    setFilteredGroups(allGroups.filter(g => g.category_id === val));
    form.setValue('group_id', '');
  }

  const handleAutoGenerateItemCode = useCallback(async () => {
    const gId = form.getValues('group_id');
    if (!gId) return;

    setIsGeneratingCode(true);
    try {
      const group = allGroups.find(g => g.id === gId);
      if (!group) return;

      const prefix = group.code.toUpperCase();
      
      const { data, error } = await supabase
        .from('inventory_parts')
        .select('item_code')
        .like('item_code', `${prefix}-%`)
        .order('item_code', { ascending: false })
        .limit(1);

      if (error) throw error;

      let nextNumber = 1;
      if (data && data.length > 0) {
        const lastCode = data[0].item_code;
        if (lastCode) {
          const lastParts = lastCode.split('-');
          const lastNumStr = lastParts[lastParts.length - 1];
          const lastNum = parseInt(lastNumStr, 10);
          if (!isNaN(lastNum)) {
            nextNumber = lastNum + 1;
          }
        }
      }

      const newItemCode = `${prefix}-${nextNumber}`;
      form.setValue('item_code', newItemCode, { shouldValidate: true });
    } catch (err) {
      console.error('Error generating item code:', err);
    } finally {
      setIsGeneratingCode(false);
    }
  }, [allGroups, form]);

  useEffect(() => {
    if (watchedGroupId) {
      handleAutoGenerateItemCode();
    }
  }, [watchedGroupId, handleAutoGenerateItemCode]);

  useEffect(() => {
    const qty = Number(watchedOpeningQty) || 0;
    const val = Number(watchedOpeningValue) || 0;
    const rate = Number(watchedExchangeRate) || 1;

    let usdTotal = val;
    if (watchedCurrency !== 'USD' && rate > 0) {
      usdTotal = val / rate;
    }

    form.setValue('equivalent_in_usd', usdTotal);
    
    if (qty > 0) {
      form.setValue('unit_price_usd', usdTotal / qty);
    } else {
      form.setValue('unit_price_usd', 0);
    }
  }, [watchedOpeningQty, watchedOpeningValue, watchedExchangeRate, watchedCurrency, form]);

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated.");

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `inventory/${fileName}`;

      const { error: uploadError } = await supabase.storage.from('images').upload(filePath, file);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
      form.setValue('image_url', publicUrl, { shouldValidate: true });
      toast({ title: 'Image uploaded successfully!', description: 'The public URL has been set.' });
    } catch (error) {
      toast({ title: 'Upload Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  async function onSubmit(values: CreateInventoryPartFormValues) {
    setIsSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated.');

      const submissionData: any = {
        ...values,
        user_id: user.id,
        record_date: values.record_date ? format(values.record_date, 'yyyy-MM-dd') : null,
        remaining_quantity: values.opening_balance_quantity,
        total_quantity: values.opening_balance_quantity,
        received_quantity: 0,
        issued_quantity: 0
      };

      // Clean up empty strings for UUID fields to prevent database errors
      const uuidFields = ['group_id', 'category_id', 'project_id', 'location_id', 'department_id', 'uom_id'];
      uuidFields.forEach(field => {
        if (submissionData[field] === '') {
          submissionData[field] = null;
        }
      });

      const { error } = await supabase.from('inventory_parts').insert([submissionData]);
      if (error) throw error;

      toast({ title: 'Success!', description: 'Inventory part added successfully.' });
      onPartCreated();
    } catch (error) {
      toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col min-h-0">
        {/* Top Header Bar matching All Assets styling */}
        <div className="flex items-center justify-between px-6 py-4 bg-white/80 backdrop-blur-md border-b border-white/80 shrink-0 sticky top-0 z-30 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)]">
          <div className="flex items-center gap-3.5">
            <div className="size-10 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-inner shrink-0">
              <Boxes className="size-5 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight leading-tight">
                {language === 'lo' ? 'ເພີ່ມລາຍການເຄື່ອງໃນສາງໃໝ່' : t('New Inventory Entry')}
              </h2>
              <p className="text-[11px] text-slate-400 font-medium">
                {language === 'lo' ? 'ເພີ່ມອຸປະກອນ ຫຼື ອາໄຫຼ່ເຂົ້າໃນທະບຽນສາງຫຼັກ' : t('Add consumables or parts to the primary register.')}
              </p>
            </div>
          </div>

          {/* Right badge & Close button */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/80 border border-white/80 shadow-2xs backdrop-blur-xs">
              <div className="text-right">
                <div className="text-[10px] font-bold text-slate-700 leading-tight">
                  {language === 'lo' ? 'ຄຸ້ມຄອງສາງ' : 'Inventory Stock'}
                </div>
                <div className="text-[10px] font-black text-primary leading-tight">
                  {language === 'lo' ? 'ລະບົບຄວບຄຸມ' : 'Control System'}
                </div>
              </div>
              <div className="size-7.5 rounded-lg bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                <Package className="size-3.5" />
              </div>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="size-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-white/80 border border-transparent hover:border-slate-200/60 transition-colors shadow-2xs"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Form Content */}
        <div className="p-3 sm:p-5 space-y-3.5 bg-[#F5F2ED] overflow-y-auto flex-1">
          {/* SECTION 1: REFERENCE PHOTO & MEDIA */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-3.5 sm:p-4 hover:shadow-md transition-all duration-300">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3.5">
              {/* Left: Thumbnail Preview + Info */}
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <FormField control={form.control} name="image_url" render={({ field }) => (
                  <FormItem className="space-y-0 shrink-0">
                    <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" />
                    {field.value ? (
                      <div className="relative size-16 rounded-2xl border-2 border-primary/30 bg-primary/5 overflow-hidden group shadow-2xs">
                        <img src={field.value} alt="Preview" className="h-full w-full object-cover" />
                        <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                          <button type="button" onClick={handleUploadClick} className="p-1 rounded-lg bg-white/90 text-slate-700 hover:bg-white text-xs shadow-xs">
                            <Upload className="size-3" />
                          </button>
                          <button type="button" onClick={() => field.onChange('')} className="p-1 rounded-lg bg-white/90 text-rose-600 hover:bg-white text-xs shadow-xs">
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={handleUploadClick}
                        className="size-16 rounded-2xl border-2 border-dashed border-primary/30 hover:border-primary bg-primary/5 hover:bg-primary/10 transition-all flex flex-col items-center justify-center text-center cursor-pointer group shadow-2xs"
                      >
                        <ImageIcon className="size-5 text-primary group-hover:scale-110 transition-transform stroke-[1.8]" />
                        <span className="text-[9px] font-bold text-primary mt-1">{language === 'lo' ? 'ເລືອກຮູບ' : 'Upload'}</span>
                      </div>
                    )}
                  </FormItem>
                )} />

                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold text-slate-800 tracking-tight">
                      {language === 'lo' ? 'ຮູບພາບອາໄຫຼ່ / ສິນຄ້າ' : t('Reference Photo')}
                    </h3>
                    <span className="text-[9.5px] text-slate-500 font-medium bg-slate-100/80 px-2 py-0.5 rounded-full border border-slate-200/50">
                      JPG, PNG, WEBP &lt; 5MB
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {language === 'lo' ? 'ອັບໂຫລດຮູບພາບສິນຄ້າເພື່ອໃຫ້ສາມາດຈຳແນກໄດ້ງ່າຍ' : t('Attach a photo of the inventory item for clear visual recognition.')}
                  </p>
                </div>
              </div>

              {/* Right: Upload Actions */}
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                <FormField control={form.control} name="image_url" render={({ field }) => (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleUploadClick}
                      disabled={isUploading}
                      className="h-8 px-3.5 rounded-xl border border-slate-200/70 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-2xs inline-flex items-center gap-1.5 active:scale-95 transition-all"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="size-3.5 mr-1.5 animate-spin text-primary" />
                          {language === 'lo' ? 'ກຳລັງອັບ...' : 'Uploading...'}
                        </>
                      ) : (
                        <>
                          <Upload className="size-3.5 mr-1 text-primary" />
                          {field.value 
                            ? (language === 'lo' ? 'ປ່ຽນຮູບໃໝ່' : t('Replace')) 
                            : (language === 'lo' ? 'ອັບໂຫຼດຮູບພາບ' : t('Upload Image'))}
                        </>
                      )}
                    </Button>
                    {field.value && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => field.onChange('')}
                        className="h-8 px-2.5 rounded-xl text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold text-xs inline-flex items-center gap-1"
                      >
                        <Trash2 className="size-3.5 mr-1" />
                        {language === 'lo' ? 'ລຶບຮູບ' : t('Remove')}
                      </Button>
                    )}
                  </>
                )} />
              </div>
            </div>
          </div>

          {/* SECTION 2: INVENTORY IDENTITY & CLASSIFICATION */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3.5 hover:shadow-md transition-all duration-300">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100/80">
              <div className="size-8.5 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                <FileText className="size-4 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                  {language === 'lo' ? 'ຂໍ້ມູນລະຫັດ & ການຈັດໝວດໝູ່' : t('Inventory Identity & Categorization')}
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  {language === 'lo' ? 'ລະບຸຊື່, ລະຫັດ SKU, ໝວດ ແລະ ໂຄງການ' : t('Specify SKU code, item name, grouping and project')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
              {/* Budget / Project */}
              <FormField control={form.control} name="project_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Briefcase className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ໂຄງການ / ງົບປະມານ' : t('Budget/Project')}
                  </FormLabel>
                  <Popover open={projectPopoverOpen} onOpenChange={setProjectPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")}>
                          <span className="truncate">{field.value ? projects.find(p => p.id === field.value)?.name : (language === 'lo' ? 'ທົ່ວໄປ / ພາຍໃນ' : t('General / Internal'))}</span>
                          <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາໂຄງການ...' : t('Search project...')} className="h-9" />
                        <CommandList>
                          <CommandEmpty>{language === 'lo' ? 'ບໍ່ພົບໂຄງການ' : t('No project found.')}</CommandEmpty>
                          <CommandGroup>
                            {projects.map(p => (
                              <CommandItem key={p.id} value={p.name} onSelect={() => { field.onChange(p.id); setProjectPopoverOpen(false); }} className="py-2 px-3 text-xs font-medium">
                                <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", p.id === field.value ? "opacity-100" : "opacity-0")} />
                                {p.name}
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

              {/* Classification / Category */}
              <FormField control={form.control} name="category_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Tag className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ໝວດໝູ່ຫຼັກ' : t('Classification')}
                  </FormLabel>
                  <Popover open={categoryPopoverOpen} onOpenChange={setCategoryPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")}>
                          <span className="truncate">{field.value ? categories.find(c => c.id === field.value)?.name : (language === 'lo' ? 'ເລືອກໝວດໝູ່' : t('Select category'))}</span>
                          <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາໝວດໝູ່...' : t('Search category...')} className="h-9" />
                        <CommandList>
                          <CommandEmpty>{language === 'lo' ? 'ບໍ່ພົບໝວດໝູ່' : t('No category found.')}</CommandEmpty>
                          <CommandGroup>
                            {categories.map(c => (
                              <CommandItem key={c.id} value={c.name} onSelect={() => { handleCategoryChange(c.id); setCategoryPopoverOpen(false); }} className="py-2 px-3 text-xs font-medium">
                                <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", c.id === field.value ? "opacity-100" : "opacity-0")} />
                                {c.code ? `${c.code} — ` : ''}{c.name}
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

              {/* Group */}
              <FormField control={form.control} name="group_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Package className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ກຸ່ມອາໄຫຼ່' : t('Inventory Group')} <span className="text-red-500 font-bold ml-0.5">*</span>
                  </FormLabel>
                  <Popover open={groupPopoverOpen} onOpenChange={setGroupPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")} disabled={!watchedCategoryId}>
                          <span className="truncate">{field.value ? allGroups.find(g => g.id === field.value)?.name : (watchedCategoryId ? (language === 'lo' ? 'ເລືອກກຸ່ມອາໄຫຼ່' : t('Select group')) : (language === 'lo' ? 'ເລືອກໝວດໝູ່ກ່ອນ' : t('Pick category first')))}</span>
                          <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາກຸ່ມ...' : t('Search group...')} className="h-9" />
                        <CommandList>
                          <CommandEmpty>{language === 'lo' ? 'ບໍ່ພົບກຸ່ມອາໄຫຼ່' : t('No group found.')}</CommandEmpty>
                          <CommandGroup>
                            {filteredGroups.map(g => (
                              <CommandItem key={g.id} value={g.name} onSelect={() => { field.onChange(g.id); setGroupPopoverOpen(false); }} className="py-2 px-3 text-xs font-medium">
                                <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", g.id === field.value ? "opacity-100" : "opacity-0")} />
                                {g.code ? `${g.code} — ` : ''}{g.name}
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

              {/* Part Name */}
              <FormField control={form.control} name="item_name" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Info className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ຊື່ອາໄຫຼ່ / ສິນຄ້າ' : t('Part Name')} <span className="text-red-500 font-bold ml-0.5">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input {...field} placeholder={t('e.g. Ethernet Cable 2m')} className="h-9 bg-white border border-slate-200/60 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-all px-3 text-xs shadow-2xs" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Internal SKU / Code */}
              <FormField control={form.control} name="item_code" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Hash className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ລະຫັດພາຍໃນ / SKU' : t('Internal SKU / Code')} <span className="text-red-500 font-bold ml-0.5">*</span>
                  </FormLabel>
                  <FormControl>
                    <div className="relative group">
                      <Input
                        {...field}
                        value={field.value ?? ''}
                        placeholder={t('AUTO-GENERATED')}
                        className="h-9 pr-9 bg-white border border-slate-200/60 rounded-xl font-mono text-xs font-semibold focus-visible:ring-2 focus-visible:ring-primary/20 transition-all px-3 shadow-2xs"
                      />
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="icon" 
                        className="absolute right-0.5 top-0.5 h-8 w-8 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                        onClick={handleAutoGenerateItemCode}
                        disabled={isGeneratingCode || !watchedGroupId}
                        title={language === 'lo' ? 'ສ້າງລະຫັດອັດຕະໂນມັດ' : 'Auto Generate SKU'}
                      >
                        <RefreshCw className={cn("h-3.5 w-3.5", isGeneratingCode && "animate-spin text-primary")} />
                      </Button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Brand */}
              <FormField control={form.control} name="brand" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Info className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ຍີ່ຫໍ້ / ແບຣນ' : t('Brand')}
                  </FormLabel>
                  <FormControl>
                    <Input {...field} placeholder={t('e.g. Belden')} className="h-9 bg-white border border-slate-200/60 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-all px-3 text-xs shadow-2xs" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Size */}
              <FormField control={form.control} name="size" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Maximize className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ຂະໜາດ / ມິຕິ' : t('Size')}
                  </FormLabel>
                  <FormControl>
                    <Input {...field} placeholder={t('e.g. 2 Meters')} className="h-9 bg-white border border-slate-200/60 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-all px-3 text-xs shadow-2xs" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </div>

          {/* SECTION 3: INVENTORY CONTROLS */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3.5 hover:shadow-md transition-all duration-300">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100/80">
              <div className="size-8.5 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                <Boxes className="size-4 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                  {language === 'lo' ? 'ການຄວບຄຸມສະຕັອກ & ການແຈ້ງເຕືອນ' : t('Inventory Controls')}
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  {language === 'lo' ? 'ກຳນົດຫົວໜ່ວຍນັບ, ຈຳນວນຍອດຍົກມາ ແລະ ຈຸດແຈ້ງເຕືອນ' : t('Stock parameters and reorder threshold')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
              {/* Unit of Measure */}
              <FormField control={form.control} name="uom_id" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Boxes className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ຫົວໜ່ວຍນັບ' : t('Unit of Measure')} <span className="text-red-500 font-bold ml-0.5">*</span>
                  </FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || ''}>
                    <FormControl>
                      <SelectTrigger className="h-9 bg-white border border-slate-200/60 rounded-xl font-medium px-3 text-xs shadow-2xs focus:ring-2 focus:ring-primary/20">
                        <SelectValue placeholder={language === 'lo' ? 'ເລືອກຫົວໜ່ວຍ' : t('Select UoM')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="rounded-xl border border-slate-100 shadow-2xl">
                      {uoms.map(u => <SelectItem key={u.id} value={u.id} className="text-xs py-2">{u.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Initial Stock Level */}
              <FormField control={form.control} name="opening_balance_quantity" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <ClipboardList className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ຍອດຍົກມາເລີ່ມຕົ້ນ' : t('Initial Stock Level')}
                  </FormLabel>
                  <FormControl>
                    <Input type="number" {...field} className="h-9 bg-white border border-slate-200/60 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-all px-3 text-xs shadow-2xs" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Minimum Alert Threshold */}
              <FormField control={form.control} name="minimum_quantity" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <ShieldCheck className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ຈຸດແຈ້ງເຕືອນສັ່ງຊື້' : t('Reorder Threshold (Alert)')}
                  </FormLabel>
                  <FormControl>
                    <Input type="number" {...field} placeholder={t('Alert when below...')} className="h-9 bg-white border border-slate-200/60 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-all px-3 text-xs shadow-2xs" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </div>

          {/* SECTION 4: FINANCIAL RECOGNITION */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3.5 hover:shadow-md transition-all duration-300">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100/80">
              <div className="size-8.5 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                <Banknote className="size-4 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                  {language === 'lo' ? 'ມູນຄ່າ ແລະ ການເງິນ' : t('Financial Recognition')}
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  {language === 'lo' ? 'ມູນຄ່າຍອດຍົກມາ, ອັດຕາແລກປ່ຽນ ແລະ ຕົ້ນທຶນຕໍ່ຫົວໜ່ວຍ' : t('Valuation, currency and unit cost derivation')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {/* Currency + Opening Value */}
              <div className="flex gap-0 items-end">
                <FormField control={form.control} name="original_currency" render={({ field }) => (
                  <FormItem className="w-[82px] shrink-0">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1 mb-1">
                      <Banknote className="h-3 w-3 text-slate-400" />
                      {t('Curr.')}
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="rounded-r-none border-r-0 h-9 bg-white border border-slate-200/60 rounded-l-xl font-bold px-2.5 text-xs shadow-2xs">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl border border-slate-100 shadow-2xl">
                        <SelectItem value="USD" className="text-xs py-2">USD</SelectItem>
                        <SelectItem value="LAK" className="text-xs py-2">LAK</SelectItem>
                        <SelectItem value="THB" className="text-xs py-2">THB</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="opening_balance_value" render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1 block truncate">
                      {language === 'lo' ? 'ມູນຄ່າລວມຍົກມາ' : t('Total Opening Value')}
                    </FormLabel>
                    <FormControl>
                      <Input 
                        type="text" 
                        placeholder="0" 
                        className="rounded-l-none h-9 bg-white border border-slate-200/60 rounded-r-xl font-medium px-3 text-xs shadow-2xs" 
                        value={formatWithCommas(field.value)}
                        onChange={(e) => {
                          const val = e.target.value.replace(/,/g, '');
                          if (val === '' || /^\d*\.?\d*$/.test(val)) field.onChange(val);
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              {/* Exchange Rate */}
              {watchedCurrency !== 'USD' && (
                <FormField control={form.control} name="exchange_rate" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <RefreshCw className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ອັດຕາແລກປ່ຽນ' : t('Exchange Rate')}
                    </FormLabel>
                    <FormControl>
                      <Input 
                        {...field} 
                        value={formatWithCommas(field.value)} 
                        onChange={(e) => { 
                          const val = e.target.value.replace(/,/g, ''); 
                          if (val === '' || /^\d*\.?\d*$/.test(val)) field.onChange(val); 
                        }} 
                        className="h-9 bg-white border border-slate-200/60 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-all px-3 text-xs shadow-2xs"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              )}

              {/* Total Value (USD) */}
              <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Banknote className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ມູນຄ່າລວມ (USD)' : t('Total Value (USD)')}
                  </FormLabel>
                  <FormControl>
                    <div className="h-9 bg-primary/5 border border-primary/20 rounded-xl font-bold px-3 text-xs text-primary shadow-2xs flex items-center">
                      ${formatWithCommas(field.value ? Number(field.value).toFixed(2) : '0.00')}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Derived Unit Cost (USD) */}
              <FormField control={form.control} name="unit_price_usd" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Banknote className="h-3 w-3 text-emerald-600" />
                    {language === 'lo' ? 'ຕົ້ນທຶນ/ຫົວໜ່ວຍ (USD)' : t('Derived Unit Cost (USD)')}
                  </FormLabel>
                  <FormControl>
                    <div className="h-9 bg-emerald-50/80 border border-emerald-200/70 rounded-xl font-bold px-3 text-xs text-emerald-700 shadow-2xs flex items-center">
                      ${formatWithCommas(field.value ? Number(field.value).toFixed(2) : '0.00')}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </div>

          {/* SECTION 5: LOGISTICS & AUDIT CONTEXT */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3.5 hover:shadow-md transition-all duration-300">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100/80">
              <div className="size-8.5 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                <MapPin className="size-4 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                  {language === 'lo' ? 'ສະຖານທີ່ເກັບຮັກສາ & ຜູ້ບັນທຶກ' : t('Logistics Scope')}
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  {language === 'lo' ? 'ກຳນົດສະຖານທີ່ວາງເຄື່ອງ, ຜູ້ບັນທຶກ ແລະ ວັນທີລົງບັນຊີ' : t('Physical site, handler and archival date')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
              {/* Physical Site */}
              <FormField control={form.control} name="location_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ສະຖານທີ່ເກັບຮັກສາ' : t('Physical Site')} <span className="text-red-500 font-bold ml-0.5">*</span>
                  </FormLabel>
                  <Popover open={locationPopoverOpen} onOpenChange={setLocationPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")}>
                          <span className="truncate">{field.value ? locations.find(l => l.id === field.value)?.name : (language === 'lo' ? 'ເລືອກສະຖານທີ່' : t('Select site'))}</span>
                          <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາສະຖານທີ່...' : t('Search location...')} className="h-9" />
                        <CommandList>
                          <CommandEmpty>{language === 'lo' ? 'ບໍ່ພົບສະຖານທີ່' : t('No location found.')}</CommandEmpty>
                          <CommandGroup>
                            {locations.map(l => (
                              <CommandItem key={l.id} value={l.name} onSelect={() => { field.onChange(l.id); setLocationPopoverOpen(false); }} className="py-2 px-3 text-xs font-medium">
                                <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", l.id === field.value ? "opacity-100" : "opacity-0")} />
                                {l.name}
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

              {/* Recorded By */}
              <FormField control={form.control} name="recorded_by" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <User className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ຜູ້ບັນທຶກ' : t('Recorded By')}
                  </FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} placeholder={t('Handler Name')} className="h-9 bg-white border border-slate-200/60 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-all px-3 text-xs shadow-2xs" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Recorded Date */}
              <FormField control={form.control} name="record_date" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <CalendarIcon className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ວັນທີລົງບັນທຶກ' : t('Recorded Date')}
                  </FormLabel>
                  <Popover open={recordDateOpen} onOpenChange={setRecordDateOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button type="button" variant="outline" className={cn("w-full h-9 px-3.5 text-left font-semibold bg-white border border-slate-200/60 hover:bg-slate-50 rounded-xl text-xs shadow-2xs flex items-center justify-between", !field.value && 'text-slate-400 font-normal')}>
                          {field.value ? format(field.value, 'MMM do, yyyy') : <span>{language === 'lo' ? 'ເລືອກວັນທີ' : t('Pick a date')}</span>}
                          <CalendarIcon className="ml-2 h-3.5 w-3.5 text-slate-400 opacity-70" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                      <CalendarComponent mode="single" selected={field.value} onSelect={(d) => { if (d) field.onChange(d); setRecordDateOpen(false); }} initialFocus />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </div>

          {/* SECTION 6: REMARKS & NOTES */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3.5 hover:shadow-md transition-all duration-300">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100/80">
              <div className="size-8.5 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                <MessageSquare className="size-4 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                  {language === 'lo' ? 'ໝາຍເຫດ & ຂໍ້ມູນເພີ່ມເຕີມ' : t('Remarks & Notes')}
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  {language === 'lo' ? 'ຄໍາແນະນໍາ ຫຼື ຂໍ້ສັງເກດເພີ່ມເຕີມ' : t('Any additional instructions or comments')}
                </p>
              </div>
            </div>
            <FormField control={form.control} name="notes" render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Textarea placeholder={language === 'lo' ? 'ຂໍ້ມູນເພີ່ມເຕີມກ່ຽວກັບລາຍການນີ້...' : t('Any additional information about this asset...')} className="min-h-[75px] resize-none bg-white border border-slate-200/60 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-all py-2.5 px-3.5 text-xs shadow-2xs" {...field} value={field.value ?? ''}/>
                </FormControl>
              </FormItem>
            )} />
          </div>

          {/* FOOTER ACTIONS */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 pb-6">
            {onClose ? (
              <Button 
                type="button" 
                variant="outline" 
                onClick={onClose} 
                className="w-full sm:w-auto h-10 px-5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 font-semibold text-sm text-slate-700 shadow-2xs transition-all active:scale-95"
              >
                {language === 'lo' ? 'ຍົກເລີກ' : t('Cancel')}
              </Button>
            ) : <div />}
            <Button 
              type="submit" 
              disabled={isSubmitting} 
              className="w-full sm:w-auto h-10 px-7 rounded-xl font-semibold text-sm text-white bg-primary hover:bg-primary/90 shadow-sm shadow-primary/25 transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isSubmitting ? (language === 'lo' ? 'ກຳລັງບັນທຶກ...' : t('Archiving Records...')) : (language === 'lo' ? 'ບັນທຶກລາຍການສາງ' : t('Save Inventory'))}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}
