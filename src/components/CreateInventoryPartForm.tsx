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
  MapPin,
  ShieldCheck,
  User,
  MessageSquare,
  Building
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { useEffect, useState, useRef, useCallback } from 'react';
import type { Category, Group, Project, Uom, Location, Department } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Textarea } from '@/components/ui/textarea';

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

export function CreateInventoryPartForm({ onPartCreated }: { onPartCreated: () => void }) {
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
  const [departmentPopoverOpen, setDepartmentPopoverOpen] = useState(false);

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

      const submissionData = {
        ...values,
        user_id: user.id,
        record_date: values.record_date ? format(values.record_date, 'yyyy-MM-dd') : null,
        remaining_quantity: values.opening_balance_quantity,
        total_quantity: values.opening_balance_quantity,
        received_quantity: 0,
        issued_quantity: 0
      };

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

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-2xl";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <ImageIcon className="h-3.5 w-3.5 text-primary"/>
              Inventory Identity & Media
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="image_url" render={({ field }) => (
                <FormItem className="mb-8">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Reference Photo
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
                      <div className="flex wrap items-center gap-2">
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
                        Attach a photo of the inventory item for clear visual recognition.
                      </p>
                    </div>
                  </div>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <FormField control={form.control} name="project_id" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Briefcase className="h-3.5 w-3.5" />Budget/Project</FormLabel>
                      <Popover open={projectPopoverOpen} onOpenChange={setProjectPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                              <span className="truncate">{field.value ? projects.find(p => p.id === field.value)?.name : "General / Internal"}</span>
                              <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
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
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="category_id" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Tag className="h-3.5 w-3.5" />Classification</FormLabel>
                      <Popover open={categoryPopoverOpen} onOpenChange={setCategoryPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                              <span className="truncate">{field.value ? categories.find(c => c.id === field.value)?.name : "Select category"}</span>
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
                                {categories.map(c => (
                                  <CommandItem key={c.id} value={c.name} onSelect={() => { handleCategoryChange(c.id); setCategoryPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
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
                  
                  <FormField control={form.control} name="group_id" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Package className="h-3.5 w-3.5" />Inventory Group *</FormLabel>
                      <Popover open={groupPopoverOpen} onOpenChange={setGroupPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")} disabled={!watchedCategoryId}>
                              <span className="truncate">{field.value ? allGroups.find(g => g.id === field.value)?.name : (watchedCategoryId ? "Select group" : "Pick category first")}</span>
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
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
                                  <CommandItem key={g.id} value={g.name} onSelect={() => { field.onChange(g.id); setGroupPopoverOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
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

                  <FormField control={form.control} name="item_name" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Info className="h-3.5 w-3.5" />Part Name *</FormLabel>
                      <FormControl><Input {...field} placeholder="e.g. Ethernet Cable 2m" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="item_code" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <Hash className="h-3.5 w-3.5" />
                        Internal SKU / Code *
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
                            disabled={isGeneratingCode || !watchedGroupId}
                          >
                            <RefreshCw className={cn("h-3.5 w-3.5", isGeneratingCode && "animate-spin")} />
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="brand" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Info className="h-3.5 w-3.5" />Brand</FormLabel>
                      <FormControl><Input {...field} placeholder="e.g. Belden" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="size" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Maximize className="h-3.5 w-3.5" />Size</FormLabel>
                      <FormControl><Input {...field} placeholder="e.g. 2 Meters" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
              </div>
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Boxes className="h-3.5 w-3.5 text-primary"/>
              Inventory Controls
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <FormField control={form.control} name="uom_id" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Boxes className="h-3.5 w-3.5" />Unit of Measure *</FormLabel>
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
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="opening_balance_quantity" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><ClipboardList className="h-3.5 w-3.5" />Initial Stock Level</FormLabel>
                      <FormControl><Input type="number" {...field} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="minimum_quantity" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5" />Reorder Threshold (Alert)</FormLabel>
                      <FormControl><Input type="number" {...field} placeholder="Alert when below..." className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
              </div>
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Banknote className="h-3.5 w-3.5 text-primary"/>
              Financial Recognition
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
                        <SelectItem value="USD" className="text-xs py-2.5">USD</SelectItem>
                        <SelectItem value="LAK" className="text-xs py-2.5">LAK</SelectItem>
                        <SelectItem value="THB" className="text-xs py-2.5">THB</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="opening_balance_value" render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Total Opening Value</FormLabel>
                    <FormControl>
                      <Input 
                        type="text" 
                        placeholder="0" 
                        className="rounded-l-none h-10 bg-slate-50/50 border-slate-200 rounded-r-xl font-bold px-4 text-xs" 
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

              {watchedCurrency !== 'USD' && (
                <FormField control={form.control} name="exchange_rate" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><RefreshCw className="h-3.5 w-3.5" />Exchange Rate</FormLabel>
                    <FormControl><Input {...field} value={formatWithCommas(field.value)} onChange={(e) => { const val = e.target.value.replace(/,/g, ''); if (val === '' || /^\d*\.?\d*$/.test(val)) field.onChange(val); }} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              )}

              <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Total Value (USD)</FormLabel>
                  <FormControl><Input readOnly value={formatWithCommas(field.value)} className="h-10 bg-primary/5 border-primary/10 rounded-xl font-bold px-4 text-xs text-primary shadow-inner"/></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="unit_price_usd" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Derived Unit Cost (USD)</FormLabel>
                  <FormControl><Input readOnly value={formatWithCommas(field.value)} className="h-10 bg-success/5 border-success/10 rounded-xl font-bold px-4 text-xs text-success shadow-inner"/></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <User className="h-3.5 w-3.5 text-primary"/>
              Audit & Archival Context
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <FormField control={form.control} name="recorded_by" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><User className="h-3.5 w-3.5" />Audit Processor</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} placeholder="Audit Official Name" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="record_date" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />Audit Date</FormLabel>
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
                  <FormMessage />
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-primary"/>Logistics Scope</CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="location_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Physical Site *</FormLabel>
                  <Popover open={locationPopoverOpen} onOpenChange={setLocationPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                          <span className="truncate">{field.value ? locations.find(l => l.id === field.value)?.name : "Select site"}</span>
                          <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder="Search location..." className="h-10" />
                        <CommandList>
                          <CommandEmpty>No location found.</CommandEmpty>
                          <CommandGroup>
                            {locations.map(l => (
                              <CommandItem key={l.id} value={l.name} onSelect={() => { field.onChange(l.id); setLocationPopoverOpen(false); }}>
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

              <FormField control={form.control} name="department_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Building className="h-3.5 w-3.5" />Department</FormLabel>
                  <Popover open={departmentPopoverOpen} onOpenChange={setDepartmentPopoverOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button variant="outline" role="combobox" className={cn("w-full justify-between bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs h-10", !field.value && "text-muted-foreground")}>
                          <span className="truncate">{field.value ? departments.find(d => d.id === field.value)?.name : "Assign department"}</span>
                          <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder="Search departments..." className="h-10" />
                        <CommandList>
                          <CommandEmpty>No departments found.</CommandEmpty>
                          <CommandGroup>
                            {departments.map(d => (
                              <CommandItem key={d.id} value={d.name} onSelect={() => { field.onChange(d.id); setDepartmentPopoverOpen(false); }}>
                                <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", d.id === field.value ? "opacity-100" : "opacity-0")} />
                                {d.name}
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

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5 text-primary"/>Remarks & Notes</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormControl><Textarea placeholder="Any additional information about this asset..." className="min-h-[120px] resize-none bg-slate-50/50 border-slate-200 rounded-2xl font-medium focus:bg-white transition-all py-3 text-xs shadow-inner" {...field} value={field.value ?? ''}/></FormControl>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <div className="flex justify-end pt-4 pb-10">
            <Button type="submit" size="lg" disabled={isSubmitting} className="min-w-[180px] h-12 rounded-xl shadow-lg font-bold text-sm bg-slate-900 hover:bg-slate-800 transition-all active:scale-95 uppercase tracking-widest">
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isSubmitting ? 'Archiving Records...' : 'Save Inventory'}
            </Button>
        </div>
      </form>
    </Form>
  );
}