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
import { CalendarIcon, Upload, Loader2, Save, ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState, useRef } from 'react';
import type { SparePart, Category, Group, Location, Type, Color, Project, Condition, Floor } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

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
}

export function CreatePartForm({ onPartCreated, tableName, partToClone }: CreatePartFormProps) {
  const { toast } = useToast();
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
  
  const [isNewProject, setIsNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectCode, setNewProjectCode] = useState('');
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryCode, setNewCategoryCode] = useState('');
  const [isNewGroup, setIsNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCode, setNewGroupCode] = useState('');
  const [isNewLocation, setIsNewLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationCode, setNewLocationCode] = useState('');
  const [isNewDepartment, setIsNewDepartment] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [newDepartmentCode, setNewDepartmentCode] = useState('');
  const [isNewFloor, setIsNewFloor] = useState(false);
  const [newFloorName, setNewFloorName] = useState('');
  const [newFloorCode, setNewFloorCode] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isItemCodeManuallyEdited, setIsItemCodeManuallyEdited] = useState(false);

  const getDefaultValues = (part: SparePart | null | undefined): Partial<CreatePartFormValues> => {
    const baseDefaults: Partial<CreatePartFormValues> = {
        item_name: '', item_code: '', image_url: '', category_id: '', group_id: '', type_id: '',
        color_id: '', owner: '', asset_po_number: '', purchase_value: 0, original_currency: 'USD',
        receive_date: new Date(), exchange_rate: 1, equivalent_in_usd: 0, notes: '', asset_name: '',
        serial_number: '', order_number: '', project_id: '', location_id: '', department_id: '',
        floor_id: '', status: '', condition: '', size: '', cpu: '', gpu: '', operating_system: '',
        ram: '', screen_size: '', storage_size: '', brand: '', vehicle_model: '',
        license_plate: '', engine_no: '', vin: '', year: 0, mileage: 0,
    };
    if (!part) return baseDefaults;
    const clonedValues: Partial<CreatePartFormValues> = {};
    for (const key in formSchema.shape) {
        if (key in part) {
            const value = (part as any)[key];
            const isDate = ['purchase_date', 'receive_date', 'end_of_life_date', 'warranty_expiry'].includes(key);
            if (['asset_name', 'serial_number', 'item_code', 'owner', 'department_id', 'floor_id', 'location_id'].includes(key)) continue;
            if (isDate && value) (clonedValues as any)[key] = new Date(value as string);
            else if (value !== null && value !== undefined) (clonedValues as any)[key] = value;
        }
    }
    if (part.groups?.category_id) clonedValues.category_id = part.groups.category_id;
    return { ...baseDefaults, ...clonedValues };
  };

  const form = useForm<CreatePartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(partToClone),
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
    }
  }, [originalCurrency, purchaseValue, exchangeRate, form]);

  useEffect(() => {
    const fetchFormData = async () => {
      try {
        const [catRes, grpRes, projRes, typeRes, colRes, locRes, depRes, condRes, floorRes] = await Promise.all([
          supabase.from('categories').select('*'), supabase.from('groups').select('*'),
          supabase.from('projects').select('*'), supabase.from('types').select('*').eq('category', 'A-TYPE'),
          supabase.from('colors').select('*'), supabase.from('locations').select('*'),
          supabase.from('departments').select('*'), supabase.from('conditions').select('*'),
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
      } catch (error) {
        console.error(error);
      }
    };
    fetchFormData();
  }, []);

  async function onSubmit(values: CreatePartFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const submissionValues: any = {
        ...values,
        user_id: user.id,
        receive_date: values.receive_date?.toISOString(),
        end_of_life_date: values.end_of_life_date?.toISOString(),
        warranty_expiry: values.warranty_expiry?.toISOString(),
      };
      const { category_id, ...finalValues } = submissionValues;
      const { error } = await supabase.from(tableName).insert(finalValues);
      if (error) throw error;
      toast({ title: 'Success!' });
      onPartCreated();
    } catch (error) {
      toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <Card>
          <CardHeader><CardTitle>Asset Information</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <FormField control={form.control} name="project_id" render={({ field }) => (<FormItem><FormLabel>Project</FormLabel><Select onValueChange={(v) => v === 'new' ? setIsNewProject(true) : field.onChange(v)} value={field.value ?? ''}><FormControl><SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger></FormControl><SelectContent>{projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}<SelectItem value="new">+ New</SelectItem></SelectContent></Select></FormItem>)} />
              <FormField control={form.control} name="category_id" render={({ field }) => (<FormItem><FormLabel>Category</FormLabel><Select onValueChange={v => { handleCategoryChange(v); field.onChange(v); }} value={field.value ?? ''}><FormControl><SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger></FormControl><SelectContent>{allCategories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}<SelectItem value="new">+ New</SelectItem></SelectContent></Select></FormItem>)} />
              <FormField control={form.control} name="group_id" render={({ field }) => (<FormItem><FormLabel>Group</FormLabel><Select onValueChange={field.onChange} value={field.value ?? ''}><FormControl><SelectTrigger><SelectValue placeholder="Select group" /></SelectTrigger></FormControl><SelectContent>{filteredGroups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}<SelectItem value="new">+ New</SelectItem></SelectContent></Select></FormItem>)} />
              <FormField control={form.control} name="item_code" render={({ field }) => (<FormItem><FormLabel>Item Code</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
              <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name *</FormLabel><FormControl><Input {...field} value={field.value ?? ''}/></FormControl></FormItem>)} />
              <FormField control={form.control} name="serial_number" render={({ field }) => (<FormItem><FormLabel>Serial Number</FormLabel><FormControl><Input {...field} value={field.value ?? ''}/></FormControl></FormItem>)} />
              <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Image URL</FormLabel><FormControl><Input {...field} value={field.value ?? ''}/></FormControl></FormItem>)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Finance Information</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <div className="flex gap-2 items-end">
                <FormField control={form.control} name="original_currency" render={({ field }) => (<FormItem className="w-24"><FormLabel>Currency</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="LAK">LAK</SelectItem><SelectItem value="THB">THB</SelectItem></SelectContent></Select></FormItem>)} />
                <FormField control={form.control} name="purchase_value" render={({ field }) => (<FormItem className="flex-1"><FormLabel>Cost</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl></FormItem>)} />
              </div>
              <FormField control={form.control} name="receive_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Receive Date</FormLabel><Popover><PopoverTrigger asChild><Button variant="outline" className="w-full text-left font-normal">{field.value ? format(field.value, 'PPP') : <span>Pick date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} /></PopoverContent></Popover></FormItem>)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Specifications</CardTitle></CardHeader>
          <CardContent className="space-y-6">
              <Collapsible className="space-y-2">
                <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg bg-slate-100 px-4 py-3 text-left font-semibold hover:bg-slate-200/80">Computer Details<ChevronDown className="h-4 w-4" /></CollapsibleTrigger>
                <CollapsibleContent className="space-y-4 border p-4 rounded-b-lg grid grid-cols-1 md:grid-cols-2 gap-x-6">
                  <FormField control={form.control} name="cpu" render={({ field }) => (<FormItem><FormLabel>CPU</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                  <FormField control={form.control} name="ram" render={({ field }) => (<FormItem><FormLabel>RAM</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                  <FormField control={form.control} name="storage_size" render={({ field }) => (<FormItem><FormLabel>Storage</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                  <FormField control={form.control} name="operating_system" render={({ field }) => (<FormItem><FormLabel>OS</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                </CollapsibleContent>
              </Collapsible>

              <Collapsible className="space-y-2">
                <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg bg-slate-100 px-4 py-3 text-left font-semibold hover:bg-slate-200/80">Vehicle Details<ChevronDown className="h-4 w-4" /></CollapsibleTrigger>
                <CollapsibleContent className="space-y-4 border p-4 rounded-b-lg grid grid-cols-1 md:grid-cols-2 gap-x-6">
                  <FormField control={form.control} name="brand" render={({ field }) => (<FormItem><FormLabel>Brand</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                  <FormField control={form.control} name="vehicle_model" render={({ field }) => (<FormItem><FormLabel>Model</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                  <FormField control={form.control} name="license_plate" render={({ field }) => (<FormItem><FormLabel>License Plate</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl></FormItem>)} />
                  <FormField control={form.control} name="mileage" render={({ field }) => (<FormItem><FormLabel>Mileage (km)</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? 0} /></FormControl></FormItem>)} />
                </CollapsibleContent>
              </Collapsible>
          </CardContent>
        </Card>

        <div className="flex justify-end"><Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save Part</Button></div>
      </form>
    </Form>
  );
}
