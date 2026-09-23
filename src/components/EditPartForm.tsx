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
  Loader2,
  Save,
  Upload,
  Trash2,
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
  ShieldCheck,
  Briefcase,
  Clock,
  ChevronsUpDown,
  Check,
  ClipboardList,
  Boxes,
  User,
  FileText
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format, addMonths, isValid } from 'date-fns';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { useEffect, useState, useRef, useMemo } from 'react';
import type { Category, Group, Location, Type, Color, Project, Condition, Floor, Department, Uom, SparePart } from '@/types';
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
  item_name: z.string().min(2, 'Name must be at least 2 characters.'),
  asset_description: z.string().optional().or(z.literal('')),
  additional_information: z.string().optional().or(z.literal('')),
  image_url: z.string().url().optional().or(z.literal('')),
  category_id: z.string().optional(),
  type_id: z.string().optional(),
  color_id: z.string().optional(),
  owner: z.string().optional().or(z.literal('')),
  asset_po_number: z.string().optional().or(z.literal('')),
  purchase_value: z.coerce.number().optional(),
  original_currency: z.string().optional(),
  purchase_date: z.date().optional(),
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
  storage_size: z.string().optional().or(z.literal('')),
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
  condition: z.string().optional().or(z.literal('')),
  brand: z.string().optional().or(z.literal('')),
  vehicle_model: z.string().optional().or(z.literal('')),
  license_plate: z.string().optional().or(z.literal('')),
  engine_no: z.string().optional().or(z.literal('')),
  vin: z.string().optional().or(z.literal('')),
  year: z.coerce.number().optional(),
  mileage: z.coerce.number().optional(),
  opening_balance_quantity: z.coerce.number().optional(),
  opening_balance_value: z.coerce.number().optional(),
  unit_price_usd: z.coerce.number().optional(),
  recorded_by: z.string().optional().or(z.literal('')),
  record_date: z.date().optional(),
  uom_id: z.string().optional().or(z.literal('')),
  minimum_quantity: z.coerce.number().optional(),
});

type EditPartFormValues = z.infer<typeof formSchema>;

interface EditPartFormProps {
  part?: SparePart | null;
  onPartUpdated: () => void;
  tableName?: 'spare_parts' | 'inventory_parts' | 'asset_parts';
  onClose?: () => void;
}

