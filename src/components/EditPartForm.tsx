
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
import { CalendarIcon, Upload, ChevronsUpDown, Check, Loader2, Save, ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import type { SparePart, Category, Group, Location, Type, Color, Subgroup, Project, Condition, Floor } from '@/types';
import { useEffect, useState, useRef } from 'react';
import { Textarea } from './ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

const formSchema = z.object({
  group_id: z.string().min(1, 'Group is required.'),
  subgroup_id: z.string().optional(),
  item_code: z.string().optional().or(z.literal('')),
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  category_id: z.string().optional(),
  type_id: z.string().optional(),
  color_id: z.string().optional(),
  department_id: z.string().optional(),
  owner: z.string().optional().or(z.literal('')),
  status: z.string().optional().or(z.literal('')),
  asset_po_number: z.string().optional().or(z.literal('')),
  purchase_value: z.coerce.number().optional(),
  purchase_date: z.date().optional(),
  receive_date: z.date().optional(),
  depreciation: z.coerce.number().optional(),
  exchange_rate: z.coerce.number().optional(),
  equivalent_in_usd: z.coerce.number().optional(),
  end_of_life_date: z.date().optional(),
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
  floor_id: z.string().optional(),
  condition: z.string().optional(),
  original_currency: z.string().optional(),
  brand: z.string().optional(),
  vehicle_model: z.string().optional(),
  license_plate: z.string().optional(),
  engine_no: z.string().optional(),
  vin: z.string().optional(),
  year: z.coerce.number().optional(),
  mileage: z.coerce.number().optional(),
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
  const [existingOwners, setExistingOwners] = useState<string[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [isOwnerSelectorOpen, setOwnerSelectorOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getDefaultValues = (partToEdit: SparePart | null): Partial<EditPartFormValues> => {
    if (!partToEdit) return {};
    const values: Partial<EditPartFormValues> = {};
    for (const key in formSchema.shape) {
        if (key in partToEdit) {
            const partKey = key as keyof SparePart;
            const value = partToEdit[partKey];
            const isDateField = ['record_date', 'purchase_date', 'receive_date', 'expire_date', 'end_of_life_date', 'warranty_expiry'].includes(key);
            
            if (isDateField) {
                (values as any)[key] = value ? new Date(value as string) : undefined;
            } else if (value !== null && value !== undefined) {
              (values as any)[key] = value;
            } else {
              (values as any)[key] = '';
            }
        }
    }
    if (partToEdit.groups) {
      (values as any)['category_id'] = partToEdit.groups.category_id;
    }
    return values;
  };

  const form = useForm<EditPartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(part),
  });

  const originalCurrency = form.watch('original_currency');
  const purchaseValue = form.watch('purchase_value');
  const exchangeRate = form.watch('exchange_rate');

  useEffect(() => {
    if (originalCurrency === 'USD') {
      form.setValue('equivalent_in_usd', purchaseValue || 0);
      form.setValue('exchange_rate', 1);
    } else if (purchaseValue && exchangeRate && exchangeRate > 0) {
      form.setValue('equivalent_in_usd', purchaseValue / exchangeRate);
    } else {
      form.setValue('equivalent_in_usd', 0);
    }
  }, [originalCurrency, purchaseValue, exchangeRate, form]);

  useEffect(() => {
    const defaultVals = getDefaultValues(part);
    form.reset(defaultVals);
    if (defaultVals.category_id) {
        setFilteredGroups(allGroups.filter(g => g.category_id === defaultVals.category_id));
    }
  }, [part, form, allGroups]);

  useEffect(() => {
    const fetchFormData = async () => {
      try {
        const [catRes, grpRes, subRes, projRes, typeRes, colRes, locRes, depRes, condRes, floorRes, assetRes] = await Promise.all([
          supabase.from('categories').select('*'),
          supabase.from('groups').select('*'),
          supabase.from('subgroups').select('*'),
          supabase.from('projects').select('*'),
          supabase.from('types').select('*').eq('category', 'A-TYPE'),
          supabase.from('colors').select('*'),
          supabase.from('locations').select('*'),
          supabase.from('departments').select('*'),
          supabase.from('conditions').select('*'),
          supabase.from('floors').select('*'),
          tableName === 'asset_parts' ? supabase.from('asset_parts').select('owner') : Promise.resolve({ data: [] }),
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
        if (assetRes.data) {
            setExistingOwners(Array.from(new Set(assetRes.data.map((d: any) => d.owner).filter(Boolean) as string[])));
        }
      } catch (error) {
        toast({ title: 'Error fetching form data', description: (error as Error).message, variant: 'destructive' });
      }
    };
    fetchFormData();
  }, [part, tableName, toast]);

  const handleCategoryChange = (categoryId: string) => {
    form.setValue('category_id', categoryId);
    setFilteredGroups(allGroups.filter(g => g.category_id === categoryId));
    form.setValue('group_id', '');
    form.setValue('subgroup_id', '');
  };

  const handleGroupChange = (groupId: string) => {
    form.setValue('group_id', groupId);
  };
  
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const fileName = `${user.id}-${Date.now()}.${file.name.split('.').pop()}`;
      const { error: uploadError } = await supabase.storage.from('images').upload(fileName, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(fileName);
      form.setValue('image_url', publicUrl, { shouldValidate: true });
    } catch (error) {
      toast({ title: 'Upload Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsUploading(false);
    }
  };

  async function onSubmit(values: EditPartFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { category_id, ...submissionValues } = values;
      const finalValues: { [key: string]: any } = {
        ...submissionValues,
        purchase_date: values.purchase_date ? values.purchase_date.toISOString() : null,
        receive_date: values.receive_date ? values.receive_date.toISOString() : null,
        end_of_life_date: values.end_of_life_date ? values.end_of_life_date.toISOString() : null,
        warranty_expiry: values.warranty_expiry ? values.warranty_expiry.toISOString() : null,
      };

      const uuidFields = ['location_id', 'type_id', 'color_id', 'department_id', 'group_id', 'subgroup_id', 'project_id', 'floor_id'];
      uuidFields.forEach(field => {
        if (finalValues[field] === '' || finalValues[field] === 'new') {
          finalValues[field] = null;
        }
      });

      const { error } = await supabase.from(tableName).update(finalValues).eq('id', part.id);
      if (error) throw error;
      toast({ title: 'Success!' });
      onPartUpdated();
    } catch (error) {
      toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    }
  }
  
  const isAsset = tableName === 'asset_parts';

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <Card>
          <CardHeader><CardTitle>Asset Information</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <FormField control={form.control} name="item_code" render={({ field }) => (<FormItem><FormLabel>Item Code</FormLabel><FormControl><Input {...field} value={field.value ?? ''} disabled/></FormControl></FormItem>)} />
              <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name *</FormLabel><FormControl><Input {...field} value={field.value ?? ''}/></FormControl></FormItem>)} />
              <FormField control={form.control} name="asset_name" render={({ field }) => (<FormItem><FormLabel>Asset Name</FormLabel><FormControl><Input {...field} value={field.value ?? ''}/></FormControl></FormItem>)} />
              <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Image</FormLabel><FormControl><div className="flex gap-2"><Input {...field} className="flex-1" value={field.value ?? ''} /><input type="file" ref={fileInputRef} className="hidden" onChange={handleFileSelect} /><Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isUploading}><Upload className="h-4 w-4" /></Button></div></FormControl></FormItem>)} />
              
              <FormField control={form.control} name="category_id" render={({ field }) => ( 
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <Select onValueChange={handleCategoryChange} value={field.value ?? ''}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {allCategories.map((cat) => (<SelectItem key={cat.id} value={cat.id}>{cat.name} ({cat.code})</SelectItem>))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="group_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Group</FormLabel>
                  <Select onValueChange={handleGroupChange} value={field.value ?? ''} disabled={!form.getValues('category_id')}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select a group" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {filteredGroups.map((group) => (<SelectItem key={group.id} value={group.id}>{group.name} ({group.code})</SelectItem>))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="serial_number" render={({ field }) => (<FormItem><FormLabel>Serial Number</FormLabel><FormControl><Input {...field} value={field.value ?? ''}/></FormControl></FormItem>)} />
              
              <FormField control={form.control} name="color_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Color</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select color" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {colors.map((color) => (<SelectItem key={color.id} value={color.id}>{color.name}</SelectItem>))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="size" render={({ field }) => (<FormItem><FormLabel>Size</FormLabel><FormControl><Input placeholder="e.g. Large, 42, 100x50" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
              
              <FormField control={form.control} name="condition" render={({ field }) => (
                <FormItem>
                  <FormLabel>Condition</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select Condition" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {conditions.map((c) => (<SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}/>
          </CardContent>
        </Card>
        
        {isAsset && (
             <Card>
                <CardHeader><CardTitle>Finance Information</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="space-y-2">
                    <FormLabel>Purchase Cost</FormLabel>
                    <div className="flex items-start">
                        <FormField control={form.control} name="original_currency" render={({ field }) => (
                            <FormItem className="w-[100px]">
                            <Select onValueChange={field.onChange} value={field.value ?? ''}>
                                <FormControl><SelectTrigger className="rounded-r-none"><SelectValue /></SelectTrigger></FormControl>
                                <SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="LAK">LAK</SelectItem><SelectItem value="THB">THB</SelectItem></SelectContent>
                            </Select>
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="purchase_value" render={({ field }) => (<FormItem className="flex-1"><FormControl><Input type="number" step="0.01" className="rounded-l-none" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                    </div>
                  </div>
                  {originalCurrency !== 'USD' && (
                    <>
                      <FormField control={form.control} name="exchange_rate" render={({ field }) => (<FormItem><FormLabel>Exchange Rate</FormLabel><FormControl><Input type="number" step="0.000001" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (<FormItem><FormLabel>COST USD</FormLabel><FormControl><Input type="number" step="0.01" readOnly className="bg-muted" value={field.value ? Number(field.value).toFixed(2) : ''} /></FormControl></FormItem>)} />
                    </>
                  )}
                  <FormField control={form.control} name="asset_po_number" render={({ field }) => (<FormItem><FormLabel>Asset PO Number</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                  <FormField control={form.control} name="end_of_life_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>End of Life</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full justify-start text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? format(new Date(field.value), 'PPP') : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} /></PopoverContent></Popover></FormItem>)} />
                  <FormField control={form.control} name="warranty_expiry" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Warranty Expiry</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? (format(new Date(field.value), 'PPP')) : (<span>Pick a date</span>)}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} /></PopoverContent></Popover></FormItem>)} />
                  <FormField control={form.control} name="receive_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Receive Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? (format(new Date(field.value), 'PPP')) : (<span>Pick a date</span>)}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} /></PopoverContent></Popover></FormItem>)} />
                </CardContent>
            </Card>
        )}
        
        {isAsset && (
             <Card>
                <CardHeader><CardTitle>Location Information</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <FormField control={form.control} name="owner" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Owner</FormLabel><Popover open={isOwnerSelectorOpen} onOpenChange={setOwnerSelectorOpen}><PopoverTrigger asChild><FormControl><Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>{field.value || 'Select owner...'}<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search owner..." onValueChange={field.onChange} /><CommandList><CommandEmpty>No owners found.</CommandEmpty><CommandGroup>{existingOwners.map((owner) => (<CommandItem key={owner} value={owner} onSelect={() => { form.setValue('owner', owner); setOwnerSelectorOpen(false); }}><Check className={cn('mr-2 h-4 w-4', owner === field.value ? 'opacity-100' : 'opacity-0')} />{owner}</CommandItem>))}</CommandGroup></CommandList></Command></PopoverContent></Popover></FormItem>)} />
                  
                  <FormField control={form.control} name="department_id" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Department</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {departments.map((dept) => (<SelectItem key={dept.id} value={dept.id}>{dept.name} ({dept.code})</SelectItem>))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="location_id" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {locations.map((loc) => (<SelectItem key={loc.id} value={loc.id}>{loc.name} ({loc.code})</SelectItem>))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="floor_id" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Floor</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select floor" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {floors.map((floor) => (<SelectItem key={floor.id} value={floor.id}>{floor.name} ({floor.code})</SelectItem>))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Notes" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
              </CardContent>
            </Card>
        )}

        {isAsset && (
             <Card>
                <CardHeader><CardTitle>Technical Specifications</CardTitle></CardHeader>
                <CardContent className="space-y-6">
                  <Collapsible className="space-y-2">
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg bg-slate-100 px-4 py-3 text-left text-base font-semibold shadow-sm hover:bg-slate-200/80 data-[state=open]:rounded-b-none dark:bg-slate-800 dark:hover:bg-slate-700/80">
                      Computer Specifications
                      <ChevronDown className="h-4 w-4 transition-transform data-[state=open]:rotate-180" />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-4 border px-4 pt-4 pb-6 rounded-b-lg grid grid-cols-1 md:grid-cols-2 gap-x-6">
                      <FormField control={form.control} name="cpu" render={({ field }) => (
                        <FormItem>
                          <FormLabel>CPU</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value ?? ''}>
                            <FormControl><SelectTrigger><SelectValue placeholder="Select CPU" /></SelectTrigger></FormControl>
                            <SelectContent>
                              <SelectItem value="Core i3">Core i3</SelectItem>
                              <SelectItem value="Core i5">Core i5</SelectItem>
                              <SelectItem value="Core i7">Core i7</SelectItem>
                              <SelectItem value="Core i9">Core i9</SelectItem>
                              <SelectItem value="Apple M1">Apple M1</SelectItem>
                              <SelectItem value="Apple M2">Apple M2</SelectItem>
                              <SelectItem value="Apple M3">Apple M3</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="gpu" render={({ field }) => (<FormItem><FormLabel>GPU</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="ram" render={({ field }) => (<FormItem><FormLabel>RAM</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="storage_size" render={({ field }) => (<FormItem><FormLabel>Storage</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="operating_system" render={({ field }) => (<FormItem><FormLabel>OS</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="screen_size" render={({ field }) => (<FormItem><FormLabel>Screen Size</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                    </CollapsibleContent>
                  </Collapsible>

                  <Collapsible className="space-y-2">
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg bg-slate-100 px-4 py-3 text-left text-base font-semibold shadow-sm hover:bg-slate-200/80 data-[state=open]:rounded-b-none dark:bg-slate-800 dark:hover:bg-slate-700/80">
                      Vehicle Specifications
                      <ChevronDown className="h-4 w-4 transition-transform data-[state=open]:rotate-180" />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-4 border px-4 pt-4 pb-6 rounded-b-lg grid grid-cols-1 md:grid-cols-2 gap-x-6">
                      <FormField control={form.control} name="brand" render={({ field }) => (<FormItem><FormLabel>Brand</FormLabel><FormControl><Input placeholder="e.g. Toyota" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="vehicle_model" render={({ field }) => (<FormItem><FormLabel>Model</FormLabel><FormControl><Input placeholder="e.g. Hilux" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="year" render={({ field }) => (<FormItem><FormLabel>Year</FormLabel><FormControl><Input type="number" placeholder="e.g. 2024" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="license_plate" render={({ field }) => (<FormItem><FormLabel>License Plate</FormLabel><FormControl><Input placeholder="e.g. ABC-1234" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="engine_no" render={({ field }) => (<FormItem><FormLabel>Engine No.</FormLabel><FormControl><Input placeholder="Engine serial number" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="vin" render={({ field }) => (<FormItem><FormLabel>VIN</FormLabel><FormControl><Input placeholder="Vehicle Identification Number" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                      <FormField control={form.control} name="mileage" render={({ field }) => (<FormItem><FormLabel>Mileage (km)</FormLabel><FormControl><Input type="number" placeholder="Current mileage" {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                    </CollapsibleContent>
                  </Collapsible>
                </CardContent>
            </Card>
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Updating...' : 'Update Part'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
