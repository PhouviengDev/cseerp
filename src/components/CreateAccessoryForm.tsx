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
import { CalendarIcon, Upload, ChevronsUpDown, Check, Loader2, Save } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState, useRef } from 'react';
import type { Group, Location, Department, Supplier, Type, Employee } from '@/types';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Textarea } from './ui/textarea';
import { Switch } from './ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { SupplierForm } from './SupplierForm';

const formatWithCommas = (value: string | number | undefined | null) => {
  if (value === undefined || value === null || value === '') return '';
  const stringValue = value.toString().replace(/,/g, '');
  const parts = stringValue.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
};

const formSchema = z.object({
  item_name: z.string().min(1, 'Accessory Name is required.'),
  group_id: z.string().min(1, 'Category is required.'),
  manufacturer: z.string().min(1, 'Manufacturer is required.'),
  supplier: z.string().min(1, 'Supplier is required.'),
  location_id: z.string().min(1, 'Location is required.'),
  department_id: z.string().optional(),
  model_number: z.string().optional(),
  order_number: z.string().optional(),
  purchase_date: z.date().optional(),
  purchase_value: z.coerce.number().optional(),
  quantity: z.coerce.number().min(1, 'Quantity is required.'),
  minimum_quantity: z.coerce.number().optional(),
  enable_qr_code: z.boolean().default(false),
  notes: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
  type_id: z.string().optional(),
});

type CreateAccessoryFormValues = z.infer<typeof formSchema>;

interface CreateAccessoryFormProps {
  onAccessoryCreated: () => void;
}

