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
import { CalendarIcon, Upload, ChevronsUpDown, Check, Loader2, PlusCircle, ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import type { SparePart, Category, Group, Location, Stock, Type, Uom, Currency, Department, Color, Subgroup, Project, Condition, Floor } from '@/types';
import { useEffect, useState, useRef } from 'react';
import { Textarea } from './ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';

const formSchema = z.object({
  group_id: z.string().min(1, 'Group is required.'),
  subgroup_id: z.string().optional(),
  item_code: z.string().optional().or(z.literal('')),
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  // Helper fields for the form, not in the DB
  category_id: z.string().optional(),
  // Asset specific fields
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
  license_plate: z.string().optional(),
  engine_no: z.string().optional(),
  vin: z.string().optional(),
  brand: z.string().optional(),
  vehicle_model: z.string().optional(),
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
  const [isOwnerSelectorOpen, setOwnerSelectorOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<EditPartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(part),
  });

  function getDefaultValues(partToEdit: SparePart | null): Partial<EditPartFormValues> {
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
  }

  const originalCurrency = form.watch('original_currency');
  const purchaseValue = form.watch('purchase_value');
  const exchangeRate = form.watch('exchange_rate');

  // Auto-calculate equivalent USD
  useEffect(() => {
    if (originalCurrency === 'USD') {
      form.setValue('equivalent_in_usd', purchaseValue || 0);
      form.setValue('exchange_rate', 1);
    } else if (purchaseValue && exchangeRate && exchangeRate > 0) {
      form.setValue('equivalent_in_usd', purchaseValue / exchangeRate);
    } else {
      form.setValue('equivalent_in_usd', undefined);
    }
  }, [originalCurrency, purchaseValue, exchangeRate, form]);

  useEffect(() => {
    form.reset(getDefaultValues(part));
  }, [part, form]);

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
        
        if (tableName === 'asset_parts') {
            promises.push(supabase.from('asset_parts').select('owner'));
        }

        const [
          { data: categoriesData, error: catError },
          { data: groupsData, error: grpError },
          { data: subgroupsData, error: subGrpError },
          { data: projectsData, error: projError },
          { data: typesData, error: typeError },
          { data: colorsData, error: colorError },
          { data: locationsData, error: locError },
          { data: departmentsData, error: deptError },
          { data: conditionsData, error: condError },
          { data: floorsData, error: floorError },
          assetFieldsResponse
        ] = await Promise.all(promises);

        if (catError || grpError || subGrpError || projError || typeError || colorError || locError || deptError || condError || floorError) {
          throw catError || grpError || subGrpError || projError || typeError || colorError || locError || deptError || condError || floorError;
        }
        
        setAllCategories(categoriesData || []);
        setAllGroups(groupsData || []);
        setAllSubgroups(subgroupsData || []);
        setProjects(projectsData || []);
        setTypes(typesData || []);
        setColors(colorsData || []);
        setLocations(locationsData || []);
        setDepartments(departmentsData || []);
        setConditions(conditionsData || []);
        setFloors(floorsData || []);

        if (assetFieldsResponse && assetFieldsResponse.data) {
            const data = assetFieldsResponse.data as { owner: string | null }[];
            setExistingOwners(Array.from(new Set(data.map(d => d.owner).filter(Boolean) as string[])));
        }
        
        const defaultVals = getDefaultValues(part);
        form.reset(defaultVals);
        
        if (defaultVals.category_id && groupsData) {
          const groupsForCategory = groupsData.filter(g => g.category_id === defaultVals.category_id);
          setFilteredGroups(groupsForCategory);
        }

        if (defaultVals.group_id && subgroupsData) {
          const subgroupsForGroup = subgroupsData.filter(sg => sg.group_id === defaultVals.group_id);
          setFilteredSubgroups(subgroupsForGroup);
        }
        
      } catch (error) {
        toast({ title: 'Error fetching form data', description: (error as Error).message, variant: 'destructive' });
      }
    };
    fetchFormData();
  }, [part, tableName, toast]);

  const handleCategoryChange = (categoryId: string) => {
    if (categoryId !== 'new') {
        form.setValue('category_id', categoryId);
        const groupsForCategory = allGroups.filter(g => g.category_id === categoryId);
        setFilteredGroups(groupsForCategory);
        form.setValue('group_id', '');
        form.setValue('subgroup_id', '');
    }
  };

  const handleGroupChange = (groupId: string) => {
    if (groupId !== 'new') {
        form.setValue('group_id', groupId);
        const subgroupsForGroup = allSubgroups.filter(sg => sg.group_id === groupId);
        setFilteredSubgroups(subgroupsForGroup);
        form.setValue('subgroup_id', '');
    }
  };
  
  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };
  
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated.");

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('images')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('images')
        .getPublicUrl(filePath);
      
      form.setValue('image_url', publicUrl, { shouldValidate: true });
      toast({ title: 'Image uploaded successfully!', description: 'The public URL has been set.' });

    } catch (error) {
      toast({ title: 'Upload Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsUploading(false);
      if(fileInputRef.current) fileInputRef.current.value = "";
    }
  };


  async function onSubmit(values: EditPartFormValues) {
    try {
      const { category_id, ...submissionValues } = values;

      const finalValues: { [key: string]: any } = {
        ...submissionValues,
        purchase_date: values.purchase_date ? values.purchase_date.toISOString() : null,
        receive_date: values.receive_date ? values.receive_date.toISOString() : null,
        end_of_life_date: values.end_of_life_date ? values.end_of_life_date.toISOString() : null,
        warranty_expiry: values.warranty_expiry ? values.warranty_expiry.toISOString() : null,
      };

      const uuidFields = ['location_id', 'stock_id', 'uom_id', 'type_id', 'color_id', 'department_id', 'group_id', 'subgroup_id', 'project_id', 'floor_id'];
      for (const field of uuidFields) {
          if (finalValues[field] === '') {
              finalValues[field] = null;
          }
      }

      if (tableName !== 'asset_parts') {
        const assetFields = [
          'type_id', 'color_id', 'department_id', 'owner', 'asset_po_number', 
          'purchase_value', 'purchase_date', 'receive_date', 'expire_date', 
          'depreciation', 'end_of_life_date', 'exchange_rate', 'equivalent_in_usd',
          'supplier', 'minimum_quantity', 'cpu', 'gpu', 'operating_system', 
          'ram', 'screen_size', 'storage_size', 'notes',
          'asset_name', 'serial_number', 'warranty_expiry', 'order_number',
          'status', 'condition', 'floor_id',
          'license_plate', 'engine_no', 'vin', 'brand', 'vehicle_model', 'year', 'mileage'
        ];
        assetFields.forEach(field => delete finalValues[field]);
      }

      const { error } = await supabase
        .from(tableName)
        .update(finalValues)
        .eq('id', part.id);

      if (error) throw error;

      toast({ title: 'Success!', description: 'Part has been updated.' });
      onPartUpdated();
    } catch (error) {
      toast({
        title: 'Error updating part',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }
  
  const isAsset = tableName === 'asset_parts';

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle>Asset Information</CardTitle>
            <CardDescription>
              Basic details to identify the asset.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <FormField control={form.control} name="item_code" render={({ field }) => (<FormItem><FormLabel>Item Code</FormLabel><FormControl><Input {...field} value={field.value ?? ''} disabled/></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name *</FormLabel><FormControl><Input placeholder="e.g. Dell XPS 15 Laptop" {...field} value={field.value ?? ''}/></FormControl><FormMessage /></FormItem>)}/>
              <FormField control={form.control} name="asset_name" render={({ field }) => (<FormItem><FormLabel>Asset Name</FormLabel><FormControl><Input placeholder="e.g. IT-LAP-001" {...field} value={field.value ?? ''}/></FormControl><FormMessage /></FormItem>)}/>
              <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Image</FormLabel><FormControl><div className="flex items-center gap-2"><Input placeholder="Image URL or upload" {...field} className="flex-grow" value={field.value ?? ''}/><input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" /><Button type="button" size="icon" variant="outline" onClick={handleUploadClick} disabled={isUploading}>{isUploading ? <Loader2 className="h-4 w-4 animate-spin"/> : <Upload className="h-4 w-4"/>}</Button></div></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="category_id" render={({ field }) => ( <FormItem><FormLabel>Category</FormLabel><Select onValueChange={handleCategoryChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger></FormControl><SelectContent>{allCategories.map((cat) => (<SelectItem key={cat.id} value={cat.id}>{cat.name} ({cat.code})</SelectItem>))}</Select><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="group_id" render={({ field }) => (<FormItem><FormLabel>Group</FormLabel><Select onValueChange={handleGroupChange} value={field.value} disabled={!form.getValues('category_id')}><FormControl><SelectTrigger><SelectValue placeholder="Select a group" /></SelectTrigger></FormControl><SelectContent>{filteredGroups.map((group) => (<SelectItem key={group.id} value={group.id}>{group.name} ({group.code})</SelectItem>))}</Select><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="brand" render={({ field }) => (<FormItem><FormLabel>Brand</FormLabel><FormControl><Input placeholder="e.g. Toyota" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="vehicle_model" render={({ field }) => (<FormItem><FormLabel>Model</FormLabel><FormControl><Input placeholder="e.g. Hilux" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="serial_number" render={({ field }) => (<FormItem><FormLabel>Serial Number</FormLabel><FormControl><Input placeholder="Serial Number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="color_id" render={({ field }) => (<FormItem><FormLabel>Color</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select color" /></SelectTrigger></FormControl><SelectContent>{colors.map((color) => (<SelectItem key={color.id} value={color.id}>{color.name}</SelectItem>))}</Select><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="size" render={({ field }) => (<FormItem><FormLabel>Size</FormLabel><FormControl><Input placeholder="e.g. Large, 42, 100x50" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="condition" render={({ field }) => (<FormItem><FormLabel>Condition</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select Condition" /></SelectTrigger></FormControl><SelectContent>{conditions.map((c) => (<SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>))}</Select><FormMessage /></FormItem>)}/>
          </CardContent>
        </Card>
        
        {isAsset && (
             <Card>
                <CardHeader>
                    <CardTitle>Finance Information</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="space-y-2">
                    <FormLabel>Purchase Cost</FormLabel>
                    <div className="flex items-start">
                        <FormField
                        control={form.control}
                        name="original_currency"
                        render={({ field }) => (
                            <FormItem className="w-[100px]">
                            <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                <SelectTrigger className="rounded-r-none">
                                    <SelectValue />
                                </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                <SelectItem value="USD">USD</SelectItem>
                                <SelectItem value="LAK">LAK</SelectItem>
                                <SelectItem value="THB">THB</SelectItem>
                                </SelectContent>
                            </Select>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                        <FormField
                        control={form.control}
                        name="purchase_value"
                        render={({ field }) => (
                            <FormItem className="flex-1">
                            <FormControl>
                                <Input
                                type="number"
                                step="0.01"
                                placeholder="e.g. 1200.50"
                                className="rounded-l-none"
                                {...field}
                                value={field.value ?? ''}
                                />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                    </div>
                  </div>

                  {originalCurrency !== 'USD' && (
                    <>
                      <FormField control={form.control} name="exchange_rate" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Exchange Rate (1 USD = ? {originalCurrency})</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.000001" placeholder="e.g. 23000" {...field} value={field.value ?? ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="equivalent_in_usd" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Final USD</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" readOnly className="bg-muted" {...field} value={field.value ? field.value.toFixed(2) : ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </>
                  )}

                  <FormField control={form.control} name="asset_po_number" render={({ field }) => (<FormItem><FormLabel>Asset PO Number</FormLabel><FormControl><Input placeholder="e.g. PO12345" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="depreciation" render={({ field }) => (<FormItem><FormLabel>Depreciation (%)</FormLabel><FormControl><Input type="number" placeholder="e.g. 10" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="end_of_life_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>End of Life</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? format(new Date(field.value), 'PPP') : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="warranty_expiry" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Warranty Expiry</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? (format(new Date(field.value), 'PPP')) : (<span>Pick a date</span>)}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="receive_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Receive Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? (format(new Date(field.value), 'PPP')) : (<span>Pick a date</span>)}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                </CardContent>
            </Card>
        )}
        
        {isAsset && (
             <Card>
                <CardHeader><CardTitle>Location Information</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <FormField control={form.control} name="owner" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Owner</FormLabel><Popover open={isOwnerSelectorOpen} onOpenChange={setOwnerSelectorOpen}><PopoverTrigger asChild><FormControl><Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>{field.value || 'Select or type owner...'}<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search owner..." onValueChange={field.onChange} /><CommandList><CommandEmpty>No owners found. Type to add new.</CommandEmpty><CommandGroup>{existingOwners.map((owner) => (<CommandItem key={owner} value={owner} onSelect={() => { form.setValue('owner', owner); setOwnerSelectorOpen(false); }}><Check className={cn('mr-2 h-4 w-4', owner === field.value ? 'opacity-100' : 'opacity-0')} />{owner}</CommandItem>))}</CommandGroup></CommandList></Command></PopoverContent></Popover><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="department_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Department/Section</FormLabel><div className="flex gap-2 items-end"><Select onValueChange={field.onChange} value={field.value || ''}><FormControl><SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger></FormControl><SelectContent>{departments.map((dept) => (<SelectItem key={dept.id} value={dept.id}>{dept.name} ({dept.code})</SelectItem>))}</Select></div><FormMessage /></FormItem>)} />
                  
                  <FormField control={form.control} name="location_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Location</FormLabel><div className="flex gap-2 items-end"><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger></FormControl><SelectContent>{locations.map((loc) => (<SelectItem key={loc.id} value={loc.id}>{loc.name} ({loc.code})</SelectItem>))}</Select></div><FormMessage /></FormItem>)} />
                  
                  <FormField control={form.control} name="floor_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Floor</FormLabel><div className="flex gap-2 items-end"><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select floor" /></SelectTrigger></FormControl><SelectContent>{floors.map((floor) => (<SelectItem key={floor.id} value={floor.id}>{floor.name} ({floor.code})</SelectItem>))}</Select></div><FormMessage /></FormItem>)} />

                  <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Any additional notes..." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              </CardContent>
            </Card>
        )}

        {isAsset && (
          <>
            <Card>
                <CardHeader>
                    <CardTitle>Specification</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <FormField
                      control={form.control}
                      name="cpu"
                      render={({ field }) => (
                      <FormItem>
                          <FormLabel>CPU</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                              <SelectTrigger>
                              <SelectValue placeholder="Select a CPU" />
                              </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                              <SelectItem value="Core i3">Core i3</SelectItem>
                              <SelectItem value="Core i5">Core i5</SelectItem>
                              <SelectItem value="Core i7">Core i7</SelectItem>
                              <SelectItem value="Core i9">Core i9</SelectItem>
                          </SelectContent>
                          </Select>
                          <FormMessage />
                      </FormItem>
                      )}
                  />
                  <FormField control={form.control} name="gpu" render={({ field }) => (<FormItem><FormLabel>GPU</FormLabel><FormControl><Input placeholder="e.g. NVIDIA RTX 3050" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="ram" render={({ field }) => (<FormItem><FormLabel>RAM</FormLabel><FormControl><Input placeholder="e.g. 16GB" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="screen_size" render={({ field }) => (<FormItem><FormLabel>Screen Size</FormLabel><FormControl><Input placeholder="e.g. 15.6 inches" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="storage_size" render={({ field }) => (<FormItem><FormLabel>Storage</FormLabel><FormControl><Input placeholder="e.g. 512GB SSD" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="operating_system" render={({ field }) => (<FormItem><FormLabel>OS</FormLabel><FormControl><Input placeholder="e.g. Windows 11" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Vehicle Specification</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <FormField control={form.control} name="license_plate" render={({ field }) => (<FormItem><FormLabel>License Plate</FormLabel><FormControl><Input placeholder="License Plate" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="engine_no" render={({ field }) => (<FormItem><FormLabel>Engine No</FormLabel><FormControl><Input placeholder="Engine No" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="vin" render={({ field }) => (<FormItem><FormLabel>VIN</FormLabel><FormControl><Input placeholder="VIN" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="year" render={({ field }) => (<FormItem><FormLabel>Year</FormLabel><FormControl><Input type="number" placeholder="e.g. 2023" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="mileage" render={({ field }) => (<FormItem><FormLabel>Mileage</FormLabel><FormControl><Input type="number" placeholder="e.g. 10000" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                </CardContent>
            </Card>
          </>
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