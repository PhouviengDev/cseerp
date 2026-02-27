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
  FormDescription,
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
import { CalendarIcon, Upload, ChevronsUpDown, Check, Loader2, PlusCircle, ChevronDown, Save } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState, useRef } from 'react';
import type { SparePart, Category, Group, Location, Stock, Type, Uom, Currency, Department, Color, Subgroup, Project, Condition, Floor } from '@/types';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Textarea } from './ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

const formSchema = z.object({
  group_id: z.string().min(1, 'Group is required.'),
  subgroup_id: z.string().optional(),
  item_code: z.string().optional().or(z.literal('')),
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  category_id: z.string().optional(),
  type_id: z.string().optional(),
  color_id: z.string().optional(),
  owner: z.string().optional().or(z.literal('')),
  asset_po_number: z.string().optional().or(z.literal('')),
  purchase_value: z.coerce.number().optional(),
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
  department_id: z.string().optional(),
  floor_id: z.string().optional(),
  status: z.string().optional().or(z.literal('')),
  condition: z.string().optional(),
  original_currency: z.string().optional(),
  license_plate: z.string().optional(),
  engine_no: z.string().optional(),
  vin: z.string().optional(),
  brand: z.string().optional(),
  vehicle_model: z.string().optional(),
  year: z.coerce.number().optional(),
  mileage: z.coerce.number().optional(),
});

type CreatePartFormValues = z.infer<typeof formSchema>;

interface CreatePartFormProps {
  onPartCreated: () => void;
  tableName: 'spare_parts' | 'inventory_parts' | 'asset_parts';
  partToClone?: SparePart | null;
}

