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
  Check,
  ClipboardList,
  Boxes,
  ExternalLink,
  User
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format, addMonths, isValid } from 'date-fns';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import type { SparePart, Category, Group, Location, Type, Color, Project, Condition, Floor, Department, Uom } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';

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
  image_url: z.string().url().optional().or(z.literal('')),
  category_id: z.string().optional(),
  type_id: z.string().optional(),
  color_id: z.string().optional(),
  owner: z.string().optional().or(z.literal('')),
  asset_po_number: z.string().optional().or(z.literal('')),
  purchase_value: z.coerce.number().optional(),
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
  storage_size: z.string().optional().or(z.literal('')),
  size: z.string().optional(),
  notes: z.string().optional().or(z.literal('')),
  asset_name: z.string().optional().or(z.literal('')),
  serial_number: z.string().optional().or(z.literal('')),
  warranty_expiry: z.date().optional(),
  order_number: z.string().optional().or(z.literal('')),
  project_id: z.string().optional(),
  location_id: z.string().optional(),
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
  // Inventory Specific
  opening_balance_quantity: z.coerce.number().optional(),
  opening_balance_value: z.coerce.number().optional(),
  unit_price_usd: z.coerce.number().optional(),
  recorded_by: z.string().optional().or(z.literal('')),
  record_date: z.date().optional(),
  uom_id: z.string().optional().or(z.literal('')),
});

type EditPartFormValues = z.infer<typeof formSchema>;

interface EditPartFormProps {
  part: SparePart;
  onPartUpdated: () => void;
  tableName: 'spare_parts' | 'inventory_parts' | 'asset_parts';
}