export function CreateAccessoryForm({ onAccessoryCreated }: CreateAccessoryFormProps) {
  const { toast } = useToast();
  const [groups, setGroups] = useState<Group[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [manufacturers, setManufacturers] = useState<string[]>([]);
  
  const [isNewGroup, setIsNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCode, setNewGroupCode] = useState('');
  
  const [isNewLocation, setIsNewLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationCode, setNewLocationCode] = useState('');

  const [isNewDepartment, setIsNewDepartment] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [newDepartmentCode, setNewDepartmentCode] = useState('');
  
  const [isNewSupplierDialogOpen, setNewSupplierDialogOpen] = useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<CreateAccessoryFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      item_name: '',
      group_id: '',
      manufacturer: '',
      supplier: '',
      location_id: '',
      department_id: '',
      model_number: '',
      order_number: '',
      purchase_value: 0,
      quantity: 1,
      minimum_quantity: 0,
      enable_qr_code: false,
      notes: '',
      image_url: '',
      type_id: '',
    },
  });

  useEffect(() => {
    async function fetchFormData() {
      try {
        const [
          { data: groupsData, error: grpError },
          { data: locationsData, error: locError },
          { data: departmentsData, error: deptError },
          { data: suppliersData, error: supError },
          { data: manufacturersData, error: manError },
          { data: typesData, error: typeError },
        ] = await Promise.all([
          supabase.from('groups').select('*, categories(id, name, code)'),
          supabase.from('locations').select('*'),
          supabase.from('departments').select('*'),
          supabase.from('suppliers').select('*'),
          supabase.from('accessories').select('manufacturer'),
          supabase.from('types').select('*').eq('category', 'A-TYPE'),
        ]);

        if (grpError || locError || deptError || supError || manError || typeError) {
          throw grpError || locError || deptError || supError || manError || typeError;
        }

        setGroups(groupsData as any[] || []);
        setLocations(locationsData || []);
        setDepartments(departmentsData || []);
        setSuppliers(suppliersData || []);
        setTypes(typesData || []);
        if (manufacturersData) {
            setManufacturers(Array.from(new Set(manufacturersData.map(m => m.manufacturer).filter(Boolean) as string[])));
        }
      } catch (error) {
        toast({ title: 'Error fetching form data', description: (error as Error).message, variant: 'destructive' });
      }
    }
    fetchFormData();
  }, [toast]);
  
  const handleGroupChange = (groupId: string) => {
    if (groupId === 'new') {
      setIsNewGroup(true);
      form.setValue('group_id', 'new');
    } else {
      setIsNewGroup(false);
      form.setValue('group_id', groupId);
    }
  };
  
  const handleLocationChange = (locationId: string) => {
    if (locationId === 'new') {
      setIsNewLocation(true);
      form.setValue('location_id', 'new');
    } else {
      setIsNewLocation(false);
      form.setValue('location_id', locationId);
    }
  };

  const handleDepartmentChange = (departmentId: string) => {
    if (departmentId === 'new') {
      setIsNewDepartment(true);
      form.setValue('department_id', 'new');
    } else {
      setIsNewDepartment(false);
      form.setValue('department_id', departmentId);
    }
  };
  
  const handleSupplierChange = (supplierName: string) => {
      if (supplierName === 'new') {
          setNewSupplierDialogOpen(true);
      } else {
          form.setValue('supplier', supplierName);
      }
  }

  const handleAddNewGroup = async () => {
    if (!newGroupCode || !newGroupName) {
      toast({ title: "Validation Error", description: "Please enter a code and name for the new category.", variant: "destructive" });
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const { data: assetCategory } = await supabase.from('categories').select('id').eq('code', 'A').single();

    const { data: newGroup, error } = await supabase.from('groups').insert({ code: newGroupCode, name: newGroupName, user_id: user.id, category_id: assetCategory?.id || null }).select().single();
    if (error) {
      toast({ title: "Error creating new category", description: error.message, variant: "destructive" });
      return;
    }
    setGroups(prev => [...prev, newGroup as any]);
    toast({ title: "Success", description: "New category created." });
    setIsNewGroup(false);
    setNewGroupCode('');
    setNewGroupName('');
    form.setValue('group_id', newGroup.id);
  };
  
  const handleAddNewLocation = async () => {
    if (!newLocationCode || !newLocationName) {
        toast({title: "Validation Error", description: "Please enter both a code and name for the new location.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newLocation, error} = await supabase.from('locations').insert({code: newLocationCode, name: newLocationName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error", description: error.message, variant: "destructive"});
        return;
    }
    setLocations(prev => [...prev, newLocation]);
    toast({title: "Success", description: "New location created."});
    setIsNewLocation(false);
    setNewLocationCode('');
    setNewLocationName('');
    form.setValue('location_id', newLocation.id);
  }

  const handleAddNewDepartment = async () => {
    if (!newDepartmentCode || !newDepartmentName) {
        toast({title: "Validation Error", description: "Please enter both a code and name for the new department.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newDepartment, error} = await supabase.from('departments').insert({code: newDepartmentCode, name: newDepartmentName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error creating new department", description: error.message, variant: "destructive"});
        return;
    }
    setDepartments(prev => [...prev, newDepartment]);
    toast({title: "Success", description: "New department created."});
    setIsNewDepartment(false);
    setNewDepartmentCode('');
    setNewDepartmentName('');
    form.setValue('department_id', newDepartment.id);
  }

  const handleSupplierCreated = (newSupplier?: Supplier) => {
    if(newSupplier && newSupplier.supplier_company_name) {
        setSuppliers(prev => [...prev, newSupplier]);
        form.setValue('supplier', newSupplier.supplier_company_name);
    }
    setNewSupplierDialogOpen(false);
  }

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
      const filePath = `accessories/${fileName}`;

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

  async function onSubmit(values: CreateAccessoryFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');

      const { enable_qr_code, quantity, ...submissionValues } = values;

      const itemCode = `ACC-${crypto.randomUUID().substring(0, 8).toUpperCase()}`;
      
      const accessoriesToInsert = [];

      for (let i = 0; i < quantity; i++) {
        const serialNumber = `${itemCode}-${String(i + 1).padStart(4, '0')}`;
        
        const accessoryData: any = {
          ...submissionValues,
          item_code: itemCode,
          serial_number: serialNumber,
          user_id: user.id,
          purchase_date: values.purchase_date?.toISOString() || null,
          type_id: values.type_id || null,
          item_barcode: enable_qr_code ? crypto.randomUUID() : undefined,
        };

        const uuidFields = ['group_id', 'location_id', 'department_id', 'type_id'];
        uuidFields.forEach(field => {
          if (accessoryData[field] === '' || accessoryData[field] === 'new') {
            accessoryData[field] = null;
          }
        });

        accessoriesToInsert.push(accessoryData);
      }

      const { error } = await supabase.from('accessories').insert(accessoriesToInsert);

      if (error) throw error;
      
      toast({ title: 'Success!', description: `${quantity} ${quantity > 1 ? 'accessories have' : 'accessory has'} been created.` });
      onAccessoryCreated();
      form.reset();

    } catch (error) {
      toast({
        title: 'Error creating accessory',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }

  return (
    <>
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Accessory Name *</FormLabel><FormControl><Input placeholder="Accessory Name" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
           <FormField
              control={form.control}
              name="type_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select an asset type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {types.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          
          <div className="flex gap-2 items-end">
            <FormField control={form.control} name="group_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Category *</FormLabel><Select onValueChange={handleGroupChange} value={field.value ?? ''}><FormControl><SelectTrigger><SelectValue placeholder="Search for Category" /></SelectTrigger></FormControl><SelectContent>{groups.map((g) => (<SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>))}<SelectItem value="new">+ New</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            {!isNewGroup && <Button type="button" onClick={() => setIsNewGroup(true)}>+ New</Button>}
          </div>
          {isNewGroup && <div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Category</h3><div className="grid grid-cols-2 gap-4"><Input placeholder='Category Code' value={newGroupCode} onChange={e => setNewGroupCode(e.target.value)} /><Input placeholder='Category Name' value={newGroupName} onChange={e => setNewGroupName(e.target.value)} /></div><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewGroup(false)}>Cancel</Button><Button type='button' onClick={handleAddNewGroup}>Add Category</Button></div></div>}

          <div className="flex gap-2 items-end">
            <FormField control={form.control} name="manufacturer" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Manufacturer *</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>{field.value || "Search for Manufacturer"}<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search or type new..." onValueChange={field.onChange} value={field.value || ''}/><CommandList><CommandEmpty>No manufacturer found. Type to add.</CommandEmpty><CommandGroup>{manufacturers.map((m) => (<CommandItem value={m} key={m} onSelect={() => form.setValue('manufacturer', m)}><Check className={cn('mr-2 h-4 w-4', m === field.value ? 'opacity-100' : 'opacity-0')}/>{m}</CommandItem>))}</CommandGroup></CommandList></Command></PopoverContent></Popover><FormMessage /></FormItem>)} />
          </div>

          <div className="flex gap-2 items-end">
            <FormField control={form.control} name="supplier" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Supplier *</FormLabel><Select onValueChange={handleSupplierChange} value={field.value ?? ''}><FormControl><SelectTrigger><SelectValue placeholder="Search for Supplier" /></SelectTrigger></FormControl><SelectContent>{suppliers.map((s) => (<SelectItem key={s.id} value={s.supplier_company_name!}>{s.supplier_company_name}</SelectItem>))}<SelectItem value="new">+ New</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
          </div>

          <div className="flex gap-2 items-end">
             <FormField control={form.control} name="location_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Location *</FormLabel><Select onValueChange={handleLocationChange} value={field.value ?? ''}><FormControl><SelectTrigger><SelectValue placeholder="Search for Location" /></SelectTrigger></FormControl><SelectContent>{locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}<SelectItem value="new">+ New</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            {!isNewLocation && <Button type="button" onClick={() => setIsNewLocation(true)}>+ New</Button>}
          </div>
          {isNewLocation && <div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Location</h3><div className="grid grid-cols-2 gap-4"><Input placeholder='Location Code' value={newLocationCode} onChange={e => setNewLocationCode(e.target.value)} /><Input placeholder='Location Name' value={newLocationName} onChange={e => setNewLocationName(e.target.value)} /></div><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewLocation(false)}>Cancel</Button><Button type='button' onClick={handleAddNewLocation}>Add Location</Button></div></div>}
          
          <div className="flex gap-2 items-end">
             <FormField control={form.control} name="department_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Department</FormLabel><Select onValueChange={handleDepartmentChange} value={field.value ?? ''}><FormControl><SelectTrigger><SelectValue placeholder="Search for Department" /></SelectTrigger></FormControl><SelectContent>{departments.map((d) => (<SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>))}<SelectItem value="new">+ New</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            {!isNewDepartment && <Button type="button" onClick={() => setIsNewDepartment(true)}>+ New</Button>}
          </div>
          {isNewDepartment && <div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Department</h3><div className="grid grid-cols-2 gap-4"><Input placeholder='Department Code' value={newDepartmentCode} onChange={e => setNewDepartmentCode(e.target.value)} /><Input placeholder='Department Name' value={newDepartmentName} onChange={e => setNewDepartmentName(e.target.value)} /></div><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewDepartment(false)}>Cancel</Button><Button type='button' onClick={handleAddNewDepartment}>Add Department</Button></div></div>}

          <FormField control={form.control} name="model_number" render={({ field }) => (<FormItem><FormLabel>Model Number</FormLabel><FormControl><Input placeholder="Model Number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="order_number" render={({ field }) => (<FormItem><FormLabel>Order Number</FormLabel><FormControl><Input placeholder="Order Number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />

          <FormField control={form.control} name="purchase_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Purchase Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? (format(field.value, 'PPP')) : (<span>mm/dd/yyyy</span>)}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="purchase_value" render={({ field }) => (<FormItem><FormLabel>Purchase Cost</FormLabel><div className="relative"><Select defaultValue="USD"><SelectTrigger className="absolute left-0 w-[80px] rounded-r-none"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="USD">USD</SelectItem></SelectContent></Select><FormControl><Input type="text" placeholder="0" {...field} value={formatWithCommas(field.value)} onChange={(e) => { const val = e.target.value.replace(/,/g, ''); if (val === '' || /^\d*\.?\d*$/.test(val)) { field.onChange(val); } }} className="pl-24" /></FormControl></div><FormMessage /></FormItem>)} />
        
          <FormField control={form.control} name="quantity" render={({ field }) => (<FormItem><FormLabel>Quantity *</FormLabel><FormControl><Input type="number" placeholder="Quantity" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="minimum_quantity" render={({ field }) => (<FormItem><FormLabel>Minimum Quantity</FormLabel><FormControl><Input type="number" placeholder="Minimum Quantity" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        
          <FormField control={form.control} name="enable_qr_code" render={({ field }) => (<FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm md:col-span-2"><div className="space-y-0.5"><FormLabel>Enable QR Code</FormLabel></div><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl></FormItem>)} />
          <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Notes" {...field} value={field.value ?? ''}/></FormControl><FormMessage /></FormItem>)} />
          
           <FormField
              control={form.control}
              name="image_url"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Image</FormLabel>
                   <FormControl>
                    <div className="flex items-center gap-2">
                       <Input placeholder="Image URL or upload" {...field} className="flex-grow" value={field.value ?? ''}/>
                       <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" />
                       <Button type="button" size="icon" variant="outline" onClick={handleUploadClick} disabled={isUploading}>
                         {isUploading ? <Loader2 className="h-4 w-4 animate-spin"/> : <Upload className="h-4 w-4"/>}
                       </Button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
        </div>

        <div className="flex justify-end">
            <Button type="submit" disabled={form.formState.isSubmitting}>
            <Save className="mr-2 h-4 w-4" />
            {form.formState.isSubmitting ? 'Saving...' : 'Save'}
            </Button>
        </div>
      </form>
    </Form>
    <Dialog open={isNewSupplierDialogOpen} onOpenChange={setNewSupplierDialogOpen}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Create New Supplier</DialogTitle>
          <DialogDescription>Fill out the form below to add a new supplier.</DialogDescription>
        </DialogHeader>
        <SupplierForm supplier={null} onFormSubmitted={handleSupplierCreated} />
      </DialogContent>
    </Dialog>
    </>
  );
}
