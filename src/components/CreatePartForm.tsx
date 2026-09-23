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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import { 
  Calendar as CalendarIcon, 
  Loader2, 
  Save, 
  RefreshCw, 
  Upload, 
  Trash2, 
  Monitor, 
  Car, 
  Settings2, 
  Banknote, 
  MapPin, 
  MessageSquare, 
  Image as ImageIcon,
  Tag,
  Hash,
  Palette,
  CheckCircle2,
  Package,
  Info,
  Cpu,
  Layers,
  HardDrive,
  Settings,
  Gauge,
  Maximize,
  ShieldCheck,
  Briefcase,
  Clock,
  ChevronsUpDown,
  ChevronDown,
  Check,
  Boxes,
  FileText,
  X,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format, addMonths, isValid } from 'date-fns';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import type { SparePart, Category, Group, Location, Type, Color, Project, Condition, Floor, Department } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { useLanguage } from '@/contexts/LanguageContext';

const formatWithCommas = (value: string | number | undefined | null) => {
  if (value === undefined || value === null || value === '') return '';
  const stringValue = value.toString().replace(/,/g, '');
  const parts = stringValue.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
};

const formSchema = z.object({
  group_id: z.string().min(1, 'Group is required.'),
  item_code: z.string().optional().or(z.literal('')),
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  asset_description: z.string().optional().or(z.literal('')),
  additional_information: z.string().optional().or(z.literal('')),
  image_url: z.string().url().optional().or(z.literal('')),
  category_id: z.string().optional(),
  type_id: z.string().optional(),
  color_id: z.string().optional(),
  owner: z.string().optional().or(z.literal('')),
  asset_po_number: z.string().optional().or(z.literal('')),
  purchase_value: z.coerce.number().optional(),
  purchase_date: z.date().optional(),
  original_currency: z.string().optional(),
  receive_date: z.date().optional(),
  exchange_rate: z.coerce.number().optional(),
  equivalent_in_usd: z.coerce.number().optional(),
  warranty_period: z.coerce.number().optional(),
  useful_life: z.coerce.number().optional(),
  cpu: z.string().optional().or(z.literal('')),
  gpu: z.string().optional().or(z.literal('')),
  operating_system: z.string().optional().or(z.literal('')),
  ram: z.string().optional().or(z.literal('')),
  screen_size: z.string().optional().or(z.literal('')),
  storage_size: z.string().optional(),
  size: z.string().optional(),
  notes: z.string().optional().or(z.literal('')),
  asset_name: z.string().optional().or(z.literal('')),
  serial_number: z.string().optional().or(z.literal('')),
  warranty_expiry: z.date().optional(),
  order_number: z.string().optional().or(z.literal('')),
  project_id: z.string().optional(),
  location_id: z.string().optional(),
  location_name: z.string().optional().or(z.literal('')),
  location_details: z.string().optional(),
  department_id: z.string().optional(),
  floor_id: z.string().optional(),
  status: z.string().optional().or(z.literal('')),
  condition: z.string().optional(),
  brand: z.string().optional(),
  vehicle_model: z.string().optional(),
  license_plate: z.string().optional(),
  engine_no: z.string().optional(),
  vin: z.string().optional(),
  year: z.coerce.number().optional(),
  mileage: z.coerce.number().optional(),
});

type CreatePartFormValues = z.infer<typeof formSchema>;

interface CreatePartFormProps {
  onPartCreated: () => void;
  tableName: 'spare_parts' | 'inventory_parts' | 'asset_parts';
  partToClone?: SparePart | null;
  onClose?: () => void;
}

