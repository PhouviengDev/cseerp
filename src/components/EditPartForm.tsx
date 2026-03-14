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
  User
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format, addMonths, isValid } from 'date-fns';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import type { Category, Group, Location, Type, Color, Project, Condition, Floor, Department, Uom, SparePart } from '@/types';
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-2xl overflow-hidden";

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
        form.setValue('warranty_expiry', expiryDate, { shouldValidate: true });
      }
    }
  }, [watchedReceiveDate, watchedWarrantyPeriod, form]);

  useEffect(() => {
    if (originalCurrency === 'USD') {
      form.setValue('equivalent_in_usd', purchaseValue || 0);
      form.setValue('exchange_rate', 1);
    } else if (purchaseValue && exchangeRate && exchangeRate > 0) {
      form.setValue('equivalent_in_usd', purchaseValue / exchangeRate);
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
      const { data, error } = await supabase.from(tableName).select('item_code').like('item_code', `${prefix}%`).order('item_code', { ascending: false }).limit(1);
      if (error) throw error;
      let nextNumber = 1;
      if (data && data.length > 0) {
        const lastCode = data[0].item_code;
        if (lastCode) {
          const lastParts = lastCode.split('-');
          const lastNumStr = lastParts[lastParts.length - 1];
          const lastNum = parseInt(lastNumStr, 10);
          if (!isNaN(lastNum)) nextNumber = lastNum + 1;
        }
      }
      form.setValue('item_code', `${prefix}${String(nextNumber).padStart(4, '0')}`);
    } catch (err) {
      console.error(err);
    } finally {
      setIsGeneratingCode(false);
    }
  }, [projects, types, allGroups, tableName, form]);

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

      const submissionValues: any = {};
      const allKeys = Object.keys(values);
      
      let validColumns: string[] = [];
      if (tableName === 'inventory_parts') {
          validColumns = [
              'item_name', 'item_code', 'image_url', 'group_id', 'category_id', 'location_id', 
              'project_id', 'notes', 'original_currency', 'exchange_rate', 'equivalent_in_usd',
              'opening_balance_quantity', 'opening_balance_value', 'unit_price_usd', 
              'recorded_by', 'record_date', 'uom_id', 'brand', 'size'
          ];
      } else {
          validColumns = allKeys; 
      }

      allKeys.forEach(key => {
          if (validColumns.includes(key)) {
              let val = (values as any)[key];
              if (['purchase_date', 'receive_date', 'warranty_expiry', 'record_date', 'end_of_life_date'].includes(key)) {
                  val = toDateString(val as Date);
              }
              if (['group_id', 'type_id', 'color_id', 'project_id', 'location_id', 'department_id', 'floor_id', 'category_id', 'uom_id'].includes(key)) {
                  val = val === '' || val === 'new' ? null : val;
              }
              submissionValues[key] = val;
          }
      });

      const { error } = await supabase
        .from(tableName)
        .update(submissionValues)
        .eq('id', part.id);

      if (error) throw error;
      toast({ title: 'Success', description: 'Record updated successfully!' });
      onPartUpdated();
    } catch (err) {
      toast({ title: 'Error', description: (err as Error).message, variant: 'destructive' });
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
                    Reference Image
                  </FormLabel>
                  <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" />
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 mt-2">
                    <div className="size-32 rounded-2xl border-2 border-dashed bg-slate-50 flex items-center justify-center overflow-hidden shrink-0 transition-all hover:bg-slate-100">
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
                              <span className="truncate">{field.value ? allCategories.find(c => c.id === field.value)?.name : "Select category"}</span>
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
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                              <span className="truncate">{field.value ? allGroups.find(g => g.id === field.value)?.name : "Select group"}</span>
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
                  <FormField control={form.control} name="item_name" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Info className="h-3.5 w-3.5" />Item Name *</FormLabel>
                      <FormControl><Input {...field} value={field.value ?? ''} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="item_code" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <Hash className="h-3.5 w-3.5" />
                        Reference Code
                      </FormLabel>
                      <FormControl><Input {...field} value={field.value ?? ''} className="h-10 font-mono bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="project_id" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Briefcase className="h-3.5 w-3.5" />Project</FormLabel>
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
                              <CommandEmpty>No project found.</CommandEmpty>
                              <CommandGroup>
                                {projects.map(p => (
                                  <CommandItem key={p.id} value={p.name} onSelect={() => { field.onChange(p.id); setProjectPopoverOpen(false); }}>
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
              </div>
          </CardContent>
        </Card>

        {tableName === 'inventory_parts' && (
          <Card className={cn("border shadow-sm", cardStyle)}>
            <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
              <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <ClipboardList className="h-3.5 w-3.5 text-primary"/>
                Inventory Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <FormField control={form.control} name="opening_balance_quantity" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Hash className="h-3.5 w-3.5" />Opening Balance Quantity</FormLabel>
                  <FormControl><Input type="number" {...field} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="opening_balance_value" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Opening Balance Value</FormLabel>
                  <FormControl><Input type="text" value={formatWithCommas(field.value)} onChange={(e) => { const val = e.target.value.replace(/,/g, ''); if (val === '' || /^\d*\.?\d*$/.test(val)) field.onChange(val); }} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="unit_price_usd" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Unit Cost (USD)</FormLabel>
                  <FormControl><Input type="number" step="0.01" {...field} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="uom_id" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Boxes className="h-3.5 w-3.5" />Unit of Measure</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || ''}>
                    <FormControl><SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"><SelectValue placeholder="Select UoM" /></SelectTrigger></FormControl>
                    <SelectContent className="rounded-xl border-none shadow-2xl">{uoms.map(u => <SelectItem key={u.id} value={u.id} className="text-xs py-2.5">{u.name}</SelectItem>)}</SelectContent>
                  </Select>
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
                      <FormControl><Button variant={'outline'} className={cn('w-full h-10 pl-4 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl text-xs shadow-sm', !field.value && 'text-muted-foreground')}>{field.value ? format(field.value, 'MMM do, yyyy') : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" /></Button></FormControl>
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

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5 text-primary"/>Remarks & Notes</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormControl><Textarea placeholder="Any additional information..." className="min-h-[100px] resize-none bg-slate-50/50 border-slate-200 rounded-2xl font-medium focus:bg-white transition-all py-3 text-xs shadow-inner" {...field} value={field.value ?? ''}/></FormControl>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3 pt-4">
            <Button type="submit" size="lg" disabled={isSubmitting} className="min-w-[180px] h-12 rounded-xl shadow-lg font-bold text-sm bg-slate-900 hover:bg-slate-800 transition-all active:scale-95">
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4" />}
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
        </div>
      </form>
    </Form>
  );
}