export function EditPartForm({ part, onPartUpdated, tableName }: EditPartFormProps) {
  const { toast } = useToast();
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
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receiveDateOpen, setReceiveDateOpen] = useState(false);
  const [warrantyDateOpen, setWarrantyDateOpen] = useState(false);
  const [recordDateOpen, setRecordDateOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [categoryPopoverOpen, setCategoryPopoverOpen] = useState(false);
  const [groupPopoverOpen, setGroupPopoverOpen] = useState(false);
  const [projectPopoverOpen, setProjectPopoverOpen] = useState(false);
  const [typePopoverOpen, setTypePopoverOpen] = useState(false);
  const [colorPopoverOpen, setColorPopoverOpen] = useState(false);
  const [conditionPopoverOpen, setConditionPopoverOpen] = useState(false);
  const [locationPopoverOpen, setLocationPopoverOpen] = useState(false);
  const [floorPopoverOpen, setFloorPopoverOpen] = useState(false);
  const [departmentPopoverOpen, setDepartmentPopoverOpen] = useState(false);

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-2xl overflow-hidden";

  const getDefaultValues = (part: SparePart): EditPartFormValues => {
    return {
      group_id: part.group_id || '',
      item_code: part.item_code ?? '',
      item_name: part.item_name || '',
      image_url: part.image_url ?? '',
      category_id: part.category_id ?? part.groups?.category_id ?? '',
      type_id: part.type_id ?? '',
      color_id: part.color_id ?? '',
      owner: part.owner ?? '',
      asset_po_number: part.asset_po_number ?? '',
      purchase_value: part.purchase_value ?? 0,
      original_currency: part.original_currency ?? 'USD',
      receive_date: part.receive_date ? new Date(part.receive_date) : undefined,
      exchange_rate: part.exchange_rate ?? 1,
      equivalent_in_usd: part.equivalent_in_usd ?? 0,
      warranty_period: part.warranty_period ?? 0,
      useful_life: part.useful_life ?? part.groups?.useful_life,
      cpu: part.cpu ?? '',
      gpu: part.gpu ?? '',
      operating_system: part.operating_system ?? '',
      ram: part.ram ?? '',
      screen_size: part.screen_size ?? '',
      storage_size: part.storage_size ?? '',
      size: part.size ?? '',
      notes: part.notes ?? '',
      asset_name: part.asset_name ?? '',
      serial_number: part.serial_number ?? '',
      warranty_expiry: part.warranty_expiry ? new Date(part.warranty_expiry) : undefined,
      order_number: part.order_number ?? '',
      project_id: part.project_id ?? '',
      location_id: part.location_id ?? '',
      location_details: part.location_details ?? '',
      department_id: part.department_id ?? '',
      floor_id: part.floor_id ?? '',
      status: part.status ?? '',
      condition: part.condition ?? '',
      brand: part.brand ?? '',
      vehicle_model: part.vehicle_model ?? '',
      license_plate: part.license_plate ?? '',
      engine_no: part.engine_no ?? '',
      vin: part.vin ?? '',
      year: part.year ?? 0,
      mileage: part.mileage ?? 0,
      // Inventory specific
      opening_balance_quantity: part.opening_balance_quantity ?? 0,
      opening_balance_value: part.opening_balance_value ?? 0,
      unit_price_usd: part.unit_price_usd ?? 0,
      recorded_by: part.recorded_by ?? '',
      record_date: part.record_date ? new Date(part.record_date) : undefined,
      uom_id: part.uom_id ?? '',
    };
  };

  const form = useForm<EditPartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(part),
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
    if (watchedGroupId && (isGroupDirty || !part)) {
      const selectedGroup = allGroups.find(g => g.id === watchedGroupId);
      if (selectedGroup?.useful_life !== undefined && selectedGroup.useful_life !== null) {
        form.setValue('useful_life', selectedGroup.useful_life, { shouldValidate: true });
      }
    }
  }, [watchedGroupId, allGroups, form, part]);

  const categoryType = useMemo(() => {
    const cat = allCategories.find(c => c.id === watchedCategoryId);
    if (!cat) return 'general';
    const name = cat.name.toLowerCase();
    if (name.includes('ຄອມພິວເຕີ') || name.includes('computer') || name.includes('it') || name.includes('laptop')) return 'computer';
    if (name.includes('ພາຫະນະ') || name.includes('vehicle') || name.includes('car')) return 'vehicle';
    return 'general';
  }, [watchedCategoryId, allCategories]);

  useEffect(() => {
    const isSourceDirty = 
      form.getFieldState('purchase_value').isDirty || 
      form.getFieldState('exchange_rate').isDirty || 
      form.getFieldState('original_currency').isDirty;

    if (!isSourceDirty) return;

    if (originalCurrency === 'USD') {
      form.setValue('equivalent_in_usd', purchaseValue || 0, { shouldDirty: true });
      form.setValue('exchange_rate', 1, { shouldDirty: true });
    } else if (purchaseValue && exchangeRate && exchangeRate > 0) {
      const calculated = purchaseValue / exchangeRate;
      const isEquivalentDirty = form.getFieldState('equivalent_in_usd').isDirty;
      if (!isEquivalentDirty) {
        form.setValue('equivalent_in_usd', calculated, { shouldDirty: true });
      }
    }
  }, [originalCurrency, purchaseValue, exchangeRate, form]);

  useEffect(() => {
    const fetchFormData = async () => {
      try {
        const [catRes, grpRes, projRes, typeRes, colRes, locRes, depRes, condRes, floorRes, uomRes] = await Promise.all([
          supabase.from('categories').select('*'),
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
        
        const initialCatId = part.category_id || part.groups?.category_id;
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
  }, [part, watchedCategoryId]);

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
      const submissionValues: any = {
        ...values,
        receive_date: toDateString(values.receive_date),
        warranty_expiry: toDateString(values.warranty_expiry),
      };

      if (tableName === 'inventory_parts') {
          submissionValues.record_date = toDateString(values.record_date);
      }

      const uuidFields = ['group_id', 'type_id', 'color_id', 'project_id', 'location_id', 'department_id', 'floor_id', 'category_id', 'uom_id'];
      for (const key of uuidFields) {
        if (submissionValues[key] === '' || submissionValues[key] === 'new') submissionValues[key] = null;
      }

      const { error } = await supabase
        .from(tableName)
        .update(submissionValues)
        .eq('id', part.id);

      if (error) {
        toast({ title: 'Error', description: error.message, variant: 'destructive' });
        return;
      }
      toast({ title: 'Success', description: 'Part updated successfully!' });
      onPartUpdated();
    } catch (err) {
      console.error(err);
      toast({ title: 'Error', description: 'Failed to update part.', variant: 'destructive' });
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <ImageIcon className="h-3.5 w-3.5 text-primary"/>
              Identity & Media
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="image_url" render={({ field }) => (
                <FormItem className="mb-8">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Asset Identity Image
                  </FormLabel>
                  <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" />
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 mt-2">
                    <div className="h-32 w-32 rounded-2xl border-2 border-dashed bg-slate-50 flex items-center justify-center overflow-hidden shrink-0 transition-all hover:bg-slate-100">
                      {field.value ? (
                        <img src={field.value} alt="Preview" className="h-full w-full object-cover" />
                      ) : (
                        <ImageIcon className="h-10 w-10 text-slate-200" />
                      )}
                    </div>
                    <div className="flex flex-col gap-3 justify-center">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="outline" onClick={handleUploadClick} disabled={isUploading} size="sm" className="rounded-xl h-10 border-slate-200 font-bold text-[10px] uppercase tracking-widest px-5">
                          {isUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <Upload className="mr-2 h-3.5 w-3.5" />}
                          {field.value ? 'Replace' : 'Upload Image'}
                        </Button>
                        {field.value && (
                          <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/5 rounded-xl h-10 font-bold text-[10px] uppercase tracking-widest px-5" onClick={() => field.onChange('')}>
                            <Trash2 className="mr-2 h-3.5 w-3.5" />Remove
                          </Button>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium max-w-[240px] leading-relaxed">
                        High-resolution images assist in audits and visual identification.
                      </p>
                    </div>
                  </div>
                </FormItem>
              )} />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <FormField control={form.control} name="category_id" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Tag className="h-3.5 w-3.5" />Category</FormLabel>
                      <Popover open={categoryPopoverOpen} onOpenChange={setCategoryPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                              <span className="truncate">{field.value ? allCategories.find(c => c.id === field.value)?.name : "Select asset category"}</span>
                              <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                          <Command>
                            <CommandInput placeholder="Search category..." className="h-10" />
                            <CommandList>
                              <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No category found.</CommandEmpty>
                              <CommandGroup>
                                {allCategories.map(c => (
                                  <CommandItem key={c.id} onSelect={() => { handleCategoryChange(c.id); field.onChange(c.id); setCategoryPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
                                    <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", c.id === field.value ? "opacity-100" : "opacity-0")} />
                                    {c.code} — {c.name}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="group_id" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Package className="h-3.5 w-3.5" />Group</FormLabel>
                      <Popover open={groupPopoverOpen} onOpenChange={setGroupPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")} disabled={!watchedCategoryId}>
                              <span className="truncate">{field.value ? allGroups.find(g => g.id === field.value)?.name : (watchedCategoryId ? "Select group" : "Pick category first")}</span>
                              <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                          <Command>
                            <CommandInput placeholder="Search group..." className="h-10" />
                            <CommandList>
                              <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No group found.</CommandEmpty>
                              <CommandGroup>
                                {filteredGroups.map(g => (
                                  <CommandItem key={g.id} onSelect={() => { field.onChange(g.id); setGroupPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
                                    <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", g.id === field.value ? "opacity-100" : "opacity-0")} />
                                    {g.code} — {g.name}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </FormItem>
                  )} />
                  
                  <FormField control={form.control} name="project_id" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Settings2 className="h-3.5 w-3.5" />Project</FormLabel>
                      <Popover open={projectPopoverOpen} onOpenChange={setProjectPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                              <span className="truncate">{field.value ? projects.find(p => p.id === field.value)?.name : "Select project"}</span>
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                          <Command>
                            <CommandInput placeholder="Search project..." className="h-10" />
                            <CommandList>
                              <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No project found.</CommandEmpty>
                              <CommandGroup>
                                {projects.map(p => (
                                  <CommandItem key={p.id} value={p.name} onSelect={() => { field.onChange(p.id); setProjectPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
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
                  <FormField control={form.control} name="type_id" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Tag className="h-3.5 w-3.5" />Asset Type</FormLabel>
                      <Popover open={typePopoverOpen} onOpenChange={setTypePopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                              <span className="truncate">{field.value ? types.find(t => t.id === field.value)?.name : "Select type"}</span>
                              <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                          <Command>
                            <CommandInput placeholder="Search type..." className="h-10" />
                            <CommandList>
                              <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No type found.</CommandEmpty>
                              <CommandGroup>
                                {types.map(t => (
                                  <CommandItem key={t.id} onSelect={() => { field.onChange(t.id); setTypePopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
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

                  <FormField control={form.control} name="item_name" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Info className="h-3.5 w-3.5" />Item Name *</FormLabel>
                      <FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. Dell Latitude 5420" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                    </FormItem>
                  )} />
                  
                  <FormField control={form.control} name="item_code" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <Hash className="h-3.5 w-3.5" />
                        Item Code
                        {isGeneratingCode && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                      </FormLabel>
                      <FormControl>
                        <div className="relative group">
                          <Input {...field} value={field.value ?? ''} className="h-10 font-mono pr-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs" placeholder="AUTO-GENERATED" />
                          <Button 
                            type="button" 
                            variant="ghost" 
                            size="icon" 
                            className="absolute right-0 top-0 h-10 w-10 opacity-50 hover:opacity-100 transition-opacity"
                            onClick={handleAutoGenerateItemCode}
                            disabled={isGeneratingCode || !watchedProjectId || !watchedTypeId || !watchedGroupId}
                          >
                            <RefreshCw className={cn("h-3.5 w-3.5", isGeneratingCode && "animate-spin")} />
                          </Button>
                        </div>
                      </FormControl>
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="serial_number" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Hash className="h-3.5 w-3.5" />Serial Number</FormLabel>
                      <FormControl><Input {...field} value={field.value ?? ''} placeholder="S/N or Service Tag" className="h-10 font-mono bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                    </FormItem>
                  )} />
                  
                  <FormField control={form.control} name="color_id" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Palette className="h-3.5 w-3.5" />Visual Theme (Color)</FormLabel>
                      <Popover open={colorPopoverOpen} onOpenChange={setColorPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                              <span className="truncate">{field.value ? colors.find(c => c.id === field.value)?.name : "Select color"}</span>
                              <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                          <Command>
                            <CommandInput placeholder="Search color..." className="h-10" />
                            <CommandList>
                              <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No color found.</CommandEmpty>
                              <CommandGroup>
                                {colors.map(c => (
                                  <CommandItem key={c.id} onSelect={() => { field.onChange(c.id); setColorPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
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

                  <FormField control={form.control} name="condition" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5" />Initial State</FormLabel>
                      <Popover open={conditionPopoverOpen} onOpenChange={setConditionPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                              <span className="truncate">{field.value ? conditions.find(c => c.name === field.value)?.name : "Select condition"}</span>
                              <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                          <Command>
                            <CommandInput placeholder="Search condition..." className="h-10" />
                            <CommandList>
                              <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No condition found.</CommandEmpty>
                              <CommandGroup>
                                {conditions.map(c => (
                                  <CommandItem key={c.name} onSelect={() => { field.onChange(c.name); setConditionPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
                                    <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", c.name === field.value ? "opacity-100" : "opacity-0")} />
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
          </CardContent>
        </Card>

        {tableName === 'inventory_parts' && (
          <Card className={cn("border shadow-sm", cardStyle)}>
            <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
              <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <Package className="h-3.5 w-3.5 text-primary"/>
                Inventory Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                <FormField control={form.control} name="location_id" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Storage Location</FormLabel>
                    <Popover open={locationPopoverOpen} onOpenChange={setLocationPopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                            <span className="truncate">{field.value ? locations.find(l => l.id === field.value)?.name : "Select location"}</span>
                            <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder="Search location..." className="h-10" />
                          <CommandList>
                            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No location found.</CommandEmpty>
                            <CommandGroup>
                              {locations.map(l => (
                                <CommandItem key={l.id} onSelect={() => { field.onChange(l.id); setLocationPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
                                  <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", l.id === field.value ? "opacity-100" : "opacity-0")} />
                                  {l.name}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </FormItem>
                  )} />
                <FormField control={form.control} name="uom_id" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Boxes className="h-3.5 w-3.5" />Unit of Measure</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl>
                        <SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                          <SelectValue placeholder="Select UoM" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl border-none shadow-2xl">
                        {uoms.map(u => <SelectItem key={u.id} value={u.id} className="text-xs py-2.5">{u.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="opening_balance_quantity" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><ClipboardList className="h-3.5 w-3.5" />Opening Balance Qty</FormLabel>
                    <FormControl><Input type="number" {...field} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                  </FormItem>
                )} />
                <FormField control={form.control} name="opening_balance_value" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Opening Balance Value</FormLabel>
                    <FormControl><Input type="number" {...field} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                  </FormItem>
                )} />
                <FormField control={form.control} name="unit_price_usd" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Unit Cost (USD)</FormLabel>
                    <FormControl><Input type="number" step="0.01" {...field} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                  </FormItem>
                )} />
                <FormField control={form.control} name="recorded_by" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><User className="h-3.5 w-3.5" />Recorded By</FormLabel>
                    <FormControl><Input {...field} value={field.value ?? ''} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                  </FormItem>
                )} />
                <FormField control={form.control} name="record_date" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />Record Date</FormLabel>
                    <Popover open={recordDateOpen} onOpenChange={setRecordDateOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button type="button" variant={'outline'} className={cn('w-full h-10 pl-4 h-10 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl text-xs shadow-sm', !field.value && 'text-muted-foreground')}>
                            {field.value ? format(field.value, 'MMM do, yyyy') : <span>Pick a date</span>}
                            <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                        <CalendarComponent mode="single" selected={field.value} onSelect={(d) => { if(d) field.onChange(d); setRecordDateOpen(false); }} initialFocus />
                      </PopoverContent>
                    </Popover>
                  </FormItem>
                )} />
            </CardContent>
          </Card>
        )}

        {tableName !== 'inventory_parts' && (
          <Card className={cn("border shadow-sm", cardStyle)}>
            <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
              <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-primary"/>
                Logistics &amp; Storage
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                <FormField control={form.control} name="location_id" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Storage Location</FormLabel>
                    <Popover open={locationPopoverOpen} onOpenChange={setLocationPopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                            <span className="truncate">{field.value ? locations.find(l => l.id === field.value)?.name : "Select location"}</span>
                            <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder="Search location..." className="h-10" />
                          <CommandList>
                            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No location found.</CommandEmpty>
                            <CommandGroup>
                              {locations.map(l => (
                                <CommandItem key={l.id} onSelect={() => { field.onChange(l.id); setLocationPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
                                  <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", l.id === field.value ? "opacity-100" : "opacity-0")} />
                                  {l.name}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </FormItem>
                  )} />
                <FormField control={form.control} name="floor_id" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Layers className="h-3.5 w-3.5" />Floor Level</FormLabel>
                    <Popover open={floorPopoverOpen} onOpenChange={setFloorPopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                            <span className="truncate">{field.value ? floors.find(f => f.id === field.value)?.name : "Select floor"}</span>
                            <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder="Search floor..." className="h-10" />
                          <CommandList>
                            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No floor found.</CommandEmpty>
                            <CommandGroup>
                              {floors.map(f => (
                                <CommandItem key={f.id} onSelect={() => { field.onChange(f.id); setFloorPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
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
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Briefcase className="h-3.5 w-3.5" />Department</FormLabel>
                    <Popover open={departmentPopoverOpen} onOpenChange={setDepartmentPopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                            <span className="truncate">{field.value ? departments.find(d => d.id === field.value)?.name : "Select department"}</span>
                            <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <Command>
                          <CommandInput placeholder="Search department..." className="h-10" />
                          <CommandList>
                            <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No department found.</CommandEmpty>
                            <CommandGroup>
                              {departments.map(d => (
                                <CommandItem key={d.id} onSelect={() => { field.onChange(d.id); setDepartmentPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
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
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Location Details</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Specific shelf, bin, or room notes..." {...field} value={field.value ?? ''} className="min-h-[80px] bg-slate-50/50 border-slate-200 rounded-2xl font-medium focus:bg-white transition-colors py-3 text-xs" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
            </CardContent>
          </Card>
        )}

        {categoryType === 'computer' && (
          <Card className={cn("border shadow-sm", cardStyle)}>
            <CardHeader className="bg-primary/5 pb-4 border-b border-primary/10">
              <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-primary flex items-center gap-2">
                <Monitor className="h-3.5 w-3.5"/>
                Technical Specifications
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <FormField control={form.control} name="cpu" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Cpu className="h-3.5 w-3.5" />CPU</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. Intel i7-1185G7" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="ram" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Layers className="h-3.5 w-3.5" />RAM</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. 16GB DDR4" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="storage_size" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><HardDrive className="h-3.5 w-3.5" />Storage</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. 512GB NVMe SSD" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="gpu" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Cpu className="h-3.5 w-3.5" />GPU</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. Intel Iris Xe" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="screen_size" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Maximize className="h-3.5 w-3.5" />Display</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. 14-inch" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="operating_system" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Settings className="h-3.5 w-3.5" />OS Environment</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. Windows 11 Pro" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
            </CardContent>
          </Card>
        )}

        {categoryType === 'vehicle' && (
          <Card className={cn("border shadow-sm", cardStyle)}>
            <CardHeader className="bg-amber-500/5 pb-4 border-b border-amber-500/10">
              <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-amber-700 flex items-center gap-2">
                <Car className="h-3.5 w-3.5"/>
                Fleet Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <FormField control={form.control} name="brand" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Car className="h-3.5 w-3.5" />Brand</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. Toyota" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="vehicle_model" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Car className="h-3.5 w-3.5" />Model</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. Hilux Revo" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="license_plate" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Hash className="h-3.5 w-3.5" />License Plate</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. ກກ 1234" className="h-10 font-mono bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="engine_no" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Hash className="h-3.5 w-3.5" />Engine No</FormLabel><FormControl><Input {...field} value={field.value ?? ''} className="h-10 font-mono bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="vin" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Hash className="h-3.5 w-3.5" />VIN / Chassis</FormLabel><FormControl><Input {...field} value={field.value ?? ''} className="h-10 font-mono bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="year" render={({ field }) => (<FormItem><FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />Mfg. Year</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? 0} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl></FormItem>)} />
              <FormField control={form.control} name="mileage" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Gauge className="h-3.5 w-3.5" />Odometer (km)</FormLabel>
                  <FormControl><Input type="number" {...field} value={field.value ?? 0} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                </FormItem>
              )} />
            </CardContent>
          </Card>
        )}

        {categoryType === 'general' && tableName === 'asset_parts' && (
          <Card className={cn("border shadow-sm", cardStyle)}>
            <CardHeader className="bg-slate-400/5 pb-4 border-b border-slate-400/10">
              <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-700 flex items-center gap-2">
                <Settings2 className="h-3.5 w-3.5"/>
                Extended Attributes
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <FormField control={form.control} name="size" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Maximize className="h-3.5 w-3.5" />Physical Size</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} placeholder="e.g. Small, 14 inch, XL" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                </FormItem>
              )} />
            </CardContent>
          </Card>
        )}

        {tableName !== 'inventory_parts' && (
          <Card className={cn("border shadow-sm", cardStyle)}>
            <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
              <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <Banknote className="h-3.5 w-3.5 text-primary"/>
                Finance & Lifecycle
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="flex gap-0 items-end">
                  <FormField control={form.control} name="original_currency" render={({ field }) => (
                    <FormItem className="w-[80px] shrink-0">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Curr.</FormLabel>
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
                  <FormField control={form.control} name="purchase_value" render={({ field }) => (
                    <FormItem className="flex-1">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Acquisition Cost</FormLabel>
                      <FormControl>
                        <Input 
                          type="text" 
                          placeholder="0" 
                          className="rounded-l-none h-10 bg-slate-50/50 border-slate-200 rounded-r-xl font-bold px-4 text-xs" 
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
                        <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                          <RefreshCw className="h-3.5 w-3.5" />
                          Exchange Rate
                        </FormLabel>
                        <FormControl>
                          <Input 
                            type="text" 
                            placeholder="Rate to 1 USD" 
                            className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"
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
                        <div className="flex items-center justify-between">
                          <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                            <Banknote className="h-3.5 w-3.5" />
                            Cost (USD)
                          </FormLabel>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-6 px-2 text-[9px] uppercase font-bold text-primary hover:bg-primary/5 rounded-md">
                                <RefreshCw className="h-3 w-3 mr-1" />
                                Auto-Fill
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="rounded-xl border-none shadow-2xl">
                              <DropdownMenuItem onClick={() => {
                                const val = (form.getValues('purchase_value') || 0);
                                form.setValue('equivalent_in_usd', val, { shouldDirty: true });
                              }} className="text-xs py-2.5">
                                Cost directly
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => {
                                const val = (form.getValues('purchase_value') || 0) * (form.getValues('exchange_rate') || 1);
                                form.setValue('equivalent_in_usd', val, { shouldDirty: true });
                              }} className="text-xs py-2.5">
                                Multiply (Cost * Rate)
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        <FormControl>
                          <Input 
                            type="text" 
                            placeholder="0"
                            className="h-10 bg-primary/5 border-primary/10 rounded-xl font-bold px-4 text-xs text-primary shadow-inner" 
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
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Hash className="h-3.5 w-3.5" />Asset PO Number</FormLabel>
                    <FormControl><Input {...field} value={field.value ?? ''} placeholder="PO Reference" className="h-10 font-mono bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                  </FormItem>
                )} />

                <FormField control={form.control} name="receive_date" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />Receive Date</FormLabel>
                    <Popover open={receiveDateOpen} onOpenChange={setReceiveDateOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button type="button" variant={'outline'} className={cn('w-full h-10 pl-4 h-10 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl text-xs shadow-sm', !field.value && 'text-muted-foreground')}>
                            {field.value ? format(field.value, 'MMM do, yyyy') : <span>Pick a date</span>}
                            <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                        <CalendarComponent mode="single" selected={field.value} onSelect={(date) => { field.onChange(date); setReceiveDateOpen(false); }} defaultMonth={field.value || new Date()} initialFocus />
                      </PopoverContent>
                    </Popover>
                  </FormItem>
                )} />
                
                <FormField control={form.control} name="useful_life" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Clock className="h-3.5 w-3.5" />Service Life (Yrs)</FormLabel>
                    <FormControl><Input type="number" placeholder="e.g. 5" {...field} value={field.value ?? ''} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="warranty_period" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5" />Warranty (Months)</FormLabel>
                    <FormControl><Input type="number" placeholder="e.g. 12" {...field} value={field.value ?? ''} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                  </FormItem>
                )} />

                <FormField control={form.control} name="warranty_expiry" render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5" />Warranty Expiry</FormLabel>
                    <Popover open={warrantyDateOpen} onOpenChange={setWarrantyDateOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button type="button" variant={'outline'} className={cn('w-full h-10 pl-4 h-10 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl text-xs shadow-sm', !field.value && 'text-muted-foreground')}>
                            {field.value ? format(field.value, 'MMM do, yyyy') : <span>mm/dd/yyyy</span>}
                            <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                        <CalendarComponent mode="single" selected={field.value} onSelect={(date) => { field.onChange(date); setWarrantyDateOpen(false); }} initialFocus />
                      </PopoverContent>
                    </Popover>
                  </FormItem>
                )} />
            </CardContent>
          </Card>
        )}

        {tableName === 'inventory_parts' && (
          <Card className={cn("border shadow-sm", cardStyle)}>
            <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
              <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <Banknote className="h-3.5 w-3.5 text-primary"/>
                Inventory Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <FormField control={form.control} name="opening_balance_quantity" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <Boxes className="h-3.5 w-3.5" />
                    Opening Balance Quantity
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter opening balance quantity"
                      {...field}
                      disabled={isUploading || isGeneratingCode}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="opening_balance_value" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <Banknote className="h-3.5 w-3.5" />
                    Opening Balance Value
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter opening balance value"
                      {...field}
                      disabled={isUploading || isGeneratingCode}
                      onChange={(e) => {
                        const value = e.target.value;
                        const formattedValue = formatWithCommas(value);
                        form.setValue('opening_balance_value', parseFloat(value.replace(/,/g, '')) || 0, { shouldValidate: true });
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="unit_price_usd" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <Banknote className="h-3.5 w-3.5" />
                    Unit Price (USD)
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter unit price in USD"
                      {...field}
                      disabled={isUploading || isGeneratingCode}
                      onChange={(e) => {
                        const value = e.target.value;
                        const formattedValue = formatWithCommas(value);
                        form.setValue('unit_price_usd', parseFloat(value.replace(/,/g, '')) || 0, { shouldValidate: true });
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="recorded_by" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <User className="h-3.5 w-3.5" />
                    Recorded By
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="Enter recorded by" {...field} disabled={isUploading || isGeneratingCode} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
               <FormField control={form.control} name="record_date" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5" />
                    Record Date
                  </FormLabel>
                  <Popover open={recordDateOpen} onOpenChange={setRecordDateOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={'outline'}
                          className={cn(
                            'w-full justify-start text-left font-normal',
                            !field.value && 'text-muted-foreground'
                          )}
                        >
                          {field.value ? format(field.value, 'PPP') : 'Pick a date'}
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <CalendarComponent
                        mode="single"
                        selected={field.value}
                        onSelect={(date) => {
                          form.setValue('record_date', date);
                          setRecordDateOpen(false);
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>
        )}

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5 text-primary"/>Remarks &amp; Notes</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Textarea placeholder="Any additional information about this asset..." className="min-h-[120px] resize-none bg-slate-50/50 border-slate-200 rounded-2xl font-medium focus:bg-white transition-all py-3 text-xs" {...field} value={field.value ?? ''}/>
                  </FormControl>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 pb-8">
            <Button type="submit" size="lg" disabled={isSubmitting} className="min-w-[180px] h-12 rounded-xl shadow-lg font-bold text-sm bg-slate-900 hover:bg-slate-800 transition-all active:scale-95">
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save Changes
            </Button>
        </div>
      </form>
    </Form>
  );
}