export function CreatePartForm({ onPartCreated, tableName, partToClone, onClose }: CreatePartFormProps) {
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [colors, setColors] = useState<Color[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [receiveDateOpen, setReceiveDateOpen] = useState(false);
  const [warrantyDateOpen, setWarrantyDateOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [categoryPopoverOpen, setCategoryPopoverOpen] = useState(false);
  const [groupPopoverOpen, setGroupPopoverOpen] = useState(false);
  const [projectPopoverOpen, setProjectPopoverOpen] = useState(false);
  const [typePopoverOpen, setTypePopoverOpen] = useState(false);
  const [colorPopoverOpen, setColorPopoverOpen] = useState(false);
  const [colorSearch, setColorSearch] = useState('');
  const [conditionPopoverOpen, setConditionPopoverOpen] = useState(false);
  const [conditionSearch, setConditionSearch] = useState('');
  const [locationPopoverOpen, setLocationPopoverOpen] = useState(false);
  const [floorPopoverOpen, setFloorPopoverOpen] = useState(false);
  const [departmentPopoverOpen, setDepartmentPopoverOpen] = useState(false);

  const getDefaultValues = (part: SparePart | null | undefined): Partial<CreatePartFormValues> => {
    const baseDefaults: Partial<CreatePartFormValues> = {
        item_name: '', item_code: '', image_url: '', category_id: '', group_id: '', type_id: '',
        color_id: '', owner: '', asset_po_number: '', purchase_value: 0, original_currency: 'USD',
        receive_date: new Date(), exchange_rate: 1, equivalent_in_usd: 0, notes: '', asset_name: '',
        asset_description: '', additional_information: '',
        serial_number: '', order_number: '', project_id: '', location_id: '', location_name: '', department_id: '',
        floor_id: '', status: 'Ready to Deploy', condition: '', size: '', cpu: '', gpu: '', operating_system: '',
        ram: '', screen_size: '', storage_size: '', brand: '', vehicle_model: '',
        license_plate: '', engine_no: '', vin: '', year: 0, mileage: 0, warranty_period: 0, useful_life: undefined,
        location_details: '',
    };
    if (!part) return baseDefaults;
    const clonedValues: Partial<CreatePartFormValues> = {};
    for (const key in formSchema.shape) {
        if (key in part) {
            const value = (part as any)[key];
            const isDate = ['purchase_date', 'receive_date', 'warranty_expiry'].includes(key);
            if (['asset_name', 'serial_number', 'item_code', 'owner', 'department_id', 'floor_id', 'location_id'].includes(key)) continue;
            if (isDate && value) (clonedValues as any)[key] = new Date(value as string);
            else if (value !== null && value !== undefined) (clonedValues as any)[key] = value;
        }
    }
    if (part.locations?.name) clonedValues.location_name = part.locations.name;
    if (part.groups?.category_id) clonedValues.category_id = part.groups.category_id;
    
    const effectiveUsefulLife = part.useful_life ?? part.groups?.useful_life;
    if (effectiveUsefulLife !== null && effectiveUsefulLife !== undefined) {
        clonedValues.useful_life = effectiveUsefulLife;
    }

    return { ...baseDefaults, ...clonedValues };
  };

  const form = useForm<CreatePartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(partToClone),
  });

  const originalCurrency = form.watch('original_currency');
  const purchaseValue = form.watch('purchase_value');
  const exchangeRate = form.watch('exchange_rate');
  const watchedCategoryId = form.watch('category_id');
  const watchedReceiveDate = form.watch('receive_date');
  const watchedWarrantyPeriod = form.watch('warranty_period');
  const watchedProjectId = form.watch('project_id');
  const watchedTypeId = form.watch('type_id');
  const watchedGroupId = form.watch('group_id');

  useEffect(() => {
    if (watchedReceiveDate && watchedWarrantyPeriod !== undefined) {
      const period = Number(watchedWarrantyPeriod);
      const baseDate = new Date(watchedReceiveDate);
      
      if (isValid(baseDate) && period > 0) {
        const expiryDate = addMonths(baseDate, period);
        const currentExpiry = form.getValues('warranty_expiry');
        
        if (!expiryDate || !currentExpiry || currentExpiry.getTime() !== expiryDate.getTime()) {
          form.setValue('warranty_expiry', expiryDate, { shouldValidate: true });
        }
      } else if (period === 0) {
        form.setValue('warranty_expiry', undefined);
      }
    }
  }, [watchedReceiveDate, watchedWarrantyPeriod, form]);

  useEffect(() => {
    const isGroupDirty = form.getFieldState('group_id').isDirty;
    if (watchedGroupId && (isGroupDirty || !partToClone)) {
      const selectedGroup = allGroups.find(g => g.id === watchedGroupId);
      if (selectedGroup?.useful_life !== undefined && selectedGroup.useful_life !== null) {
        form.setValue('useful_life', selectedGroup.useful_life, { shouldValidate: true });
      }
    }
  }, [watchedGroupId, allGroups, form, partToClone]);

  const categoryType = useMemo(() => {
    const cat = allCategories.find(c => c.id === watchedCategoryId);
    if (!cat) return 'general';
    const name = cat.name.toLowerCase();
    if (name.includes('ຄອມພິວເຕີ') || name.includes('computer') || name.includes('it') || name.includes('laptop')) return 'computer';
    if (name.includes('ພາຫະນະ') || name.includes('vehicle') || name.includes('car')) return 'vehicle';
    return 'general';
  }, [watchedCategoryId, allCategories]);

  useEffect(() => {
    if (originalCurrency === 'USD') {
      form.setValue('equivalent_in_usd', purchaseValue || 0);
      form.setValue('exchange_rate', 1);
    } else if (purchaseValue && exchangeRate && exchangeRate > 0) {
      const calculated = purchaseValue / exchangeRate;
      const isEquivalentDirty = form.getFieldState('equivalent_in_usd').isDirty;
      if (!isEquivalentDirty) {
        form.setValue('equivalent_in_usd', calculated);
      }
    }
  }, [originalCurrency, purchaseValue, exchangeRate, form]);

  useEffect(() => {
    const fetchFormData = async () => {
      try {
        const [catRes, grpRes, projRes, typeRes, colRes, locRes, depRes, condRes, floorRes] = await Promise.all([
          // Only fetch categories tagged for Assets
          supabase.from('categories').select('*').eq('module', 'asset_parts').order('name'),
          supabase.from('groups').select('*'),
          supabase.from('projects').select('*'),
          supabase.from('types').select('*').eq('category', 'A-TYPE'),
          supabase.from('colors').select('*'),
          supabase.from('locations').select('*'),
          supabase.from('departments').select('*'),
          supabase.from('conditions').select('*'),
          supabase.from('floors').select('*'),
        ]);
        setAllCategories(catRes.data || []);
        setAllGroups(grpRes.data || []);
        setProjects(projRes.data || []);
        setTypes(typeRes.data || []);
        setColors(colRes.data || []);
        setLocations(locRes.data || []);
        setDepartments(depRes.data || []);
        setConditions(condRes.data || []);
        setFloors(floorRes.data || []);
        
        const initialCatId = partToClone?.category_id || partToClone?.groups?.category_id;
        if (initialCatId) {
            setFilteredGroups((grpRes.data || []).filter(g => g.category_id === initialCatId));
        } else if (watchedCategoryId) {
            setFilteredGroups((grpRes.data || []).filter(g => g.category_id === watchedCategoryId));
        }
      } catch (error) {
        console.error(error);
      }
    };
    fetchFormData();
  }, [partToClone, watchedCategoryId]);

  const handleCategoryChange = (val: string) => {
    setFilteredGroups(allGroups.filter(g => g.category_id === val));
    form.setValue('group_id', '');
  }

  const handleAutoGenerateItemCode = useCallback(async () => {
    const pId = form.getValues('project_id');
    const tId = form.getValues('type_id');
    const gId = form.getValues('group_id');

    if (!pId || !tId || !gId) return;

    setIsGeneratingCode(true);
    try {
      const project = projects.find(p => p.id === pId);
      const type = types.find(t => t.id === tId);
      const group = allGroups.find(g => g.id === gId);

      if (!project || !type || !group) return;

      const projectPart = project.name.toUpperCase();
      const typePart = type.name.split(' ')[0].toUpperCase();
      const groupPart = group.code.toUpperCase();

      const prefix = `${projectPart}-${typePart}-${groupPart}-`.replace(/\s+/g, '');
      
      const { data, error } = await supabase
        .from(tableName)
        .select('item_code')
        .like('item_code', `${prefix}%`)
        .order('item_code', { ascending: false })
        .limit(1);

      if (error) throw error;

      let nextNumber = 1;
      if (data && data.length > 0) {
        const lastCode = data[0].item_code;
        const lastParts = lastCode.split('-');
        const lastNumStr = lastParts[lastParts.length - 1];
        const lastNum = parseInt(lastNumStr, 10);
        if (!isNaN(lastNum)) {
          nextNumber = lastNum + 1;
        }
      }

      const runningNumber = String(nextNumber).padStart(4, '0');
      const newItemCode = `${prefix}${runningNumber}`;
      form.setValue('item_code', newItemCode);
    } catch (err) {
      console.error('Error generating item code:', err);
    } finally {
      setIsGeneratingCode(false);
    }
  }, [projects, types, allGroups, tableName, form]);

  useEffect(() => {
    if (watchedProjectId && watchedTypeId && watchedGroupId) {
      handleAutoGenerateItemCode();
    }
  }, [watchedProjectId, watchedTypeId, watchedGroupId, handleAutoGenerateItemCode]);

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    setIsUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated.');
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `assets/${fileName}`;
      const { error: uploadError } = await supabase.storage.from('images').upload(filePath, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
      form.setValue('image_url', publicUrl, { shouldValidate: true });
      toast({ title: 'Image uploaded successfully!' });
    } catch (error) {
      toast({ title: 'Upload Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const toDateString = (date: Date | undefined) => {
    if (!date) return undefined;
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  async function onSubmit(values: CreatePartFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let finalLocationId = values.location_id;
      if (values.location_name?.trim()) {
        const trimmedName = values.location_name.trim();
        const existingLoc = locations.find(l => l.name.toLowerCase() === trimmedName.toLowerCase());
        if (existingLoc) {
          finalLocationId = existingLoc.id;
        } else {
          const code = trimmedName.toUpperCase().replace(/\s+/g, '-').slice(0, 10);
          const { data: newLoc, error: insertLocError } = await supabase
            .from('locations')
            .insert({ name: trimmedName, code, user_id: user.id })
            .select()
            .single();
          if (insertLocError) throw insertLocError;
          if (newLoc) {
            finalLocationId = newLoc.id;
          }
        }
      } else {
        finalLocationId = null;
      }

      const uuidFields = ['group_id', 'type_id', 'color_id', 'project_id', 'department_id', 'floor_id', 'category_id'];
      const { location_name, ...restValues } = values;
      const submissionValues: any = {
        ...restValues,
        location_id: finalLocationId,
        purchase_date: toDateString(values.purchase_date),
        receive_date: toDateString(values.receive_date),
        warranty_expiry: toDateString(values.warranty_expiry),
      };
      for (const key of uuidFields) {
        if (submissionValues[key] === '' || submissionValues[key] === 'new') submissionValues[key] = null;
      }
      
      const { error } = await supabase.from(tableName).insert({ ...submissionValues, user_id: user.id });
      if (error) throw error;
      toast({ title: 'Success!' });
      onPartCreated();
    } catch (error) {
      toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col min-h-0">
        {/* Top Header Bar matching All Assets styling */}
        <div className="flex items-center justify-between px-6 py-4 bg-white/80 backdrop-blur-md border-b border-white/80 shrink-0 sticky top-0 z-30 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)]">
          <div className="flex items-center gap-3.5">
            <div className="size-10 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-inner shrink-0">
              <Package className="size-5 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight leading-tight">
                {language === 'lo' ? 'ເພີ່ມຊັບສິນໃໝ່' : t('New Asset')}
              </h2>
              <p className="text-[11px] text-slate-400 font-medium">
                {language === 'lo' ? 'ກອກຂໍ້ມູນເພື່ອເພີ່ມຊັບສິນເຂົ້າລະບົບ' : t('Fill in the details to add an asset to the system')}
              </p>
            </div>
          </div>

          {/* Right illustration / badge */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/80 border border-white/80 shadow-2xs backdrop-blur-xs">
              <div className="text-right">
                <div className="text-[10px] font-bold text-slate-700 leading-tight">
                  {language === 'lo' ? 'ຈັດການຊັບສິນ' : 'Asset Management'}
                </div>
                <div className="text-[10px] font-black text-primary leading-tight">
                  {language === 'lo' ? 'ຢ່າງມື້ອາຊີບ' : 'Professional'}
                </div>
              </div>
              <div className="size-7.5 rounded-lg bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                <Boxes className="size-3.5" />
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
        <div className="p-3 sm:p-4 space-y-3 bg-[#F5F2ED] overflow-y-auto flex-1">
          {/* SECTION 1: PROFILE PICTURE & COLOR */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-3.5 sm:p-4 hover:shadow-md transition-all duration-300">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3.5">
              {/* Left: Thumbnail Preview / Drag & Drop Target + Info */}
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <FormField control={form.control} name="image_url" render={({ field }) => (
                  <FormItem className="space-y-0 shrink-0">
                    <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" />
                    {field.value ? (
                      <div className="relative size-16 rounded-2xl border-2 border-primary/30 bg-primary/5 overflow-hidden group shadow-2xs">
                        <img src={field.value} alt="Asset Preview" className="h-full w-full object-cover" />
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
                        onDrop={handleDrop}
                        onDragOver={handleDragOver}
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
                      {language === 'lo' ? 'ຮູບພາບປະຈຳຕົວຊັບສິນ' : t('Profile Picture & Color')}
                    </h3>
                    <span className="text-[9.5px] text-slate-500 font-medium bg-slate-100/80 px-2 py-0.5 rounded-full border border-slate-200/50">
                      JPG, PNG, WEBP &lt; 5MB
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {language === 'lo' ? 'ອັບໂຫລດຮູບພາບຊັບສິນເພື່ອຊ່ວຍໃຫ້ການກວດສອບງ່າຍຂຶ້ນ' : 'Upload asset image for easy identification'}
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
                            ? (language === 'lo' ? 'ປ່ຽນຮູບໃໝ່' : 'Change Photo') 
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
                        {language === 'lo' ? 'ລຶບຮູບ' : 'Remove'}
                      </Button>
                    )}
                  </>
                )} />
              </div>
            </div>
          </div>

          {/* SECTION 2: ASSET INFORMATION (ຂໍ້ມູນຊັບສິນ) - 3 Columns */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3.5 hover:shadow-md transition-all duration-300">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100/80">
              <div className="size-8.5 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                <FileText className="size-4 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                  {language === 'lo' ? 'ຂໍ້ມູນຊັບສິນ' : t('Asset Information')}
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  {language === 'lo' ? 'ລະບຸລາຍລະອຽດຂອງຊັບສິນ' : t('Specify asset details')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
              {/* COLUMN 1 */}
              <div className="space-y-3.5">
                {/* Category */}
                <FormField control={form.control} name="category_id" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Tag className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ໝວດຊັບສິນ' : t('Category')} <span className="text-red-500 font-bold ml-0.5">*</span>
                    </FormLabel>
                    <Popover open={categoryPopoverOpen} onOpenChange={setCategoryPopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")}>
                            <span className="truncate">{field.value ? allCategories.find(c => c.id === field.value)?.name : (language === 'lo' ? 'ເລືອກໝວດໝູ່ຊັບສິນ' : t('Select asset category'))}</span>
                            <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາໝວດໝູ່...' : 'Search category...'} className="h-9 text-xs" />
                          <CommandList>
                            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No category found.</CommandEmpty>
                            <CommandGroup>
                              {allCategories.map(c => (
                                <CommandItem key={c.id} onSelect={() => { handleCategoryChange(c.id); field.onChange(c.id); setCategoryPopoverOpen(false); }} className="py-2 px-3.5 text-xs font-medium">
                                  <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", c.id === field.value ? "opacity-100" : "opacity-0")} />
                                  {c.code} — {c.name}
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

                {/* Asset Type */}
                <FormField control={form.control} name="type_id" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Tag className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ປະເພດຊັບສິນ' : t('Asset Type')}
                    </FormLabel>
                    <Popover open={typePopoverOpen} onOpenChange={setTypePopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")}>
                            <span className="truncate">{field.value ? types.find(t => t.id === field.value)?.name : (language === 'lo' ? 'ເລືອກປະເພດ' : t('Select type'))}</span>
                            <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາປະເພດ...' : 'Search type...'} className="h-9 text-xs" />
                          <CommandList>
                            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No type found.</CommandEmpty>
                            <CommandGroup>
                              {types.map(t => (
                                <CommandItem key={t.id} onSelect={() => { field.onChange(t.id); setTypePopoverOpen(false); }} className="py-2 px-3.5 text-xs font-medium">
                                  <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", t.id === field.value ? "opacity-100" : "opacity-0")} />
                                  {t.name}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </FormItem>
                )} />

                {/* Additional Information */}
                <FormField control={form.control} name="additional_information" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Info className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ຂໍ້ມູນເພີ່ມເຕີມ' : t('Additional Information')}
                    </FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ''} placeholder={language === 'lo' ? 'ຕົວຢ່າງ: ມາພ້ອມກະເປົາ ແລະ ເມົາສ໌' : 'e.g. Sent with bag and mouse'} className="h-9 rounded-xl bg-white border border-slate-200/60 hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-primary/20 font-semibold px-3.5 text-xs shadow-2xs transition-all"/>
                    </FormControl>
                  </FormItem>
                )} />

                {/* Condition */}
                <FormField control={form.control} name="condition" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <CheckCircle2 className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ສະພາບເລີ່ມຕົ້ນ' : t('Initial State')}
                    </FormLabel>
                    <Popover open={conditionPopoverOpen} onOpenChange={setConditionPopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")}>
                            <span className="truncate">
                              {field.value ? (
                                <span className="flex items-center gap-2">
                                  <span className={cn(
                                    "size-2 rounded-full inline-block",
                                    field.value === 'Good' ? "bg-emerald-500" : field.value === 'Old' ? "bg-amber-500" : "bg-rose-500"
                                  )} />
                                  <span>{field.value}</span>
                                  {language === 'lo' && (
                                    <span className="text-[11px] font-normal text-slate-400">
                                      ({field.value === 'Good' ? 'ດີ' : field.value === 'Old' ? 'ເກົ່າ' : 'ເພ'})
                                    </span>
                                  )}
                                </span>
                              ) : (
                                language === 'lo' ? 'ເລືອກສະພາບ' : t('Select condition')
                              )}
                            </span>
                            <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-1.5 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <div className="space-y-1">
                          {[
                            { name: 'Good', lo: 'ດີ', desc: 'ສະພາບດີ / ພ້ອມໃຊ້ງານ', color: 'bg-emerald-500' },
                            { name: 'Old', lo: 'ເກົ່າ', desc: 'ສະພາບເກົ່າ / ຜ່ານການນໍາໃຊ້', color: 'bg-amber-500' },
                            { name: 'Broken', lo: 'ເພ', desc: 'ຊໍາລຸດ / ເພເສຍຫາຍ', color: 'bg-rose-500' },
                          ].map(c => (
                            <div
                              key={c.name}
                              onClick={() => {
                                field.onChange(c.name);
                                setConditionPopoverOpen(false);
                              }}
                              className={cn(
                                "flex items-center justify-between py-2 px-3 rounded-xl cursor-pointer transition-colors hover:bg-slate-50",
                                field.value === c.name ? "bg-primary/10 text-primary font-bold" : "text-slate-700"
                              )}
                            >
                              <div className="flex items-center gap-2.5">
                                <span className={cn("size-2.5 rounded-full shrink-0", c.color)} />
                                <div className="flex flex-col">
                                  <span className="text-xs font-semibold leading-tight">
                                    {c.name} {language === 'lo' && <span className="font-normal text-slate-500">({c.lo})</span>}
                                  </span>
                                  {language === 'lo' && (
                                    <span className="text-[10px] text-slate-400 font-normal leading-tight mt-0.5">{c.desc}</span>
                                  )}
                                </div>
                              </div>
                              {field.value === c.name && (
                                <Check className="h-4 w-4 text-primary shrink-0" />
                              )}
                            </div>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </FormItem>
                )} />
              </div>

              {/* COLUMN 2 */}
              <div className="space-y-3.5">
                {/* Group */}
                <FormField control={form.control} name="group_id" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Boxes className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ກຸ່ມ' : t('Group')} <span className="text-red-500 font-bold ml-0.5">*</span>
                    </FormLabel>
                    <Popover open={groupPopoverOpen} onOpenChange={setGroupPopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")} disabled={!watchedCategoryId}>
                            <span className="truncate">{field.value ? allGroups.find(g => g.id === field.value)?.name : (watchedCategoryId ? (language === 'lo' ? 'ເລືອກໝວດໝູ່ຍ່ອຍ' : t('Select group')) : (language === 'lo' ? 'ເລືອກໝວດໝູ່ກ່ອນ' : t('Pick category first')))}</span>
                            <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາກຸ່ມ...' : 'Search group...'} className="h-9 text-xs" />
                          <CommandList>
                            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No group found.</CommandEmpty>
                            <CommandGroup>
                              {filteredGroups.map(g => (
                                <CommandItem key={g.id} onSelect={() => { field.onChange(g.id); setGroupPopoverOpen(false); }} className="py-2 px-3.5 text-xs font-medium">
                                  <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", g.id === field.value ? "opacity-100" : "opacity-0")} />
                                  {g.code} — {g.name}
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

                {/* Item Name */}
                <FormField control={form.control} name="item_name" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Info className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ຊື່ລາຍການຊັບສິນ' : t('Item Name')} <span className="text-red-500 font-bold ml-0.5">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ''} placeholder="e.g. Dell Latitude 5420" className="h-9 rounded-xl bg-white border border-slate-200/60 hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-primary/20 font-semibold px-3.5 text-xs shadow-2xs transition-all"/>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                {/* Item Code (Asset Code) */}
                <FormField control={form.control} name="item_code" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Hash className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ລະຫັດຊັບສິນ' : t('Item Code')}
                      {isGeneratingCode && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground ml-1" />}
                    </FormLabel>
                    <FormControl>
                      <div className="relative group">
                        <Input 
                          {...field} 
                          value={field.value ?? ''} 
                          className="h-9 pr-9 bg-white border border-slate-200/60 hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs shadow-2xs transition-all" 
                          placeholder={language === 'lo' ? 'ສ້າງອັດຕະໂນມັດ' : t('AUTO-GENERATED')} 
                        />
                        <Button 
                          type="button" 
                          variant="ghost" 
                          size="icon" 
                          className="absolute right-1 top-1 h-7 w-7 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                          onClick={handleAutoGenerateItemCode}
                          disabled={isGeneratingCode || !watchedProjectId || !watchedTypeId || !watchedGroupId}
                        >
                          <RefreshCw className={cn("h-3.5 w-3.5", isGeneratingCode && "animate-spin text-primary")} />
                        </Button>
                      </div>
                    </FormControl>
                  </FormItem>
                )} />
              </div>

              {/* COLUMN 3 */}
              <div className="space-y-3.5">
                {/* Project */}
                <FormField control={form.control} name="project_id" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Settings2 className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ໂຄງການ' : t('Project')}
                    </FormLabel>
                    <Popover open={projectPopoverOpen} onOpenChange={setProjectPopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")}>
                            <span className="truncate">{field.value ? projects.find(p => p.id === field.value)?.name : (language === 'lo' ? 'ເລືອກໂຄງການ' : t('Select project'))}</span>
                            <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາໂຄງການ...' : 'Search project...'} className="h-9 text-xs" />
                          <CommandList>
                            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No project found.</CommandEmpty>
                            <CommandGroup>
                              {projects.map(p => (
                                <CommandItem key={p.id} onSelect={() => { field.onChange(p.id); setProjectPopoverOpen(false); }} className="py-2 px-3.5 text-xs font-medium">
                                  <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", p.id === field.value ? "opacity-100" : "opacity-0")} />
                                  {p.name}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </FormItem>
                )} />

                {/* Asset Description */}
                <FormField control={form.control} name="asset_description" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Info className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ລາຍລະອຽດຊັບສິນ' : t('Asset Description')}
                    </FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ''} placeholder="e.g. High-performance developer laptop..." className="h-9 rounded-xl bg-white border border-slate-200/60 hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-primary/20 font-semibold px-3.5 text-xs shadow-2xs transition-all"/>
                    </FormControl>
                  </FormItem>
                )} />

                {/* Color */}
                <FormField control={form.control} name="color_id" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Palette className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ໂທນສີ (ສີ)' : t('Visual Theme (Color)')}
                    </FormLabel>
                    <Popover open={colorPopoverOpen} onOpenChange={(open) => { setColorPopoverOpen(open); if (!open) setColorSearch(''); }}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")}>
                            <span className="truncate">{field.value ? colors.find(c => c.id === field.value)?.name : (language === 'lo' ? 'ເລືອກສີ' : t('Select color'))}</span>
                            <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາສີ...' : 'Search color...'} className="h-9 text-xs" value={colorSearch} onValueChange={setColorSearch} />
                          <CommandList>
                            <CommandEmpty className="py-3 px-4 text-xs text-muted-foreground flex flex-col gap-2">
                              <span className="text-center block">{t('No color found.')}</span>
                              {colorSearch.trim() && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="w-full text-[10px] h-7.5 rounded-lg uppercase tracking-wider font-bold"
                                  onClick={async () => {
                                    const name = colorSearch.trim();
                                    const code = name.toUpperCase().slice(0, 10);
                                    const { data: newColor, error } = await supabase
                                      .from('colors')
                                      .insert({ name, code })
                                      .select()
                                      .single();
                                    if (error) {
                                      toast({ title: 'Error creating color', description: error.message, variant: 'destructive' });
                                      return;
                                    }
                                    setColors(prev => [...prev, newColor]);
                                    field.onChange(newColor.id);
                                    setColorSearch('');
                                    setColorPopoverOpen(false);
                                    toast({ title: 'Color created successfully!' });
                                  }}
                                >
                                  + Add "{colorSearch.trim()}"
                                </Button>
                              )}
                            </CommandEmpty>
                            <CommandGroup>
                              {colors.map(c => (
                                <CommandItem key={c.id} value={c.name} onSelect={() => { field.onChange(c.id); setColorPopoverOpen(false); }} className="py-2 px-3.5 text-xs font-medium">
                                  <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", c.id === field.value ? "opacity-100" : "opacity-0")} />
                                  {c.name}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </FormItem>
                )} />
              </div>
            </div>
          </div>

          {/* EXTENDED ATTRIBUTES (If general) */}
          {categoryType === 'general' && (
            <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3.5 hover:shadow-md transition-all duration-300">
              <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100/80">
                <div className="size-8.5 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                  <Settings2 className="size-4 stroke-[2]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                    {language === 'lo' ? 'ຄຸນລັກສະນະເພີ່ມເຕີມ' : t('Extended Attributes')}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                    {language === 'lo' ? 'ການວັດແທກ ແລະ ຂະໜາດເພີ່ມເຕີມ' : t('Additional physical measurements')}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <FormField control={form.control} name="size" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Maximize className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ຂະໜາດ' : t('Physical Size')}
                    </FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ''} placeholder={t('e.g. Small, 14 inch, XL')} className="h-9 rounded-xl bg-white border border-slate-200/60 hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-primary/20 font-semibold px-3.5 text-xs shadow-2xs transition-all"/>
                    </FormControl>
                  </FormItem>
                )} />
              </div>
            </div>
          )}

          {/* FINANCE & LIFECYCLE */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3.5 hover:shadow-md transition-all duration-300">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100/80">
              <div className="size-8.5 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                <Banknote className="size-4 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                  {language === 'lo' ? 'ການເງິນ & ວົງຈອນຊີວິດ' : t('Finance & Lifecycle')}
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  {language === 'lo' ? 'ຕິດຕາມຕົ້ນທຶນ ແລະ ການຮັບປະກັນ' : t('Cost and warranty tracking')}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              <div className="flex gap-0 items-end">
                <FormField control={form.control} name="original_currency" render={({ field }) => (
                  <FormItem className="w-[85px] shrink-0">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                      <Banknote className="h-3 w-3 text-slate-400" />
                      {language === 'lo' ? 'ສະກຸນເງິນ' : t('Curr.')}
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="rounded-r-none border-r-0 h-9 bg-white border border-slate-200/60 rounded-l-xl font-semibold px-3 text-xs shadow-2xs">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl border border-slate-100 shadow-2xl">
                        <SelectItem value="USD">USD</SelectItem>
                        <SelectItem value="LAK">LAK</SelectItem>
                        <SelectItem value="THB">THB</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="purchase_value" render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1 block">
                      {language === 'lo' ? 'ມູນຄ່າຊື້' : t('Acquisition Cost')}
                    </FormLabel>
                    <FormControl>
                      <Input 
                        type="text" 
                        placeholder="0" 
                        className="rounded-l-none h-9 bg-white border border-slate-200/60 rounded-r-xl font-semibold px-3.5 text-xs shadow-2xs" 
                        value={formatWithCommas(field.value)}
                        onChange={(e) => {
                          const val = e.target.value.replace(/,/g, '');
                          if (val === '' || /^\d*\.?\d*$/.test(val)) {
                            field.onChange(val);
                          }
                        }}
                      />
                    </FormControl>
                  </FormItem>
                )} />
              </div>

              {originalCurrency !== 'USD' && (
                <>
                  <FormField control={form.control} name="exchange_rate" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                        <RefreshCw className="h-3 w-3 text-slate-400" />
                        {language === 'lo' ? 'ອັດຕາແລກປ່ຽນ' : t('Exchange Rate')}
                      </FormLabel>
                      <FormControl>
                        <Input 
                          type="text" 
                          placeholder={t('Rate to 1 USD')} 
                          className="h-9 bg-white border border-slate-200/60 rounded-xl font-semibold px-3.5 text-xs shadow-2xs"
                          value={formatWithCommas(field.value)}
                          onChange={(e) => {
                            const val = e.target.value.replace(/,/g, '');
                            if (val === '' || /^\d*\.?\d*$/.test(val)) {
                              field.onChange(val);
                            }
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between mb-1">
                        <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                          <Banknote className="h-3 w-3 text-slate-400" />
                          {t('Cost (USD)')}
                        </FormLabel>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-5 px-1.5 text-[9px] uppercase font-bold text-primary hover:bg-primary/5 rounded-md">
                              <RefreshCw className="h-2.5 w-2.5 mr-1" />
                              {t('Auto-Fill')}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-xl border border-slate-100 shadow-2xl">
                            <DropdownMenuItem onClick={() => {
                              const val = (form.getValues('purchase_value') || 0);
                              form.setValue('equivalent_in_usd', val, { shouldDirty: true });
                            }} className="text-xs py-2">
                              {t('Cost directly')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => {
                              const val = (form.getValues('purchase_value') || 0) * (form.getValues('exchange_rate') || 1);
                              form.setValue('equivalent_in_usd', val, { shouldDirty: true });
                            }} className="text-xs py-2">
                              {t('Multiply (Cost * Rate)')}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <FormControl>
                        <Input 
                          type="text" 
                          placeholder="0" 
                          className="h-9 bg-primary/5 border border-primary/20 rounded-xl font-bold px-3.5 text-xs text-primary shadow-2xs" 
                          value={formatWithCommas(field.value)}
                          onChange={(e) => {
                            const val = e.target.value.replace(/,/g, '');
                            if (val === '' || /^\d*\.?\d*$/.test(val)) {
                              field.onChange(val);
                            }
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </>
              )}

              <FormField control={form.control} name="asset_po_number" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Hash className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ເລກທີ PO ຊັບສິນ' : t('Asset PO Number')}
                  </FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} placeholder={t('PO Reference')} className="h-9 bg-white border border-slate-200/60 rounded-xl font-semibold px-3.5 text-xs shadow-2xs"/>
                  </FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="receive_date" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <CalendarIcon className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ວັນທີໄດ້ຮັບ' : t('Receive Date')}
                  </FormLabel>
                  <Popover open={receiveDateOpen} onOpenChange={setReceiveDateOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button type="button" variant={'outline'} className={cn('w-full h-9 pl-3.5 text-left font-semibold bg-white border border-slate-200/60 rounded-xl text-xs shadow-2xs', !field.value && 'text-muted-foreground')}>
                          {field.value ? format(field.value, 'dd/MM/yyyy') : <span>dd/mm/yyyy</span>}
                          <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                      <CalendarComponent mode="single" selected={field.value} onSelect={(date) => { field.onChange(date); setReceiveDateOpen(false); }} defaultMonth={field.value || new Date()} initialFocus />
                    </PopoverContent>
                  </Popover>
                </FormItem>
              )} />
              
              <FormField control={form.control} name="useful_life" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Clock className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ອາຍຸການນຳໃຊ້ (ປີ)' : t('Service Life (Yrs)')}
                  </FormLabel>
                  <FormControl>
                    <Input type="number" placeholder={t('e.g. 5')} {...field} value={field.value ?? ''} className="h-9 bg-white border border-slate-200/60 rounded-xl font-semibold px-3.5 text-xs shadow-2xs"/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="warranty_period" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <ShieldCheck className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ໄລຍະປະກັນໄພ (ເດືອນ)' : t('Warranty (Months)')}
                  </FormLabel>
                  <FormControl>
                    <Input type="number" placeholder={t('e.g. 12')} {...field} value={field.value ?? ''} className="h-9 bg-white border border-slate-200/60 rounded-xl font-semibold px-3.5 text-xs shadow-2xs"/>
                  </FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="warranty_expiry" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <ShieldCheck className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ວັນໝົດປະກັນ' : t('Warranty Expiry')}
                  </FormLabel>
                  <Popover open={warrantyDateOpen} onOpenChange={setWarrantyDateOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button type="button" variant={'outline'} className={cn('w-full h-9 pl-3.5 text-left font-semibold bg-white border border-slate-200/60 rounded-xl text-xs shadow-2xs', !field.value && 'text-muted-foreground')}>
                          {field.value ? format(field.value, 'dd/MM/yyyy') : <span>dd/mm/yyyy</span>}
                          <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                      <CalendarComponent mode="single" selected={field.value} onSelect={(date) => { field.onChange(date); setWarrantyDateOpen(false); }} initialFocus />
                    </PopoverContent>
                  </Popover>
                </FormItem>
              )} />
            </div>
          </div>

          {/* LOGISTICS & STORAGE */}
          <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3.5 hover:shadow-md transition-all duration-300">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100/80">
              <div className="size-8.5 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                <MapPin className="size-4 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                  {language === 'lo' ? 'ສະຖານທີ່ & ການເກັບຮັກສາ' : t('Logistics & Storage')}
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  {language === 'lo' ? 'ສະຖານທີ່ຈັດວາງ ແລະ ເກັບຮັກສາຊັບສິນ' : t('Where the asset is located')}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              <FormField control={form.control} name="location_name" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ສະຖານທີ່ເກັບຮັກສາ' : t('Storage Location')}
                  </FormLabel>
                  <FormControl>
                    <Input placeholder={language === 'lo' ? 'ປ້ອນສະຖານທີ່ເກັບຮັກສາ...' : t('Enter storage location...')} {...field} value={field.value ?? ''} className="h-9 bg-white border border-slate-200/60 rounded-xl font-semibold px-3.5 text-xs shadow-2xs" />
                  </FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="floor_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Layers className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ຊັ້ນ' : t('Floor Level')}
                  </FormLabel>
                  <Popover open={floorPopoverOpen} onOpenChange={setFloorPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")}>
                          <span className="truncate">{field.value ? floors.find(f => f.id === field.value)?.name : (language === 'lo' ? 'ເລືອກຊັ້ນ' : t('Select floor'))}</span>
                          <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາຊັ້ນ...' : t('Search floor...')} className="h-9 text-xs" />
                        <CommandList>
                          <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No floor found.</CommandEmpty>
                          <CommandGroup>
                            {floors.map(f => (
                              <CommandItem key={f.id} onSelect={() => { field.onChange(f.id); setFloorPopoverOpen(false); }} className="py-2 px-3.5 text-xs font-medium">
                                <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", f.id === field.value ? "opacity-100" : "opacity-0")} />
                                {f.name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </FormItem>
              )} />
              <FormField control={form.control} name="department_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <Briefcase className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ພະແນກ' : t('Department')}
                  </FormLabel>
                  <Popover open={departmentPopoverOpen} onOpenChange={setDepartmentPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-white border border-slate-200/60 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-semibold px-3.5 text-xs h-9 shadow-2xs transition-all", !field.value && "text-slate-400 font-normal")}>
                          <span className="truncate">{field.value ? departments.find(d => d.id === field.value)?.name : (language === 'lo' ? 'ເລືອກພະແນກ' : t('Select department'))}</span>
                          <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາພະແນກ...' : t('Search department...')} className="h-9 text-xs" />
                        <CommandList>
                          <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No department found.</CommandEmpty>
                          <CommandGroup>
                            {departments.map(d => (
                              <CommandItem key={d.id} onSelect={() => { field.onChange(d.id); setDepartmentPopoverOpen(false); }} className="py-2 px-3.5 text-xs font-medium">
                                <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", d.id === field.value ? "opacity-100" : "opacity-0")} />
                                {d.name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </FormItem>
              )} />
              
              <FormField control={form.control} name="location_details" render={({ field }) => (
                <FormItem className="md:col-span-3">
                  <FormLabel className="text-[10px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5 mb-1">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    {language === 'lo' ? 'ລາຍລະອຽດສະຖານທີ່' : t('Location Details')}
                  </FormLabel>
                  <FormControl>
                    <Textarea placeholder={language === 'lo' ? 'ໝາຍເຫດ ຊັ້ນວາງ, ກ່ອງ, ຫຼື ຫ້ອງສະເພາະ...' : t('Specific shelf, bin, or room notes...')} {...field} value={field.value ?? ''} className="min-h-[70px] bg-white border border-slate-200/60 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-colors py-2 px-3.5 text-xs shadow-2xs" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </div>

          {/* REMARKS & NOTES */}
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
                  <Textarea placeholder={language === 'lo' ? 'ຂໍ້ມູນເພີ່ມເຕີມກ່ຽວກັບຊັບສິນນີ້...' : t('Any additional information about this asset...')} className="min-h-[75px] resize-none bg-white border border-slate-200/60 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-all py-2.5 px-3.5 text-xs shadow-2xs" {...field} value={field.value ?? ''}/>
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
              disabled={form.formState.isSubmitting} 
              className="w-full sm:w-auto h-10 px-6 rounded-xl font-semibold text-sm text-white bg-primary hover:bg-primary/90 shadow-sm shadow-primary/25 transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              {form.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {language === 'lo' ? 'ບັນທຶກຊັບສິນ' : t('Save Changes')}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}
