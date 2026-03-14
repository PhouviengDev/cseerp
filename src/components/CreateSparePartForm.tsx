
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
  MapPin, 
  Hash, 
  Tag, 
  CheckCircle2, 
  Info, 
  Layers, 
  Settings2, 
  RefreshCw,
  Barcode,
  ClipboardList,
  Image as ImageIcon,
  Package,
  Trash2,
  User,
  MessageSquare,
  Maximize
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { useEffect, useState, useRef, useCallback } from 'react';
import type { Category, Group, Project, Uom } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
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
  stock_name: z.string().min(1, 'Stock name is required.'),
  uom_id: z.string().min(1, 'Unit of Measure is required.'),
  opening_balance_quantity: z.coerce.number().min(0),
  opening_balance_value: z.coerce.number().min(0),
  original_currency: z.string().default('USD'),
  exchange_rate: z.coerce.number().min(0).default(1),
  equivalent_in_usd: z.coerce.number().optional(),
  unit_price_usd: z.coerce.number().optional(),
  item_barcode: z.string().optional(),
  recorded_by: z.string().optional(),
  record_date: z.date().optional(),
  notes: z.string().optional(),
});

type CreateSparePartFormValues = z.infer<typeof formSchema>;

export function CreateSparePartForm({ onPartCreated }: { onPartCreated: () => void }) {
  const { toast } = useToast();
  const [categories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [uoms, setUoms] = useState<Uom[]>([]);
  
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [recordDateOpen, setRecordDateOpen] = useState(false);

  const [isNewLocation, setIsNewLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationCode, setNewLocationCode] = useState('');

  const [isNewProject, setIsNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectCode, setNewProjectCode] = useState('');

  const form = useForm<CreateSparePartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      item_name: '',
      item_code: '',
      image_url: '',
      group_id: '',
      category_id: '',
      project_id: '',
      location_id: '',
      stock_name: '',
      uom_id: '',
      opening_balance_quantity: 0,
      opening_balance_value: 0,
      original_currency: 'USD',
      exchange_rate: 1,
      equivalent_in_usd: 0,
      unit_price_usd: 0,
      item_barcode: '',
      recorded_by: '',
      record_date: new Date(),
      notes: '',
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
        const [catRes, grpRes, projRes, locRes, uomRes] = await Promise.all([
          supabase.from('categories').select('*').eq('module', 'spare_parts').order('name'),
          supabase.from('groups').select('*').order('name'),
          supabase.from('projects').select('*').order('name'),
          supabase.from('locations').select('*').order('name'),
          supabase.from('uom').select('*').order('name')
        ]);
        setAllCategories(catRes.data || []);
        setAllGroups(grpRes.data || []);
        setProjects(projRes.data || []);
        setLocations(locRes.data || []);
        setUoms(uomRes.data || []);
      } catch (err) { console.error(err); }
    }
    fetchData();
  }, []);

  const handleCategoryChange = (val: string) => {
    form.setValue('category_id', val);
    setFilteredGroups(allGroups.filter(g => g.category_id === val));
    form.setValue('group_id', '');
  };

  const handleAutoGenerateItemCode = useCallback(async (groupId: string) => {
    if (!groupId) return;
    const group = allGroups.find(g => g.id === groupId);
    if (!group) return;

    setIsGeneratingCode(true);
    try {
      const prefix = group.code.toUpperCase();
      const { data, error } = await supabase
        .from('spare_parts')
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
          if (!isNaN(lastNum)) nextNumber = lastNum + 1;
        }
      }

      const runningNumber = String(nextNumber).padStart(4, '0');
      form.setValue('item_code', `${prefix}-${runningNumber}`);
    } catch (err) {
      console.error('Error generating item code:', err);
    } finally {
      setIsGeneratingCode(false);
    }
  }, [allGroups, form]);

  useEffect(() => {
    if (watchedGroupId) {
      handleAutoGenerateItemCode(watchedGroupId);
    }
  }, [watchedGroupId, handleAutoGenerateItemCode]);

  useEffect(() => {
    const qty = Number(watchedOpeningQty) || 0;
    const val = Number(watchedOpeningValue) || 0;
    const rate = Number(watchedExchangeRate) || 1;
    let usdTotal = val;
    if (watchedCurrency !== 'USD' && rate > 0) usdTotal = val / rate;
    form.setValue('equivalent_in_usd', usdTotal);
    if (qty > 0) form.setValue('unit_price_usd', usdTotal / qty);
    else form.setValue('unit_price_usd', 0);
  }, [watchedOpeningQty, watchedOpeningValue, watchedExchangeRate, watchedCurrency, form]);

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
      const filePath = `spare_parts/${fileName}`;
      const { error: uploadError } = await supabase.storage.from('images').upload(filePath, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
      form.setValue('image_url', publicUrl, { shouldValidate: true });
      toast({ title: 'Image uploaded successfully!' });
    } catch (error) {
      toast({ title: 'Upload Error', description: (error as Error).message, variant: 'destructive' });
    } finally { setIsUploading(false); }
  };

  const handleAddNewLocation = async () => {
    if (!newLocationCode || !newLocationName) { toast({ title: "Validation Error", description: "Please enter both code and name.", variant: "destructive" }); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: newLoc, error } = await supabase.from('locations').insert({ code: newLocationCode, name: newLocationName, user_id: user.id }).select().single();
    if (error) { toast({ title: "Error creating location", description: error.message, variant: "destructive" }); return; }
    setLocations(prev => [...prev, newLoc]);
    toast({ title: "Success", description: "New location created." });
    setIsNewLocation(false); setNewLocationCode(''); setNewLocationName('');
    form.setValue('location_id', newLoc.id);
  };

  const handleAddNewProject = async () => {
    if (!newProjectCode || !newProjectName) { toast({ title: "Validation Error", description: "Please enter both code and name.", variant: "destructive" }); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: newProj, error } = await supabase.from('projects').insert({ code: newProjectCode, name: newProjectName, user_id: user.id }).select().single();
    if (error) { toast({ title: "Error creating project", description: error.message, variant: "destructive" }); return; }
    setProjects(prev => [...prev, newProj]);
    toast({ title: "Success", description: "New project created." });
    setIsNewProject(false); setNewProjectCode(''); setNewProjectName('');
    form.setValue('project_id', newProj.id);
  };

  async function onSubmit(values: CreateSparePartFormValues) {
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
        received_quantity: 0, issued_quantity: 0
      };
      const { error } = await supabase.from('spare_parts').insert([submissionData]);
      if (error) throw error;
      toast({ title: 'Success!', description: 'Spare part added to catalog.' });
      onPartCreated();
    } catch (error) { toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    } finally { setIsSubmitting(false); }
  }

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-2xl overflow-hidden";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Info className="h-3.5 w-3.5 text-primary"/>
              Primary Classification & Identity
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-8">
              {/* TOP: Image Identity */}
              <FormField control={form.control} name="image_url" render={({ field }) => (
                <FormItem className="mb-8">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Technical Visual Reference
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
                      <p className="text-[10px] text-slate-400 font-medium max-w-[240px] leading-relaxed">
                        Attach a high-quality photo of the part for identification.
                      </p>
                    </div>
                  </div>
                </FormItem>
              )} />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* Taxonomy fields reordered to top */}
                  <FormField name="category_id" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Tag className="h-3.5 w-3.5" />Main Category</FormLabel>
                      <Select onValueChange={handleCategoryChange} value={field.value || ''}>
                        <FormControl>
                          <SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                            <SelectValue placeholder="Select classification" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                          {categories.map(c => <SelectItem key={c.id} value={c.id} className="text-xs py-2.5">{c.code} — {c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  
                  <FormField control={form.control} name="group_id" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Package className="h-3.5 w-3.5" />Technical Group *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ''} disabled={!watchedCategoryId}>
                        <FormControl>
                          <SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                            <SelectValue placeholder={watchedCategoryId ? "Select group" : "Pick category first"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                          {filteredGroups.map(g => <SelectItem key={g.id} value={g.id} className="text-xs py-2.5">{g.code} — {g.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="flex flex-col gap-2">
                    <FormField control={form.control} name="project_id" render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center justify-between">
                          <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Settings2 className="h-3.5 w-3.5" />Project Context</FormLabel>
                          {!isNewProject && <Button type="button" variant="ghost" onClick={() => setIsNewProject(true)} className="h-6 px-2 text-[8px] uppercase font-bold text-primary hover:bg-primary/5 rounded-md">+ Create</Button>}
                        </div>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                              <SelectValue placeholder="General / Internal" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="rounded-xl border-none shadow-2xl">
                            {projects.map(p => <SelectItem key={p.id} value={p.id} className="text-xs py-2.5">{p.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    {isNewProject && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3 animate-in slide-in-from-top-2">
                        <p className="text-[10px] font-bold text-slate-900 uppercase">New Project</p>
                        <div className="grid grid-cols-2 gap-2">
                          <Input placeholder="Code" value={newProjectCode} onChange={e => setNewProjectCode(e.target.value)} className="h-8 text-[10px]" />
                          <Input placeholder="Name" value={newProjectName} onChange={e => setNewProjectName(e.target.value)} className="h-8 text-[10px]" />
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button type="button" variant="ghost" size="sm" onClick={() => setIsNewProject(false)} className="h-7 text-[9px]">Cancel</Button>
                          <Button type="button" size="sm" onClick={handleAddNewProject} className="h-7 text-[9px]">Save</Button>
                        </div>
                      </div>
                    )}
                  </div>

                  <FormField control={form.control} name="item_name" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Info className="h-3.5 w-3.5" />Part Name *</FormLabel>
                      <FormControl><Input {...field} placeholder="e.g. Oil Filter" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="item_code" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <Hash className="h-3.5 w-3.5" />
                        Internal SKU / Code
                        {isGeneratingCode && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                      </FormLabel>
                      <FormControl>
                        <div className="relative group">
                          <Input {...field} readOnly value={field.value ?? ''} className="h-10 font-mono pr-10 bg-slate-100 border-slate-200 rounded-xl font-bold px-4 text-xs" placeholder="AUTO-GENERATED" />
                          <Button 
                            type="button" 
                            variant="ghost" 
                            size="icon" 
                            className="absolute right-0 top-0 h-10 w-10 opacity-50 hover:opacity-100 transition-opacity"
                            onClick={() => handleAutoGenerateItemCode(watchedGroupId)}
                            disabled={isGeneratingCode || !watchedGroupId}
                          >
                            <RefreshCw className={cn("h-3.5 w-3.5", isGeneratingCode && "animate-spin")} />
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="item_barcode" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Barcode className="h-3.5 w-3.5" />Manufacturer Barcode</FormLabel>
                      <FormControl><Input {...field} value={field.value ?? ''} placeholder="Universal ID" className="h-10 font-mono bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                    </FormItem>
                  )} />
              </div>
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-primary"/>
              Logistics & Inventory Balance
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <div className="flex flex-col gap-2">
                    <FormField control={form.control} name="location_id" render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center justify-between">
                          <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Physical Site *</FormLabel>
                          {!isNewLocation && <Button type="button" variant="ghost" onClick={() => setIsNewLocation(true)} className="h-6 px-2 text-[8px] uppercase font-bold text-primary hover:bg-primary/5 rounded-md">+ Create</Button>}
                        </div>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                              <SelectValue placeholder="Select site" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="rounded-xl border-none shadow-2xl">
                            {locations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs py-2.5">{l.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                    {isNewLocation && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3 animate-in slide-in-from-top-2">
                        <p className="text-[10px] font-bold text-slate-900 uppercase">New Location</p>
                        <div className="grid grid-cols-2 gap-2">
                          <Input placeholder="Code" value={newLocationCode} onChange={e => setNewLocationCode(e.target.value)} className="h-8 text-[10px]" />
                          <Input placeholder="Name" value={newLocationName} onChange={e => setNewLocationName(e.target.value)} className="h-8 text-[10px]" />
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button type="button" variant="ghost" size="sm" onClick={() => setIsNewLocation(false)} className="h-7 text-[9px]">Cancel</Button>
                          <Button type="button" size="sm" onClick={handleAddNewLocation} className="h-7 text-[9px]">Save</Button>
                        </div>
                      </div>
                    )}
                  </div>

                  <FormField control={form.control} name="stock_name" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Package className="h-3.5 w-3.5" />Primary Stock *</FormLabel>
                      <FormControl><Input {...field} placeholder="e.g. Main Warehouse" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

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
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><ClipboardList className="h-3.5 w-3.5" />Opening Quantity</FormLabel>
                      <FormControl><Input type="number" {...field} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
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
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Inventory Opening Value</FormLabel>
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
                  </FormItem>
                )} />
              </div>

              {watchedCurrency !== 'USD' && (
                <FormField control={form.control} name="exchange_rate" render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><RefreshCw className="h-3.5 w-3.5" />Exchange Rate</FormLabel>
                    <FormControl><Input {...field} value={formatWithCommas(field.value)} onChange={(e) => { const val = e.target.value.replace(/,/g, ''); if (val === '' || /^\d*\.?\d*$/.test(val)) field.onChange(val); }} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                  </FormItem>
                )} />
              )}

              <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Total Value (USD)</FormLabel>
                  <FormControl><Input readOnly value={formatWithCommas(field.value)} className="h-10 bg-primary/5 border-primary/10 rounded-xl font-bold px-4 text-xs text-primary shadow-inner"/></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="unit_price_usd" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Derived Unit Price (USD)</FormLabel>
                  <FormControl><Input readOnly value={formatWithCommas(field.value)} className="h-10 bg-success/5 border-success/10 rounded-xl font-bold px-4 text-xs text-success shadow-inner"/></FormControl>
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
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><User className="h-3.5 w-3.5" />Recorded By</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} placeholder="Audit Official Name" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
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
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <MessageSquare className="h-3.5 w-3.5 text-primary"/>
              Remarks & Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Textarea placeholder="Any additional information about this spare part..." className="min-h-[120px] resize-none bg-slate-50/50 border-slate-200 rounded-2xl font-medium focus:bg-white transition-all py-3 text-xs" {...field} value={field.value ?? ''}/>
                  </FormControl>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <div className="flex justify-end pt-4 pb-10">
            <Button type="submit" size="lg" disabled={isSubmitting} className="min-w-[180px] h-12 rounded-xl shadow-lg font-bold text-sm bg-slate-900 hover:bg-slate-800 transition-all active:scale-95 uppercase tracking-widest">
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isSubmitting ? 'Archiving Records...' : 'Save Spare Part'}
            </Button>
        </div>
      </form>
    </Form>
  );
}