export function CreatePartForm({ onPartCreated, tableName, partToClone }: CreatePartFormProps) {
  const { toast } = useToast();
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [allSubgroups, setAllSubgroups] = useState<Subgroup[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [colors, setColors] = useState<Color[]>([]);
  const [existingOwners, setExistingOwners] = useState<string[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);
  const [filteredSubgroups, setFilteredSubgroups] = useState<Subgroup[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  
  const [isNewProject, setIsNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectCode, setNewProjectCode] = useState('');

  const [isNewCategory, setIsNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryCode, setNewCategoryCode] = useState('');
  
  const [isNewGroup, setIsNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCode, setNewGroupCode] = useState('');

  const [isNewType, setIsNewType] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeCode, setNewTypeCode] = useState('');

  const [isNewLocation, setIsNewLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationCode, setNewLocationCode] = useState('');

  const [isNewDepartment, setIsNewDepartment] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [newDepartmentCode, setNewDepartmentCode] = useState('');

  const [isNewFloor, setIsNewFloor] = useState(false);
  const [newFloorName, setNewFloorName] = useState('');
  const [newFloorCode, setNewFloorCode] = useState('');

  const [isOwnerSelectorOpen, setOwnerSelectorOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isItemCodeManuallyEdited, setIsItemCodeManuallyEdited] = useState(false);

  const getDefaultValues = (part: SparePart | null | undefined): Partial<CreatePartFormValues> => {
    const baseDefaults: Partial<CreatePartFormValues> = {
        item_name: '',
        original_currency: 'USD',
        receive_date: new Date(),
        owner: '',
        department_id: '',
        floor_id: '',
        location_id: '',
    };

    if (!part) return baseDefaults;

    const clonedValues: Partial<CreatePartFormValues> = {};
    for (const key in formSchema.shape) {
        if (key in part) {
            const partKey = key as keyof SparePart;
            const value = part[partKey];
            const isDateField = ['record_date', 'purchase_date', 'receive_date', 'expire_date', 'end_of_life_date', 'warranty_expiry'].includes(key);

            if (['asset_name', 'serial_number', 'item_code', 'owner', 'department_id', 'floor_id', 'location_id'].includes(key)) {
                continue;
            }

            if (isDateField && value) {
                (clonedValues as any)[key] = new Date(value as string);
            } else if (value !== null && value !== undefined) {
                (clonedValues as any)[key] = value;
            }
        }
    }

    if (part.groups?.category_id) {
        clonedValues.category_id = part.groups.category_id;
    }
    
    return { ...baseDefaults, ...clonedValues };
  };

  const form = useForm<CreatePartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(partToClone),
  });

  const projectId = form.watch('project_id');
  const typeId = form.watch('type_id');
  const groupId = form.watch('group_id');
  const originalCurrency = form.watch('original_currency');
  const purchaseValue = form.watch('purchase_value');
  const exchangeRate = form.watch('exchange_rate');

  useEffect(() => {
    if (originalCurrency === 'USD') {
      form.setValue('equivalent_in_usd', purchaseValue || 0);
      form.setValue('exchange_rate', 1);
    } else if (purchaseValue && exchangeRate && exchangeRate > 0) {
      form.setValue('equivalent_in_usd', purchaseValue / exchangeRate);
    }
  }, [originalCurrency, purchaseValue, exchangeRate, form]);

  useEffect(() => {
    const generateItemCode = async () => {
      if (isItemCodeManuallyEdited) return;
      if (!projectId || !typeId || !groupId || projectId === 'new' || typeId === 'new' || groupId === 'new') {
        form.setValue('item_code', '');
        return;
      }
      const projectCode = projects.find(p => p.id === projectId)?.code;
      const typeName = types.find(t => t.id === typeId)?.name;
      const groupCode = allGroups.find(g => g.id === groupId)?.code;

      if (projectCode && typeName && groupCode) {
          const prefix = `${projectCode}-${typeName}-${groupCode}-`;
          const { data, error } = await supabase.from(tableName).select('item_code').like('item_code', `${prefix}%`);
          if (error) return;

          let maxNumber = 0;
          if (data) {
              for (const item of data) {
                  if (item.item_code) {
                      const parts = item.item_code.split('-');
                      const numPart = parts[parts.length - 1];
                      const number = parseInt(numPart, 10);
                      if (!isNaN(number) && number > maxNumber) maxNumber = number;
                  }
              }
          }
          form.setValue('item_code', `${prefix}${String(maxNumber + 1).padStart(4, '0')}`);
      }
    };
    generateItemCode();
  }, [projectId, typeId, groupId, projects, types, allGroups, form, isItemCodeManuallyEdited, tableName]);

  useEffect(() => {
    const fetchFormData = async () => {
      try {
        const promises: any[] = [
          supabase.from('categories').select('*'),
          supabase.from('groups').select('*'),
          supabase.from('subgroups').select('*'),
          supabase.from('projects').select('*'),
          supabase.from('types').select('*'),
          supabase.from('colors').select('*'),
          supabase.from('locations').select('*'),
          supabase.from('departments').select('*'),
          supabase.from('conditions').select('*'),
          supabase.from('floors').select('*'),
        ];
        if (tableName === 'asset_parts') promises.push(supabase.from('asset_parts').select('owner'));

        const results = await Promise.all(promises);
        setAllCategories(results[0].data || []);
        setAllGroups(results[1].data || []);
        setAllSubgroups(results[2].data || []);
        setProjects(results[3].data || []);
        setTypes(results[4].data || []);
        setColors(results[5].data || []);
        setLocations(results[6].data || []);
        setDepartments(results[7].data || []);
        setConditions(results[8].data || []);
        setFloors(results[9].data || []);

        if (results[10]?.data) {
            setExistingOwners(Array.from(new Set(results[10].data.map((d: any) => d.owner).filter(Boolean) as string[])));
        }
      } catch (error) {
        toast({ title: 'Error fetching form data', description: (error as Error).message, variant: 'destructive' });
      }
    };
    fetchFormData();
  }, [toast, tableName]);

  const handleCategoryChange = (val: string) => {
    if (val === 'new') setIsNewCategory(true);
    else {
      setIsNewCategory(false);
      form.setValue('category_id', val);
      setFilteredGroups(allGroups.filter(g => g.category_id === val));
      form.setValue('group_id', '');
    }
  };

  const handleGroupChange = (val: string) => {
    if (val === 'new') setIsNewGroup(true);
    else {
      setIsNewGroup(false);
      form.setValue('group_id', val);
      setFilteredSubgroups(allSubgroups.filter(sg => sg.group_id === val));
    }
  };

  const handleLocationChange = (val: string) => {
    if (val === 'new') setIsNewLocation(true);
    else {
      setIsNewLocation(false);
      form.setValue('location_id', val);
    }
  };

  const handleDepartmentChange = (val: string) => {
    if (val === 'new') setIsNewDepartment(true);
    else {
      setIsNewDepartment(false);
      form.setValue('department_id', val);
    }
  };

  const handleFloorChange = (val: string) => {
    if (val === 'new') setIsNewFloor(true);
    else {
      setIsNewFloor(false);
      form.setValue('floor_id', val);
    }
  };

  const handleAddNewCategory = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase.from('categories').insert({ code: newCategoryCode, name: newCategoryName, user_id: user.id }).select().single();
    if (error) return toast({ title: 'Error', description: error.message, variant: 'destructive' });
    setAllCategories(prev => [...prev, data]);
    setIsNewCategory(false);
    handleCategoryChange(data.id);
  };

  const handleAddNewGroup = async () => {
    const catId = form.getValues('category_id');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !catId) return;
    const { data, error } = await supabase.from('groups').insert({ code: newGroupCode, name: newGroupName, category_id: catId, user_id: user.id }).select().single();
    if (error) return toast({ title: 'Error', description: error.message, variant: 'destructive' });
    setAllGroups(prev => [...prev, data]);
    setIsNewGroup(false);
    handleGroupChange(data.id);
  };

  const handleAddNewLocation = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase.from('locations').insert({ code: newLocationCode, name: newLocationName, user_id: user.id }).select().single();
    if (error) return toast({ title: 'Error', description: error.message, variant: 'destructive' });
    setLocations(prev => [...prev, data]);
    setIsNewLocation(false);
    form.setValue('location_id', data.id);
  };

  const handleAddNewDepartment = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase.from('departments').insert({ code: newDepartmentCode, name: newDepartmentName, user_id: user.id }).select().single();
    if (error) return toast({ title: 'Error', description: error.message, variant: 'destructive' });
    setDepartments(prev => [...prev, data]);
    setIsNewDepartment(false);
    form.setValue('department_id', data.id);
  };

  const handleAddNewFloor = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase.from('floors').insert({ code: newFloorCode, name: newFloorName, user_id: user.id }).select().single();
    if (error) return toast({ title: 'Error', description: error.message, variant: 'destructive' });
    setFloors(prev => [...prev, data]);
    setIsNewFloor(false);
    form.setValue('floor_id', data.id);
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
      form.setValue('image_url', publicUrl);
    } catch (error) {
      toast({ title: 'Upload Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsUploading(false);
    }
  };

  async function onSubmit(values: CreatePartFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { category_id, ...submissionValues } = values;
      const finalValues = {
        ...submissionValues,
        user_id: user.id,
        receive_date: values.receive_date?.toISOString(),
        end_of_life_date: values.end_of_life_date?.toISOString(),
        warranty_expiry: values.warranty_expiry?.toISOString(),
      };
      const { error } = await supabase.from(tableName).insert(finalValues);
      if (error) throw error;
      toast({ title: 'Success!' });
      onPartCreated();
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
              <FormField control={form.control} name="project_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Project</FormLabel>
                  <Select onValueChange={(v) => v === 'new' ? setIsNewProject(true) : field.onChange(v)} value={field.value}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                      <SelectItem value="new">+ New</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              {isNewProject && <div className="p-4 border rounded md:col-span-2 space-y-2"><Input placeholder="Code" value={newProjectCode} onChange={e => setNewProjectCode(e.target.value)} /><Input placeholder="Name" value={newProjectName} onChange={e => setNewProjectName(e.target.value)} /><Button type="button" onClick={async () => { const { data: { user } } = await supabase.auth.getUser(); if (!user) return; const { data, error } = await supabase.from('projects').insert({ code: newProjectCode, name: newProjectName, user_id: user.id }).select().single(); if (error) return; setProjects(prev => [...prev, data]); setIsNewProject(false); form.setValue('project_id', data.id); }}>Add</Button></div>}
              
              <FormField control={form.control} name="category_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <Select onValueChange={handleCategoryChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {allCategories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      <SelectItem value="new">+ New</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              {isNewCategory && <div className="p-4 border rounded md:col-span-2 space-y-2"><Input placeholder="Code" value={newCategoryCode} onChange={e => setNewCategoryCode(e.target.value)} /><Input placeholder="Name" value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} /><Button type="button" onClick={handleAddNewCategory}>Add</Button></div>}

              <FormField control={form.control} name="group_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Group</FormLabel>
                  <Select onValueChange={handleGroupChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select group" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {filteredGroups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                      <SelectItem value="new">+ New</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              {isNewGroup && <div className="p-4 border rounded md:col-span-2 space-y-2"><Input placeholder="Code" value={newGroupCode} onChange={e => setNewGroupCode(e.target.value)} /><Input placeholder="Name" value={newGroupName} onChange={e => setNewGroupName(e.target.value)} /><Button type="button" onClick={handleAddNewGroup}>Add</Button></div>}

              <FormField control={form.control} name="type_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {types.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="item_code" render={({ field }) => (<FormItem><FormLabel>Item Code</FormLabel><FormControl><Input {...field} onChange={e => { field.onChange(e); setIsItemCodeManuallyEdited(true); }} /></FormControl></FormItem>)} />
              <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name *</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>)} />
              <FormField control={form.control} name="serial_number" render={({ field }) => (<FormItem><FormLabel>Serial Number</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>)} />
              <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Image</FormLabel><FormControl><div className="flex gap-2"><Input {...field} className="flex-1" /><input type="file" ref={fileInputRef} className="hidden" onChange={handleFileSelect} /><Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isUploading}><Upload className="h-4 w-4" /></Button></div></FormControl></FormItem>)} />
              <FormField control={form.control} name="size" render={({ field }) => (<FormItem><FormLabel>Size</FormLabel><FormControl><Input placeholder="e.g. Large, 42, 100x50" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="condition" render={({ field }) => (
                <FormItem>
                  <FormLabel>Condition</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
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
                <div className="flex">
                  <FormField control={form.control} name="original_currency" render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger className="w-[100px] rounded-r-none"><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="LAK">LAK</SelectItem><SelectItem value="THB">THB</SelectItem></SelectContent>
                    </Select>
                  )} />
                  <FormField control={form.control} name="purchase_value" render={({ field }) => (<Input type="number" step="0.01" className="rounded-l-none" {...field} />)} />
                </div>
              </div>
              {originalCurrency !== 'USD' && (
                <>
                  <FormField control={form.control} name="exchange_rate" render={({ field }) => (<FormItem><FormLabel>Exchange Rate (1 USD = ? {originalCurrency})</FormLabel><FormControl><Input type="number" step="0.000001" {...field} /></FormControl></FormItem>)} />
                  <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (<FormItem><FormLabel>Final USD</FormLabel><FormControl><Input type="number" readOnly className="bg-muted" value={field.value ? field.value.toFixed(2) : ''} /></FormControl></FormItem>)} />
                </>
              )}
              <FormField control={form.control} name="depreciation" render={({ field }) => (<FormItem><FormLabel>Depreciation (%)</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>)} />
              <FormField control={form.control} name="receive_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Receive Date</FormLabel><Popover><PopoverTrigger asChild><Button variant="outline" className="w-full text-left font-normal">{field.value ? format(field.value, 'PPP') : <span>Pick date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} /></PopoverContent></Popover></FormItem>)} />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle>Location & Ownership</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
            <FormField control={form.control} name="location_id" render={({ field }) => (
              <FormItem>
                <FormLabel>Location</FormLabel>
                <Select onValueChange={handleLocationChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                    <SelectItem value="new">+ New</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            {isNewLocation && <div className="p-4 border rounded md:col-span-2 space-y-2"><Input placeholder="Code" value={newLocationCode} onChange={e => setNewLocationCode(e.target.value)} /><Input placeholder="Name" value={newLocationName} onChange={e => setNewLocationName(e.target.value)} /><Button type="button" onClick={handleAddNewLocation}>Add</Button></div>}
            
            <FormField control={form.control} name="department_id" render={({ field }) => (
              <FormItem>
                <FormLabel>Department</FormLabel>
                <Select onValueChange={handleDepartmentChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                    <SelectItem value="new">+ New</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            {isNewDepartment && <div className="p-4 border rounded md:col-span-2 space-y-2"><Input placeholder="Code" value={newDepartmentCode} onChange={e => setNewDepartmentCode(e.target.value)} /><Input placeholder="Name" value={newDepartmentName} onChange={e => setNewDepartmentName(e.target.value)} /><Button type="button" onClick={handleAddNewDepartment}>Add</Button></div>}

            <FormField control={form.control} name="floor_id" render={({ field }) => (
              <FormItem>
                <FormLabel>Floor</FormLabel>
                <Select onValueChange={handleFloorChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger><SelectValue placeholder="Select floor" /></SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {floors.map(f => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
                    <SelectItem value="new">+ New</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            {isNewFloor && <div className="p-4 border rounded md:col-span-2 space-y-2"><Input placeholder="Code" value={newFloorCode} onChange={e => setNewFloorCode(e.target.value)} /><Input placeholder="Name" value={newFloorName} onChange={e => setNewFloorName(e.target.value)} /><Button type="button" onClick={handleAddNewFloor}>Add</Button></div>}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save Part
          </Button>
        </div>
      </form>
    </Form>
  );
}