export function EditPartForm({ part, onPartUpdated, tableName, onClose }: EditPartFormProps) {
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [colors, setColors] = useState<Color[]>([]);
  const [uoms, setUoms] = useState<Uom[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  
  const [purchaseDateOpen, setPurchaseDateOpen] = useState(false);
  const [receiveDateOpen, setReceiveDateOpen] = useState(false);
  const [warrantyDateOpen, setWarrantyDateOpen] = useState(false);
  const [recordDateOpen, setRecordDateOpen] = useState(false);
  
  const [categoryPopoverOpen, setCategoryPopoverOpen] = useState(false);
  const [groupPopoverOpen, setGroupPopoverOpen] = useState(false);
  const [projectPopoverOpen, setProjectPopoverOpen] = useState(false);
  const [colorPopoverOpen, setColorPopoverOpen] = useState(false);
  const [colorSearch, setColorSearch] = useState('');
  const [conditionPopoverOpen, setConditionPopoverOpen] = useState(false);
  const [floorPopoverOpen, setFloorPopoverOpen] = useState(false);
  const [departmentPopoverOpen, setDepartmentPopoverOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const getDefaultValues = (p?: SparePart | null): EditPartFormValues => {
    if (!p) {
      return {
        group_id: '',
        item_code: '',
        item_name: '',
        asset_description: '',
        additional_information: '',
        image_url: '',
        category_id: '',
        type_id: '',
        color_id: '',
        owner: '',
        asset_po_number: '',
        purchase_value: 0,
        original_currency: 'USD',
        purchase_date: undefined,
        receive_date: undefined,
        exchange_rate: 1,
        equivalent_in_usd: 0,
        warranty_period: 0,
        useful_life: undefined,
        cpu: '',
        gpu: '',
        operating_system: '',
        ram: '',
        screen_size: '',
        storage_size: '',
        size: '',
        notes: '',
        asset_name: '',
        serial_number: '',
        warranty_expiry: undefined,
        order_number: '',
        project_id: '',
        location_id: '',
        location_name: '',
        location_details: '',
        department_id: '',
        floor_id: '',
        status: '',
        condition: 'Good',
        brand: '',
        vehicle_model: '',
        license_plate: '',
        engine_no: '',
        vin: '',
        year: 0,
        mileage: 0,
        opening_balance_quantity: 0,
        opening_balance_value: 0,
        unit_price_usd: 0,
        recorded_by: '',
        record_date: undefined,
        uom_id: '',
        minimum_quantity: 0,
      };
    }
    return {
      group_id: p.group_id || '',
      item_code: p.item_code ?? '',
      item_name: p.item_name || '',
      asset_description: p.asset_description ?? '',
      additional_information: p.additional_information ?? '',
      image_url: p.image_url ?? '',
      category_id: p.category_id ?? p.groups?.category_id ?? '',
      type_id: p.type_id ?? '',
      color_id: p.color_id ?? '',
      owner: p.owner ?? '',
      asset_po_number: p.asset_po_number ?? '',
      purchase_value: p.purchase_value ?? 0,
      original_currency: p.original_currency ?? 'USD',
      purchase_date: p.purchase_date ? new Date(p.purchase_date) : undefined,
      receive_date: p.receive_date ? new Date(p.receive_date) : undefined,
      exchange_rate: p.exchange_rate ?? 1,
      equivalent_in_usd: p.equivalent_in_usd ?? 0,
      warranty_period: p.warranty_period ?? 0,
      useful_life: p.useful_life ?? p.groups?.useful_life,
      cpu: p.cpu ?? '',
      gpu: p.gpu ?? '',
      operating_system: p.operating_system ?? '',
      ram: p.ram ?? '',
      screen_size: p.screen_size ?? '',
      storage_size: p.storage_size ?? '',
      size: p.size ?? '',
      notes: p.notes ?? '',
      asset_name: p.asset_name ?? '',
      serial_number: p.serial_number ?? '',
      warranty_expiry: p.warranty_expiry ? new Date(p.warranty_expiry) : undefined,
      order_number: p.order_number ?? '',
      project_id: p.project_id ?? '',
      location_id: p.location_id ?? '',
      location_name: p.locations?.name ?? '',
      location_details: p.location_details ?? '',
      department_id: p.department_id ?? '',
      floor_id: p.floor_id ?? '',
      status: p.status ?? '',
      condition: p.condition || 'Good',
      brand: p.brand ?? '',
      vehicle_model: p.vehicle_model ?? '',
      license_plate: p.license_plate ?? '',
      engine_no: p.engine_no ?? '',
      vin: p.vin ?? '',
      year: p.year ?? 0,
      mileage: p.mileage ?? 0,
      opening_balance_quantity: p.opening_balance_quantity ?? 0,
      opening_balance_value: p.opening_balance_value ?? 0,
      unit_price_usd: p.unit_price_usd ?? 0,
      recorded_by: p.recorded_by ?? '',
      record_date: p.record_date ? new Date(p.record_date) : undefined,
      uom_id: p.uom_id ?? '',
      minimum_quantity: p.minimum_quantity ?? 0,
    };
  };

  const form = useForm<EditPartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(part),
  });

  const originalCurrency = form.watch('original_currency');
  const purchaseValueValue = form.watch('purchase_value');
  const exchangeRateValue = form.watch('exchange_rate');
  const watchedCategoryId = form.watch('category_id');
  const watchedReceiveDate = form.watch('receive_date');
  const watchedWarrantyPeriod = form.watch('warranty_period');
  const watchedGroupId = form.watch('group_id');

  useEffect(() => {
    if (watchedReceiveDate && watchedWarrantyPeriod !== undefined) {
      const period = Number(watchedWarrantyPeriod);
      const baseDate = new Date(watchedReceiveDate);
      if (isValid(baseDate) && period > 0) {
        const expiryDate = addMonths(baseDate, period);
        form.setValue('warranty_expiry', expiryDate, { shouldValidate: true });
      }
    }
  }, [watchedReceiveDate, watchedWarrantyPeriod, form]);

  useEffect(() => {
    const { isDirty: currencyDirty } = form.getFieldState('original_currency');
    const { isDirty: valueDirty } = form.getFieldState('purchase_value');
    const { isDirty: rateDirty } = form.getFieldState('exchange_rate');

    if (!currencyDirty && !valueDirty && !rateDirty) return;

    if (originalCurrency === 'USD') {
      form.setValue('equivalent_in_usd', purchaseValueValue || 0, { shouldDirty: true });
      form.setValue('exchange_rate', 1, { shouldDirty: true });
    } else if (purchaseValueValue && exchangeRateValue && exchangeRateValue > 0) {
      form.setValue('equivalent_in_usd', purchaseValueValue / exchangeRateValue, { shouldDirty: true });
    }
  }, [originalCurrency, purchaseValueValue, exchangeRateValue, form]);

  useEffect(() => {
    const fetchFormData = async () => {
      try {
        const moduleTag = tableName === 'asset_parts' ? 'asset_parts' : tableName === 'inventory_parts' ? 'inventory_parts' : 'spare_parts';
        const [catRes, grpRes, projRes, typeRes, colRes, locRes, depRes, condRes, floorRes, uomRes] = await Promise.all([
          supabase.from('categories').select('*').eq('module', moduleTag).order('name'),
          supabase.from('groups').select('*'),
          supabase.from('projects').select('*'),
          supabase.from('types').select('*').eq('category', 'A-TYPE'),
          supabase.from('colors').select('*'),
          supabase.from('locations').select('*'),
          supabase.from('departments').select('*'),
          supabase.from('conditions').select('*'),
          supabase.from('floors').select('*'),
          supabase.from('uom').select('*').order('name')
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
        setUoms(uomRes.data || []);
        
        const initialCatId = part?.category_id || part?.groups?.category_id;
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
  }, [part, watchedCategoryId, tableName]);

  const categoryType = useMemo(() => {
    const cat = allCategories.find(c => c.id === watchedCategoryId);
    const grp = allGroups.find(g => g.id === watchedGroupId);
    const combined = `${cat?.name || ''} ${grp?.name || ''} ${part?.item_name || ''}`.toLowerCase();
    
    if (combined.includes('ຄອມພິວເຕີ') || combined.includes('computer') || combined.includes('it') || combined.includes('laptop')) return 'computer';
    if (combined.includes('ພາຫະນະ') || combined.includes('vehicle') || combined.includes('car') || combined.includes('ລົດ')) return 'vehicle';
    return 'general';
  }, [watchedCategoryId, watchedGroupId, allCategories, allGroups, part]);

  const handleCategoryChange = (val: string) => {
    setFilteredGroups(allGroups.filter(g => g.category_id === val));
    form.setValue('group_id', '');
  };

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
      const filePath = `assets/${fileName}`;
      const { error: uploadError = null } = await supabase.storage.from('images').upload(filePath, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
      form.setValue('image_url', publicUrl, { shouldValidate: true });
      toast({ title: language === 'lo' ? 'ອັບໂຫລດຮູບສຳເລັດ' : 'Image uploaded successfully' });
    } catch (error) {
      toast({ title: 'Upload Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const toDateString = (date: Date | undefined) => {
    if (!date) return undefined;
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  async function onSubmit(values: EditPartFormValues) {
    setIsSubmitting(true);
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

      const isAsset = tableName === 'asset_parts';
      const isInventory = tableName === 'inventory_parts';
      const isSpareParts = tableName === 'spare_parts';

      const assetColumns = [
        'group_id', 'item_code', 'item_name', 'image_url', 'category_id', 'type_id', 
        'color_id', 'owner', 'asset_po_number', 'purchase_value', 'original_currency', 
        'purchase_date', 'receive_date', 'exchange_rate', 'equivalent_in_usd', 
        'warranty_period', 'useful_life', 'cpu', 'gpu', 'operating_system', 'ram', 
        'screen_size', 'storage_size', 'size', 'notes', 'asset_name', 'serial_number', 
        'warranty_expiry', 'order_number', 'project_id', 'location_id', 'location_details', 
        'department_id', 'floor_id', 'status', 'condition', 'brand', 'vehicle_model', 
        'license_plate', 'engine_no', 'vin', 'year', 'mileage', 'asset_description', 'additional_information'
      ];

      const inventoryColumns = [
        'item_name', 'item_code', 'image_url', 'group_id', 'category_id', 'location_id', 
        'project_id', 'notes', 'original_currency', 'exchange_rate', 'equivalent_in_usd',
        'opening_balance_quantity', 'opening_balance_value', 'unit_price_usd', 
        'recorded_by', 'record_date', 'uom_id', 'size', 'minimum_quantity', 'brand', 'asset_description', 'additional_information'
      ];

      const sparePartsColumns = [
        'item_name', 'item_code', 'image_url', 'group_id', 'category_id', 'location_id', 
        'project_id', 'notes', 'original_currency', 'exchange_rate', 'equivalent_in_usd',
        'opening_balance_quantity', 'opening_balance_value', 'unit_price_usd', 
        'recorded_by', 'record_date', 'uom_id', 'size', 'minimum_quantity', 'asset_description', 'additional_information'
      ];

      const allowedColumns = isAsset ? assetColumns : isInventory ? inventoryColumns : sparePartsColumns;

      const submissionValues: any = {};
      Object.keys(values).forEach(key => {
          if (key === 'location_name') return;
          if (!allowedColumns.includes(key)) return;

          let val = (values as any)[key];
          if (key === 'location_id') {
              val = finalLocationId;
          } else {
              if (['purchase_date', 'receive_date', 'warranty_expiry', 'record_date'].includes(key)) {
                  val = toDateString(val as Date);
              }
              if (['group_id', 'type_id', 'color_id', 'project_id', 'location_id', 'department_id', 'floor_id', 'category_id', 'uom_id'].includes(key)) {
                  val = val === '' || val === 'new' ? null : val;
              }
          }
          submissionValues[key] = val;
      });

      // Keep asset_name in sync with item_name
      if (isAsset) {
        submissionValues.asset_name = values.item_name;
      }

      if (!part?.id) {
        throw new Error('Missing record ID to update.');
      }

      const { error } = await supabase
        .from(tableName || 'asset_parts')
        .update(submissionValues)
        .eq('id', part.id);

      if (error) throw error;

      toast({ 
        title: language === 'lo' ? 'ສຳເລັດ' : 'Success', 
        description: language === 'lo' ? 'ປັບປຸງຂໍ້ມູນຮຽບຮ້ອຍແລ້ວ' : 'Record updated successfully!' 
      });
      onPartUpdated();
      if (onClose) onClose();
    } catch (err) {
      toast({ 
        title: language === 'lo' ? 'ເກີດຂໍ້ຜິດພາດ' : 'Error', 
        description: (err as Error).message, 
        variant: 'destructive' 
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const isAsset = tableName === 'asset_parts';
  const isInventory = tableName === 'inventory_parts';
  const isSpareParts = tableName === 'spare_parts';

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">

        {/* 1. IDENTITY & MEDIA CARD */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden transition-all">
          <div className="bg-gradient-to-r from-slate-50 to-white px-4 sm:px-5 py-2 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1 rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-500/10">
                <ImageIcon className="size-3.5" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                  {language === 'lo' ? 'ຂໍ້ມູນພື້ນຖານ & ສື່' : 'Identity & Media'}
                </h3>
                <p className="text-[10px] sm:text-[11px] text-slate-500 font-medium leading-tight mt-0.5">
                  {language === 'lo' ? 'ຮູບພາບ, ໂຄງການ, ໝວດໝູ່ ແລະ ລະຫັດຕິດຕາມ' : 'Visual preview, classification, and primary tracking tags'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-3 sm:p-3.5 space-y-2.5">
            {/* Asset Photo Upload Area */}
            {/* Photo Upload Section - Compact & Neat */}
            <div className="bg-slate-50/70 rounded-2xl border border-slate-200/70 shadow-2xs px-3.5 py-2">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <FormField control={form.control} name="image_url" render={({ field }) => (
                    <FormItem className="space-y-0 shrink-0">
                      <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" />
                      {field.value ? (
                        <div className="relative size-14 rounded-xl border-2 border-blue-200 bg-blue-50/20 overflow-hidden group shadow-2xs">
                          <img src={field.value} alt="Preview" className="h-full w-full object-cover" />
                          <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                            <button type="button" onClick={handleUploadClick} className="p-1 rounded-md bg-white/90 text-slate-700 hover:bg-white text-xs shadow-xs">
                              <Upload className="size-3" />
                            </button>
                            <button type="button" onClick={() => field.onChange('')} className="p-1 rounded-md bg-white/90 text-rose-600 hover:bg-white text-xs shadow-xs">
                              <Trash2 className="size-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          onClick={handleUploadClick}
                          className="size-14 rounded-xl border-2 border-dashed border-blue-200 hover:border-blue-400 bg-blue-50/30 hover:bg-blue-50/60 transition-all flex flex-col items-center justify-center text-center cursor-pointer group shadow-2xs"
                        >
                          <ImageIcon className="size-4 text-blue-400 group-hover:scale-110 transition-transform stroke-[1.8]" />
                          <span className="text-[9px] font-bold text-blue-600 mt-0.5">{language === 'lo' ? 'ເລືອກຮູບ' : 'Upload'}</span>
                        </div>
                      )}
                    </FormItem>
                  )} />

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold text-slate-800 tracking-tight">
                        {language === 'lo' ? 'ຮູບພາບປະຈຳຕົວຊັບສິນ' : 'Asset Photo'}
                      </h3>
                      <span className="text-[9.5px] text-slate-400 font-medium bg-white border border-slate-200/80 px-2 py-0.5 rounded-full">
                        JPG, PNG, WEBP &lt; 5MB
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {language === 'lo' ? 'ອັບໂຫລດຮູບພາບຊັບສິນເພື່ອຊ່ວຍໃຫ້ການກວດສອບງ່າຍຂຶ້ນ' : 'Upload asset image for easy identification'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                  <FormField control={form.control} name="image_url" render={({ field }) => (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleUploadClick}
                        disabled={isUploading}
                        className="h-8 px-3 rounded-xl border border-blue-200 bg-blue-50/30 text-blue-600 hover:bg-blue-50 hover:text-blue-700 font-bold text-xs shadow-2xs inline-flex items-center"
                      >
                        {isUploading ? (
                          <>
                            <Loader2 className="size-3.5 mr-1.5 animate-spin text-blue-600" />
                            {language === 'lo' ? 'ກຳລັງອັບ...' : 'Uploading...'}
                          </>
                        ) : (
                          <>
                            <Upload className="size-3.5 mr-1.5" />
                            {field.value 
                              ? (language === 'lo' ? 'ປ່ຽນຮູບໃໝ່' : 'Change Photo') 
                              : (language === 'lo' ? 'ອັບໂຫຼດຮູບພາບ' : 'Upload Photo')}
                          </>
                        )}
                      </Button>
                      {field.value && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => field.onChange('')}
                          className="h-8 px-2 rounded-xl text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold text-xs inline-flex items-center"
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

            {/* Classification & Project Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
              {/* Allocated Project */}
              <FormField control={form.control} name="project_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Briefcase className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ໂຄງການທີ່ຈັດສັນ' : 'Allocated Project'}
                  </FormLabel>
                  <Popover open={projectPopoverOpen} onOpenChange={setProjectPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          role="combobox"
                          className={cn(
                            "w-full justify-between bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl font-medium px-3.5 text-xs h-10 text-slate-800 transition-colors shadow-2xs",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          <span className="truncate">{field.value ? projects.find(p => p.id === field.value)?.name : (language === 'lo' ? 'ເລືອກໂຄງການ' : 'Select project')}</span>
                          <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາໂຄງການ...' : 'Search project...'} className="h-10 text-xs" />
                        <CommandList>
                          <CommandEmpty className="py-3 text-xs text-center text-slate-400">{language === 'lo' ? 'ບໍ່ພົບໂຄງການ' : 'No project found.'}</CommandEmpty>
                          <CommandGroup>
                            {projects.map(p => (
                              <CommandItem
                                key={p.id}
                                value={p.name}
                                onSelect={() => { field.onChange(p.id); setProjectPopoverOpen(false); }}
                                className="py-2.5 px-3 text-xs font-medium cursor-pointer"
                              >
                                <Check className={cn("mr-2 size-3.5 text-blue-600", p.id === field.value ? "opacity-100" : "opacity-0")} />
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

              {/* Category */}
              <FormField control={form.control} name="category_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Tag className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ໝວດໝູ່' : 'Category'}
                  </FormLabel>
                  <Popover open={categoryPopoverOpen} onOpenChange={setCategoryPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          role="combobox"
                          className={cn(
                            "w-full justify-between bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl font-medium px-3.5 text-xs h-10 text-slate-800 transition-colors shadow-sm",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          <span className="truncate">{field.value ? allCategories.find(c => c.id === field.value)?.name : (language === 'lo' ? 'ເລືອກໝວດໝູ່' : 'Select category')}</span>
                          <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາໝວດໝູ່...' : 'Search category...'} className="h-10 text-xs" />
                        <CommandList>
                          <CommandEmpty className="py-3 text-xs text-center text-slate-400">{language === 'lo' ? 'ບໍ່ພົບໝວດໝູ່' : 'No category found.'}</CommandEmpty>
                          <CommandGroup>
                            {allCategories.map(c => (
                              <CommandItem
                                key={c.id}
                                onSelect={() => { handleCategoryChange(c.id); field.onChange(c.id); setCategoryPopoverOpen(false); }}
                                className="py-2.5 px-3 text-xs font-medium cursor-pointer"
                              >
                                <Check className={cn("mr-2 size-3.5 text-blue-600", c.id === field.value ? "opacity-100" : "opacity-0")} />
                                <span className="font-semibold text-slate-700 mr-1.5">{c.code}</span> — {c.name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </FormItem>
              )} />

              {/* Group */}
              <FormField control={form.control} name="group_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Package className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ກຸ່ມ' : 'Group'}
                  </FormLabel>
                  <Popover open={groupPopoverOpen} onOpenChange={setGroupPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          role="combobox"
                          className={cn(
                            "w-full justify-between bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl font-medium px-3.5 text-xs h-10 text-slate-800 transition-colors shadow-sm",
                            !field.value && "text-muted-foreground"
                          )}
                          disabled={!watchedCategoryId}
                        >
                          <span className="truncate">
                            {field.value 
                              ? allGroups.find(g => g.id === field.value)?.name 
                              : (watchedCategoryId 
                                  ? (language === 'lo' ? 'ເລືອກກຸ່ມ' : 'Select group') 
                                  : (language === 'lo' ? 'ເລືອກໝວດໝູ່ກ່ອນ' : 'Pick category first'))}
                          </span>
                          <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາກຸ່ມ...' : 'Search group...'} className="h-10 text-xs" />
                        <CommandList>
                          <CommandEmpty className="py-3 text-xs text-center text-slate-400">{language === 'lo' ? 'ບໍ່ພົບກຸ່ມ' : 'No group found.'}</CommandEmpty>
                          <CommandGroup>
                            {filteredGroups.map(g => (
                              <CommandItem
                                key={g.id}
                                onSelect={() => { field.onChange(g.id); setGroupPopoverOpen(false); }}
                                className="py-2.5 px-3 text-xs font-medium cursor-pointer"
                              >
                                <Check className={cn("mr-2 size-3.5 text-blue-600", g.id === field.value ? "opacity-100" : "opacity-0")} />
                                <span className="font-semibold text-slate-700 mr-1.5">{g.code}</span> — {g.name}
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

            {/* Item Name & Tag ID Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <FormField control={form.control} name="item_name" render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Info className="size-3.5 text-blue-600" />
                    {isAsset 
                      ? (language === 'lo' ? 'ຊື່ຊັບສິນ *' : 'Asset Name *') 
                      : isInventory 
                      ? (language === 'lo' ? 'ຊື່ລາຍການສິນຄ້າ *' : 'Item Name *') 
                      : (language === 'lo' ? 'ຊື່ອາໄຫຼ່ *' : 'Part Name *')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      placeholder={isAsset ? "e.g. Toyota Fortuner, Dell XPS 15" : "e.g. Oil Filter, HDMI Cable"}
                      className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-bold px-3.5 text-xs shadow-2xs transition-all focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                    />
                  </FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="item_code" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Hash className="size-3.5 text-slate-400" />
                    {isAsset 
                      ? (language === 'lo' ? 'ລະຫັດຊັບສິນ (Tag ID)' : 'Asset Tag / ID') 
                      : (language === 'lo' ? 'ລະຫັດສິນຄ້າ / SKU' : 'Item Code / SKU')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      placeholder="e.g. CSE-A-VH-3-0001"
                      className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-mono font-bold px-3.5 text-xs shadow-2xs text-slate-800"
                    />
                  </FormControl>
                </FormItem>
              )} />
            </div>

            {/* Descriptions Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <FormField control={form.control} name="asset_description" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <FileText className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ລາຍລະອຽດຊັບສິນ' : 'Asset Description'}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      placeholder={language === 'lo' ? 'ລາຍລະອຽດ ຫຼື ຄຳອະທິບາຍ...' : 'e.g. White luxury SUV 4WD'}
                      className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs"
                    />
                  </FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="additional_information" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Info className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ຂໍ້ມູນເພີ່ມເຕີມ' : 'Additional Information'}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      placeholder={language === 'lo' ? 'ຂໍ້ມູນອື່ນໆ ຕົວຢ່າງ: ມາພ້ອມກະເປົາ ແລະ ອຸປະກອນ' : 'e.g. Sent with spare tire and dashcam'}
                      className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs"
                    />
                  </FormControl>
                </FormItem>
              )} />
            </div>

            {/* Serial, Color, Condition Row */}
            {isAsset && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-0">
                {/* Serial Number */}
                <FormField control={form.control} name="serial_number" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Hash className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ເລກຊິຣຽວ (S/N)' : 'Serial Number (S/N)'}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ''}
                        placeholder="S/N"
                        className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs"
                      />
                    </FormControl>
                  </FormItem>
                )} />

                {/* Color */}
                <FormField control={form.control} name="color_id" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Palette className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ສີ' : 'Color'}
                    </FormLabel>
                    <Popover open={colorPopoverOpen} onOpenChange={(open) => { setColorPopoverOpen(open); if (!open) setColorSearch(''); }}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            className={cn(
                              "w-full justify-between bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl font-medium px-3.5 text-xs h-10 text-slate-800 transition-colors shadow-2xs",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            <span className="truncate">{field.value ? colors.find(c => c.id === field.value)?.name : (language === 'lo' ? 'ເລືອກສີ' : 'Select color')}</span>
                            <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາສີ...' : 'Search color...'} className="h-10 text-xs" value={colorSearch} onValueChange={setColorSearch} />
                          <CommandList>
                            <CommandEmpty className="py-3 px-4 text-xs text-muted-foreground flex flex-col gap-2">
                              <span className="text-center block">{language === 'lo' ? 'ບໍ່ພົບສີ' : 'No color found.'}</span>
                              {colorSearch.trim() && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="w-full text-xs h-8 rounded-lg font-bold"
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
                                  }}
                                >
                                  + {language === 'lo' ? 'ເພີ່ມ' : 'Add'} "{colorSearch.trim()}"
                                </Button>
                              )}
                            </CommandEmpty>
                            <CommandGroup>
                              {colors.map(c => (
                                <CommandItem
                                  key={c.id}
                                  value={c.name}
                                  onSelect={() => { field.onChange(c.id); setColorPopoverOpen(false); }}
                                  className="py-2.5 px-3 text-xs font-medium cursor-pointer"
                                >
                                  <Check className={cn("mr-2 size-3.5 text-blue-600", c.id === field.value ? "opacity-100" : "opacity-0")} />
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

                {/* Condition (3 states: Good, Old, Broken) */}
                <FormField control={form.control} name="condition" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <CheckCircle2 className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ສະພາບ' : 'Condition'}
                    </FormLabel>
                    <Popover open={conditionPopoverOpen} onOpenChange={setConditionPopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            className="w-full justify-between bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl font-medium px-3.5 text-xs h-10 text-slate-800 transition-colors shadow-2xs"
                          >
                            <span className="flex items-center gap-2">
                              <span className={cn(
                                "size-2.5 rounded-full",
                                field.value === 'Good' ? "bg-emerald-500 ring-2 ring-emerald-500/20" :
                                field.value === 'Old' ? "bg-amber-500 ring-2 ring-amber-500/20" :
                                "bg-rose-500 ring-2 ring-rose-500/20"
                              )} />
                              <span className="font-bold">
                                {field.value === 'Good' 
                                  ? (language === 'lo' ? 'ດີ (Good)' : 'Good')
                                  : field.value === 'Old'
                                  ? (language === 'lo' ? 'ເກົ່າ (Old)' : 'Old')
                                  : (language === 'lo' ? 'ຊຳລຸດ (Broken)' : 'Broken')}
                              </span>
                            </span>
                            <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-1.5 border border-slate-100 shadow-xl rounded-2xl overflow-hidden" portal={false}>
                        <div className="space-y-1">
                          {[
                            { name: 'Good', labelLo: 'ດີ (Good)', descLo: 'ພ້ອມໃຊ້ງານ / ສະພາບດີ', descEn: 'Ready to Deploy / Normal wear', color: 'bg-emerald-500' },
                            { name: 'Old', labelLo: 'ເກົ່າ (Old)', descLo: 'ມີຮ່ອງຮອຍການໃຊ້ງານ / ຍັງໃຊ້ໄດ້', descEn: 'Aged / Functional wear', color: 'bg-amber-500' },
                            { name: 'Broken', labelLo: 'ຊຳລຸດ (Broken)', descLo: 'ເພ / ຕ້ອງການສ້ອມແປງ', descEn: 'Damaged / Needs repair', color: 'bg-rose-500' },
                          ].map(c => (
                            <div
                              key={c.name}
                              onClick={() => {
                                field.onChange(c.name);
                                setConditionPopoverOpen(false);
                              }}
                              className={cn(
                                "flex items-center justify-between py-2.5 px-3 rounded-xl cursor-pointer transition-colors",
                                field.value === c.name ? "bg-blue-50/80 text-blue-700 font-bold" : "text-slate-700 hover:bg-slate-50"
                              )}
                            >
                              <div className="flex items-center gap-2.5">
                                <span className={cn("size-2.5 rounded-full shrink-0", c.color)} />
                                <div className="flex flex-col">
                                  <span className="text-xs font-bold leading-tight">{language === 'lo' ? c.labelLo : c.name}</span>
                                  <span className="text-[10px] text-slate-400 font-normal leading-tight mt-0.5">
                                    {language === 'lo' ? c.descLo : c.descEn}
                                  </span>
                                </div>
                              </div>
                              {field.value === c.name && (
                                <Check className="size-4 text-blue-600 shrink-0" />
                              )}
                            </div>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </FormItem>
                )} />
              </div>
            )}
          </div>
        </div>

        {/* 2. IT HARDWARE SPECIFICATIONS (If Computer Category) */}
        {categoryType === 'computer' && (
          <div className="bg-white rounded-2xl border border-violet-200/80 shadow-sm overflow-hidden transition-all">
            <div className="bg-gradient-to-r from-violet-50/50 to-white px-4 sm:px-5 py-2.5 border-b border-violet-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-violet-100 text-violet-700 ring-1 ring-violet-500/10">
                  <Cpu className="size-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                    {language === 'lo' ? 'ຂໍ້ມູນຮາດແວ & ຄອມພິວເຕີ' : 'Computer & IT Hardware Specifications'}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 font-medium leading-tight mt-0.5">
                    {language === 'lo' ? 'ໜ່ວຍປະມວນຜົນ, ໜ່ວຍຄວາມຈຳ, ຄວາມຈຸ ແລະ ລະບົບປະຕິບັດການ' : 'Processor, memory, storage, and system environment'}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <FormField control={form.control} name="cpu" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700">CPU / Processor</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. Intel Core i7-13700H" className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs" /></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="ram" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700">RAM / Memory</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. 16GB DDR5" className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs" /></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="storage_size" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700">Storage / SSD</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. 512GB NVMe" className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs" /></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="gpu" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700">Graphics / GPU</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. RTX 4060 8GB" className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs" /></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="screen_size" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700">Display Size</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. 15.6 inch FHD" className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs" /></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="operating_system" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700">OS Environment</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. Windows 11 Pro" className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs" /></FormControl>
                </FormItem>
              )} />
            </div>
          </div>
        )}

        {/* 4. INVENTORY CONTROLS CARD (For Inventory & Spare Parts) */}
        {(isInventory || isSpareParts) && (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden transition-all">
            <div className="bg-gradient-to-r from-slate-50 to-white px-4 sm:px-5 py-2.5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-teal-50 text-teal-600 ring-1 ring-teal-500/10">
                  <ClipboardList className="size-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                    {language === 'lo' ? 'ການຄວບຄຸມສາງສິນຄ້າ' : 'Inventory Configuration'}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 font-medium leading-tight mt-0.5">
                    {language === 'lo' ? 'ຈຳນວນເລີ່ມຕົ້ນ, ເກນເຕືອນ ແລະ ຫົວໜ່ວຍວັດແທກ' : 'Opening balance, stock threshold, and measurement units'}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <FormField control={form.control} name="opening_balance_quantity" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"><Hash className="size-3.5 text-slate-400" />{language === 'lo' ? 'ຈຳນວນເລີ່ມຕົ້ນ' : 'Opening Quantity'}</FormLabel>
                  <FormControl><Input type="number" {...field} className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-bold px-3.5 text-xs shadow-2xs"/></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="opening_balance_value" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"><Banknote className="size-3.5 text-slate-400" />{language === 'lo' ? 'ມູນຄ່າເລີ່ມຕົ້ນ' : 'Opening Value'}</FormLabel>
                  <FormControl><Input type="text" value={formatWithCommas(field.value)} onChange={(e) => { const val = e.target.value.replace(/,/g, ''); if (val === '' || /^\d*\.?\d*$/.test(val)) field.onChange(val); }} className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-bold px-3.5 text-xs shadow-2xs"/></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="unit_price_usd" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"><Banknote className="size-3.5 text-emerald-600" />{language === 'lo' ? 'ລາຄາຕໍ່ໜ່ວຍ (USD)' : 'Unit Cost (USD)'}</FormLabel>
                  <FormControl><Input type="number" step="0.01" {...field} className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-bold px-3.5 text-xs shadow-2xs"/></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="minimum_quantity" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-amber-500" />{language === 'lo' ? 'ເກນເຕືອນສະຕັອກຕ່ຳ' : 'Reorder Threshold'}</FormLabel>
                  <FormControl><Input type="number" {...field} placeholder="Alert when below..." className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs"/></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="uom_id" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"><Boxes className="size-3.5 text-slate-400" />{language === 'lo' ? 'ຫົວໜ່ວຍວັດແທກ (UoM)' : 'Unit of Measure'}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || ''}>
                    <FormControl><SelectTrigger className="h-10 bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs"><SelectValue placeholder={language === 'lo' ? 'ເລືອກຫົວໜ່ວຍ' : 'Select UoM'} /></SelectTrigger></FormControl>
                    <SelectContent className="rounded-xl border border-slate-100 shadow-xl">{uoms.map(u => <SelectItem key={u.id} value={u.id} className="text-xs py-2 cursor-pointer">{u.name}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />

              <FormField control={form.control} name="recorded_by" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"><User className="size-3.5 text-slate-400" />{language === 'lo' ? 'ບັນທຶກໂດຍ' : 'Recorded By'}</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs"/></FormControl>
                </FormItem>
              )} />
            </div>
          </div>
        )}

        {/* 5. FINANCE & LIFECYCLE CARD */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden transition-all">
          <div className="bg-gradient-to-r from-slate-50 to-white px-4 sm:px-5 py-2.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-emerald-500/10">
                <Banknote className="size-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                  {language === 'lo' ? 'ຂໍ້ມູນການເງິນ & ອາຍຸການໃຊ້ງານ' : 'Finance & Lifecycle'}
                </h3>
                <p className="text-[10px] sm:text-[11px] text-slate-500 font-medium leading-tight mt-0.5">
                  {language === 'lo' ? 'ຕົ້ນທຶນການຈັດຊື້, ສະກຸນເງິນ, ອັດຕາແລກປ່ຽນ ແລະ ໄລຍະຮັບປະກັນ' : 'Acquisition cost, currencies, depreciation period, and warranty'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Currency + Cost Input Group */}
            <div className="sm:col-span-2 lg:col-span-1">
              <FormLabel className="text-xs font-semibold text-slate-700 mb-1.5 block">
                {language === 'lo' ? 'ມູນຄ່າຈັດຊື້' : 'Acquisition Cost'}
              </FormLabel>
              <div className="flex items-center shadow-2xs">
                <FormField control={form.control} name="original_currency" render={({ field }) => (
                  <FormItem className="w-24 shrink-0 m-0">
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="rounded-r-none border-r-0 h-10 bg-slate-100/70 border-slate-200 rounded-l-xl font-bold px-3 text-xs text-slate-800">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl border border-slate-100 shadow-xl">
                        <SelectItem value="USD" className="text-xs font-bold">USD ($)</SelectItem>
                        <SelectItem value="LAK" className="text-xs font-bold">LAK (₭)</SelectItem>
                        <SelectItem value="THB" className="text-xs font-bold">THB (฿)</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />

                <FormField control={form.control} name="purchase_value" render={({ field }) => (
                  <FormItem className="flex-1 m-0">
                    <FormControl>
                      <Input
                        type="text"
                        value={formatWithCommas(field.value)}
                        onChange={(e) => { const val = e.target.value.replace(/,/g, ''); if (val === '' || /^\d*\.?\d*$/.test(val)) field.onChange(val); }}
                        placeholder="0.00"
                        className="rounded-l-none h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-r-xl font-bold px-3.5 text-xs text-slate-900"
                      />
                    </FormControl>
                  </FormItem>
                )} />
              </div>
            </div>

            {/* Exchange Rate (When not USD) */}
            {originalCurrency !== 'USD' && (
              <FormField control={form.control} name="exchange_rate" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700">
                    {language === 'lo' ? 'ອັດຕາແລກປ່ຽນ (ຕໍ່ 1 USD)' : 'Exchange Rate'}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={formatWithCommas(field.value)}
                      onChange={(e) => { const val = e.target.value.replace(/,/g, ''); if (val === '' || /^\d*\.?\d*$/.test(val)) field.onChange(val); }}
                      className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-bold px-3.5 text-xs shadow-2xs text-slate-800"
                    />
                  </FormControl>
                </FormItem>
              )} />
            )}

            {/* USD Equivalent Readonly */}
            <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold text-slate-700">
                  {language === 'lo' ? 'ມູນຄ່າທຽບເທົ່າ (USD)' : 'Cost in USD'}
                </FormLabel>
                <FormControl>
                  <div className="h-10 bg-blue-50/60 border border-blue-200/80 rounded-xl font-black px-3.5 text-xs text-blue-700 flex items-center justify-between shadow-inner">
                    <span>${formatWithCommas(field.value ? Number(field.value).toFixed(2) : '0.00')}</span>
                    <span className="text-[10px] text-blue-500 font-semibold uppercase">Auto USD</span>
                  </div>
                </FormControl>
              </FormItem>
            )} />

            {/* Purchase Date */}
            <FormField control={form.control} name="purchase_date" render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel className="text-xs font-semibold text-slate-700">
                  {language === 'lo' ? 'ວັນທີຈັດຊື້' : 'Purchase Date'}
                </FormLabel>
                <Popover open={purchaseDateOpen} onOpenChange={setPurchaseDateOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          'w-full h-10 pl-3.5 text-left font-medium bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl text-xs shadow-2xs transition-colors',
                          !field.value && 'text-muted-foreground'
                        )}
                      >
                        {field.value ? format(field.value, 'yyyy-MM-dd') : <span>{language === 'lo' ? 'ເລືອກວັນທີ' : 'Pick a date'}</span>}
                        <CalendarIcon className="ml-auto size-4 opacity-50 text-slate-500" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border border-slate-100 shadow-xl rounded-2xl overflow-hidden" align="start" portal={false}>
                    <CalendarComponent mode="single" selected={field.value} onSelect={(d) => { if (d) field.onChange(d); setPurchaseDateOpen(false); }} initialFocus />
                  </PopoverContent>
                </Popover>
              </FormItem>
            )} />

            {/* Receive Date */}
            <FormField control={form.control} name="receive_date" render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel className="text-xs font-semibold text-slate-700">
                  {language === 'lo' ? 'ວັນທີຮັບຊັບສິນ' : 'Receive Date'}
                </FormLabel>
                <Popover open={receiveDateOpen} onOpenChange={setReceiveDateOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          'w-full h-10 pl-3.5 text-left font-medium bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl text-xs shadow-2xs transition-colors',
                          !field.value && 'text-muted-foreground'
                        )}
                      >
                        {field.value ? format(field.value, 'yyyy-MM-dd') : <span>{language === 'lo' ? 'ເລືອກວັນທີ' : 'Pick a date'}</span>}
                        <CalendarIcon className="ml-auto size-4 opacity-50 text-slate-500" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border border-slate-100 shadow-xl rounded-2xl overflow-hidden" align="start" portal={false}>
                    <CalendarComponent mode="single" selected={field.value} onSelect={(date) => { field.onChange(date); setReceiveDateOpen(false); }} initialFocus />
                  </PopoverContent>
                </Popover>
              </FormItem>
            )} />

            {/* Service Life */}
            <FormField control={form.control} name="useful_life" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Clock className="size-3.5 text-slate-400" />
                  {language === 'lo' ? 'ອາຍຸການໃຊ້ງານ (ປີ)' : 'Service Life (Yrs)'}
                </FormLabel>
                <FormControl>
                  <Input type="number" {...field} value={field.value ?? ''} placeholder="e.g. 5" className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-bold px-3.5 text-xs shadow-2xs" />
                </FormControl>
              </FormItem>
            )} />

            {/* Warranty Period */}
            <FormField control={form.control} name="warranty_period" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold text-slate-700">
                  {language === 'lo' ? 'ໄລຍະຮັບປະກັນ (ເດືອນ)' : 'Warranty (Months)'}
                </FormLabel>
                <FormControl>
                  <Input type="number" {...field} value={field.value ?? ''} placeholder="e.g. 12" className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-bold px-3.5 text-xs shadow-2xs" />
                </FormControl>
              </FormItem>
            )} />

            {/* Warranty Expiry */}
            <FormField control={form.control} name="warranty_expiry" render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel className="text-xs font-semibold text-slate-700">
                  {language === 'lo' ? 'ວັນທີໝົດປະກັນ' : 'Warranty Expiry'}
                </FormLabel>
                <Popover open={warrantyDateOpen} onOpenChange={setWarrantyDateOpen}>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          'w-full h-10 pl-3.5 text-left font-medium bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl text-xs shadow-2xs transition-colors',
                          !field.value && 'text-muted-foreground'
                        )}
                      >
                        {field.value ? format(field.value, 'yyyy-MM-dd') : <span>{language === 'lo' ? 'ບໍ່ມີຂໍ້ມູນ' : 'None'}</span>}
                        <CalendarIcon className="ml-auto size-4 opacity-50 text-slate-500" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border border-slate-100 shadow-xl rounded-2xl overflow-hidden" align="start" portal={false}>
                    <CalendarComponent mode="single" selected={field.value} onSelect={(date) => { field.onChange(date); setWarrantyDateOpen(false); }} initialFocus />
                  </PopoverContent>
                </Popover>
              </FormItem>
            )} />
          </div>
        </div>

        {/* 6. LOGISTICS & STORAGE CARD (For Assets) */}
        {isAsset && (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden transition-all">
            <div className="bg-gradient-to-r from-slate-50 to-white px-4 sm:px-5 py-2.5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-500/10">
                  <MapPin className="size-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                    {language === 'lo' ? 'ສະຖານທີ່ & ພະແນກ' : 'Logistics & Assignment'}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 font-medium leading-tight mt-0.5">
                    {language === 'lo' ? 'ສາຂາຈັດວາງ, ພະແນກທີ່ຮັບຜິດຊອບ ແລະ ຊັ້ນອາຄານ' : 'Storage branch, assigned department, and facility level'}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Storage Location Input */}
              <FormField control={form.control} name="location_name" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ສະຖານທີ່ / ສາຂາ' : 'Storage Location'}
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder={language === 'lo' ? 'ຕົວຢ່າງ: ສາງໃຫຍ່, ຫ້ອງການ CSE' : 'e.g. Head Office, Warehouse A'}
                      {...field}
                      value={field.value ?? ''}
                      className="h-10 bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium px-3.5 text-xs shadow-2xs"
                    />
                  </FormControl>
                </FormItem>
              )} />

              {/* Department */}
              <FormField control={form.control} name="department_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Briefcase className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ພະແນກ' : 'Department'}
                  </FormLabel>
                  <Popover open={departmentPopoverOpen} onOpenChange={setDepartmentPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          role="combobox"
                          className={cn(
                            "w-full justify-between bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl font-medium px-3.5 text-xs h-10 text-slate-800 transition-colors shadow-2xs",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          <span className="truncate">{field.value ? departments.find(d => d.id === field.value)?.name : (language === 'lo' ? 'ເລືອກພະແນກ' : 'Select department')}</span>
                          <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາພະແນກ...' : 'Search department...'} className="h-10 text-xs" />
                        <CommandList>
                          <CommandEmpty className="py-3 text-xs text-center text-slate-400">{language === 'lo' ? 'ບໍ່ພົບພະແນກ' : 'No department found.'}</CommandEmpty>
                          <CommandGroup>
                            {departments.map(d => (
                              <CommandItem
                                key={d.id}
                                value={d.name}
                                onSelect={() => { field.onChange(d.id); setDepartmentPopoverOpen(false); }}
                                className="py-2.5 px-3 text-xs font-medium cursor-pointer"
                              >
                                <Check className={cn("mr-2 size-3.5 text-blue-600", d.id === field.value ? "opacity-100" : "opacity-0")} />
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

              {/* Floor Level */}
              <FormField control={form.control} name="floor_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Layers className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ລະດັບຊັ້ນ' : 'Floor Level'}
                  </FormLabel>
                  <Popover open={floorPopoverOpen} onOpenChange={setFloorPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          role="combobox"
                          className={cn(
                            "w-full justify-between bg-slate-50/60 hover:bg-slate-50 border-slate-200 rounded-xl font-medium px-3.5 text-xs h-10 text-slate-800 transition-colors shadow-2xs",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          <span className="truncate">{field.value ? floors.find(f => f.id === field.value)?.name : (language === 'lo' ? 'ເລືອກຊັ້ນ' : 'Select floor')}</span>
                          <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder={language === 'lo' ? 'ຄົ້ນຫາຊັ້ນ...' : 'Search floor...'} className="h-10 text-xs" />
                        <CommandList>
                          <CommandEmpty className="py-3 text-xs text-center text-slate-400">{language === 'lo' ? 'ບໍ່ພົບຊັ້ນ' : 'No floor found.'}</CommandEmpty>
                          <CommandGroup>
                            {floors.map(f => (
                              <CommandItem
                                key={f.id}
                                value={f.name}
                                onSelect={() => { field.onChange(f.id); setFloorPopoverOpen(false); }}
                                className="py-2.5 px-3 text-xs font-medium cursor-pointer"
                              >
                                <Check className={cn("mr-2 size-3.5 text-blue-600", f.id === field.value ? "opacity-100" : "opacity-0")} />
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
              
              {/* Location Details / Shelf / Room Notes */}
              <FormField control={form.control} name="location_details" render={({ field }) => (
                <FormItem className="sm:col-span-2 lg:col-span-3">
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ລາຍລະອຽດຫ້ອງ / ບ່ອນຈັດວາງ' : 'Location Details / Specific Room'}
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={language === 'lo' ? 'ລະບຸຫ້ອງ, ຊັ້ນວາງ ຫຼື ຕູ້ເກັບ...' : 'Specific shelf, cabinet, or room details...'}
                      {...field}
                      value={field.value ?? ''}
                      className="min-h-[52px] bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium focus:ring-4 focus:ring-blue-500/10 py-2 px-3 text-xs shadow-2xs"
                    />
                  </FormControl>
                </FormItem>
              )} />
            </div>
          </div>
        )}

        {/* 7. REMARKS & NOTES */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden transition-all">
          <div className="bg-gradient-to-r from-slate-50 to-white px-4 sm:px-5 py-2.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-slate-100 text-slate-600 ring-1 ring-slate-500/10">
                <MessageSquare className="size-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                  {language === 'lo' ? 'ໝາຍເຫດ & ບັນທຶກການບໍລິຫານ' : 'Remarks & Administrative Notes'}
                </h3>
                <p className="text-[10px] sm:text-[11px] text-slate-500 font-medium leading-tight mt-0.5">
                  {language === 'lo' ? 'ບັນທຶກເພີ່ມເຕີມສຳລັບຜູ້ດູແລລະບົບ' : 'Additional context or internal operational comments'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-3.5 sm:p-4">
            <FormField control={form.control} name="notes" render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Textarea
                    placeholder={language === 'lo' ? 'ຂຽນໝາຍເຫດເພີ່ມເຕີມກ່ຽວກັບຊັບສິນນີ້...' : 'Any additional notes, maintenance instructions, or history...'}
                    className="min-h-[60px] resize-none bg-slate-50/60 focus:bg-white border-slate-200 rounded-xl font-medium focus:ring-4 focus:ring-blue-500/10 py-2.5 px-3 text-xs shadow-2xs"
                    {...field}
                    value={field.value ?? ''}
                  />
                </FormControl>
              </FormItem>
            )} />
          </div>
        </div>

        {/* FOOTER ACTIONS */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 pb-1 border-t border-slate-200/60">
          <div className="text-xs text-slate-400 font-medium hidden sm:block">
            {language === 'lo' ? 'ກວດສອບຂໍ້ມູນກ່ອນກົດບັນທຶກ' : 'Review details before committing changes'}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {onClose && (
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isSubmitting}
                className="w-full sm:w-auto h-10 px-5 rounded-xl border-slate-200 font-semibold text-xs text-slate-600 hover:bg-slate-50 shadow-2xs"
              >
                {language === 'lo' ? 'ຍົກເລີກ' : 'Cancel'}
              </Button>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto min-w-[180px] h-10 px-6 rounded-xl font-bold text-xs bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{language === 'lo' ? 'ກຳລັງບັນທຶກ...' : 'Saving Changes...'}</span>
                </>
              ) : (
                <>
                  <Save className="size-4" />
                  <span>{language === 'lo' ? 'ບັນທຶກການປ່ຽນແປງ' : 'Save Changes'}</span>
                </>
              )}
            </Button>
          </div>
        </div>

      </form>
    </Form>
  );
}
