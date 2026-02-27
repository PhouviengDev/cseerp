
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
import { CalendarIcon, Upload, Loader2, ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState, useRef } from 'react';
import type { Category, Group, Type, Supplier, Location, Color, Model, Manufacturer } from '@/types';
import { Textarea } from './ui/textarea';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

const formSchema = z.object({
  item_code: z.string().min(1, 'Item code is required.'),
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  category_id: z.string().optional(),
  group_id: z.string().optional(),
  type_id: z.string().optional(),
  location_id: z.string().min(1, 'Location is required.'),
  manufacturer: z.string().optional().or(z.literal('')),
  depreciation: z.coerce.number().optional(),
  model_number: z.string().optional().or(z.literal('')),
  color_id: z.string().optional(),
  end_of_life_date: z.date().optional(),
  purchase_value: z.coerce.number().optional(),
  original_currency: z.string().optional(),
  supplier: z.string().optional().or(z.literal('')),
  minimum_quantity: z.coerce.number().optional(),
  cpu: z.string().optional().or(z.literal('')),
  gpu: z.string().optional().or(z.literal('')),
  ram: z.string().optional().or(z.literal('')),
  screen_size: z.string().optional().or(z.literal('')),
  storage_size: z.string().optional().or(z.literal('')),
  notes: z.string().optional().or(z.literal('')),
});


type CreateProductFormValues = z.infer<typeof formSchema>;

const defaultFormValues: Partial<CreateProductFormValues> = {
  item_code: '',
  item_name: '',
  original_currency: 'USD',
};

interface CreateProductFormProps {
  onProductCreated: () => void;
}

export function CreateProductForm({ onProductCreated }: CreateProductFormProps) {
  const { toast } = useToast();
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [allSuppliers, setAllSuppliers] = useState<Supplier[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [colors, setColors] = useState<Color[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);
  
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

  const [isNewColor, setIsNewColor] = useState(false);
  const [newColorName, setNewColorName] = useState('');

  const [isNewModel, setIsNewModel] = useState(false);
  const [newModelName, setNewModelName] = useState('');

  const [isNewManufacturer, setIsNewManufacturer] = useState(false);
  const [newManufacturerName, setNewManufacturerName] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isItemCodeManuallyEdited, setIsItemCodeManuallyEdited] = useState(false);

  const form = useForm<CreateProductFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: defaultFormValues,
  });

  const locationId = form.watch('location_id');
  const typeId = form.watch('type_id');
  const groupId = form.watch('group_id');

  useEffect(() => {
    const generateItemCode = async () => {
      if (isItemCodeManuallyEdited) return;

      if (locationId && typeId && groupId && locationId !== 'new' && typeId !== 'new' && groupId !== 'new') {
        const locationCode = locations.find(l => l.id === locationId)?.code;
        const typeName = types.find(t => t.id === typeId)?.name;
        const groupCode = allGroups.find(g => g.id === groupId)?.code;

        if (locationCode && typeName && groupCode) {
            const prefix = `${locationCode}-${typeName}-${groupCode}-`;
            
            const { data, error } = await supabase
                .from('asset_parts')
                .select('item_code')
                .like('item_code', `${prefix}%`);

            if (error) {
                console.error("Error fetching running number", error);
                const randomNum = Math.floor(1000 + Math.random() * 9000);
                form.setValue('item_code', `${prefix}${randomNum}`);
                return;
            }

            let maxNumber = 0;
            if (data) {
                for (const item of data) {
                    if (item.item_code) {
                        const parts = item.item_code.split('-');
                        const numPart = parts[parts.length - 1];
                        const number = parseInt(numPart, 10);
                        if (!isNaN(number) && number > maxNumber) {
                            maxNumber = number;
                        }
                    }
                }
            }
            
            const runningNumber = maxNumber + 1;
            const paddedNumber = String(runningNumber).padStart(4, '0');
            const newItemCode = `${prefix}${paddedNumber}`;
            form.setValue('item_code', newItemCode);
        }
      }
    };
    
    generateItemCode();

  }, [locationId, typeId, groupId, locations, types, allGroups, form, isItemCodeManuallyEdited]);

  useEffect(() => {
    const fetchFormData = async () => {
      try {
        const [
          { data: categoriesData, error: catError },
          { data: groupsData, error: grpError },
          { data: typesData, error: typeError },
          { data: suppliersData, error: supError },
          { data: locationsData, error: locError },
          { data: colorsData, error: colorError },
          { data: modelsData, error: modelError },
          { data: manufacturersData, error: manError },
        ] = await Promise.all([
          supabase.from('categories').select('*'),
          supabase.from('groups').select('*, categories(id, name, code)'),
          supabase.from('types').select('*').eq('category', 'A-TYPE'),
          supabase.from('suppliers').select('*').order('supplier_company_name'),
          supabase.from('locations').select('*'),
          supabase.from('colors').select('*'),
          supabase.from('models').select('*'),
          supabase.from('manufacturers').select('*'),
        ]);

        if (catError || grpError || typeError || supError || locError || colorError || modelError || manError) {
          throw catError || grpError || typeError || supError || locError || colorError || modelError || manError;
        }
        
        setAllCategories(categoriesData || []);
        setAllGroups(groupsData as any || []);
        setTypes(typesData || []);
        setAllSuppliers(suppliersData || []);
        setLocations(locationsData || []);
        setColors(colorsData || []);
        setModels(modelsData || []);
        setManufacturers(manufacturersData || []);
        
      } catch (error) {
        toast({ title: 'Error fetching form data', description: (error as Error).message, variant: 'destructive' });
      }
    };
    fetchFormData();
  }, [toast]);
  

  const handleCategoryChange = (categoryId: string) => {
    setIsItemCodeManuallyEdited(false);
    if(categoryId === 'new') {
      setIsNewCategory(true);
      form.setValue('category_id', 'new');
      setFilteredGroups([]);
      form.setValue('group_id', '');
    } else {
      setIsNewCategory(false);
      form.setValue('category_id', categoryId);
      const groupsForCategory = allGroups.filter(g => g.category_id === categoryId);
      setFilteredGroups(groupsForCategory);
      form.setValue('group_id', '');
    }
  };

  const handleGroupChange = (groupId: string) => {
    setIsItemCodeManuallyEdited(false);
    if(groupId === 'new') {
      setIsNewGroup(true);
      form.setValue('group_id', 'new');
    } else {
      setIsNewGroup(false);
      form.setValue('group_id', groupId);
    }
  }

  const handleTypeChange = (typeId: string) => {
    setIsItemCodeManuallyEdited(false);
    if(typeId === 'new') {
      setIsNewType(true);
      form.setValue('type_id', 'new');
    } else {
      setIsNewType(false);
      form.setValue('type_id', typeId);
    }
  }

  const handleLocationChange = (locationId: string) => {
    setIsItemCodeManuallyEdited(false);
    if (locationId === 'new') {
      setIsNewLocation(true);
      form.setValue('location_id', 'new');
    } else {
      setIsNewLocation(false);
      form.setValue('location_id', locationId);
    }
  };

  const handleColorChange = (colorId: string) => {
    if (colorId === 'new') {
      setIsNewColor(true);
      form.setValue('color_id', 'new');
    } else {
      setIsNewColor(false);
      form.setValue('color_id', colorId);
    }
  };

  const handleManufacturerChange = (manufacturerName: string) => {
    if (manufacturerName === 'new') {
      setIsNewManufacturer(true);
      form.setValue('manufacturer', '');
    } else {
      setIsNewManufacturer(false);
      form.setValue('manufacturer', manufacturerName);
    }
  };

  const handleAddNewCategory = async () => {
    if (!newCategoryCode || !newCategoryName) {
        toast({title: "Validation Error", description: "Please enter both a code and name for the new category.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newCategory, error} = await supabase.from('categories').insert({code: newCategoryCode, name: newCategoryName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error", description: error.message, variant: "destructive"});
        return;
    }
    setAllCategories(prev => [...prev, newCategory]);
    toast({title: "Success", description: "New category created."});
    setIsNewCategory(false);
    setNewCategoryCode('');
    setNewCategoryName('');
    form.setValue('category_id', newCategory.id);
    handleCategoryChange(newCategory.id);
    setIsItemCodeManuallyEdited(false);
  }

  const handleAddNewGroup = async () => {
    const categoryId = form.getValues('category_id');
    if (!newGroupCode || !newGroupName || !categoryId || categoryId === 'new') {
        toast({title: "Validation Error", description: "Please select a category and enter a code and name for the new group.", variant: "destructive"});
        return;
    }
     const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const {data: newGroup, error} = await supabase.from('groups').insert({code: newGroupCode, name: newGroupName, category_id: categoryId, user_id: user.id }).select().single();
    if (error) {
        toast({title: "Error", description: error.message, variant: "destructive"});
        return;
    }
    setAllGroups(prev => [...prev, newGroup as any]);
    toast({title: "Success", description: "New group created."});
    setIsNewGroup(false);
    setNewGroupCode('');
    setNewGroupName('');
    const groupsForCategory = [...allGroups, newGroup].filter(g => g.category_id === categoryId);
    setFilteredGroups(groupsForCategory as any[]);
    form.setValue('group_id', newGroup.id);
    setIsItemCodeManuallyEdited(false);
  }

  const handleAddNewType = async () => {
    if (!newTypeCode || !newTypeName) {
        toast({title: "Validation Error", description: "Please enter both a code and name for the new type.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newType, error} = await supabase.from('types').insert({code: newTypeCode, name: newTypeName, user_id: user.id, category: 'A-TYPE'}).select().single();
    if (error) {
        toast({title: "Error creating new type", description: error.message, variant: "destructive"});
        return;
    }
    setTypes(prev => [...prev, newType]);
    toast({title: "Success", description: "New type created."});
    setIsNewType(false);
    setNewTypeCode('');
    setNewTypeName('');
    form.setValue('type_id', newType.id);
    setIsItemCodeManuallyEdited(false);
  }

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
    setIsItemCodeManuallyEdited(false);
  }

  const handleAddNewColor = async () => {
    if (!newColorName) {
      toast({ title: 'Validation Error', description: 'Please enter a name for the new color.', variant: 'destructive' });
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: newColor, error } = await supabase.from('colors').insert({ name: newColorName, user_id: user.id }).select().single();
    if (error) {
      toast({ title: 'Error creating new color', description: error.message, variant: 'destructive' });
      return;
    }
    setColors((prev) => [...prev, newColor]);
    toast({ title: 'Success', description: 'New color created.' });
    setIsNewColor(false);
    setNewColorName('');
    form.setValue('color_id', newColor.id);
  };
  
  const handleAddNewModel = async () => {
    if (!newModelName) {
      toast({ title: "Validation Error", description: "Please enter a name for the new model.", variant: "destructive" });
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const { data: newModel, error } = await supabase.from('models').insert({ name: newModelName, user_id: user.id }).select().single();
    if (error) {
      toast({ title: "Error creating new model", description: error.message, variant: "destructive" });
      return;
    }
    setModels(prev => [...prev, newModel]);
    toast({ title: "Success", description: "New model created." });
    setIsNewModel(false);
    setNewModelName('');
    form.setValue('model_number', newModel.name);
  };

   const handleAddNewManufacturer = async () => {
    if (!newManufacturerName) {
      toast({ title: "Validation Error", description: "Please enter a name for the new manufacturer.", variant: "destructive" });
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const { data: newManufacturer, error } = await supabase.from('manufacturers').insert({ name: newManufacturerName, user_id: user.id }).select().single();
    if (error) {
      toast({ title: "Error creating new manufacturer", description: error.message, variant: "destructive" });
      return;
    }
    setManufacturers(prev => [...prev, newManufacturer]);
    toast({ title: "Success", description: "New manufacturer created." });
    setIsNewManufacturer(false);
    setNewManufacturerName('');
    form.setValue('manufacturer', newManufacturer.name);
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


  async function onSubmit(values: CreateProductFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in to create a product.');

      const { data: existingPart, error: findError } = await supabase
        .from('asset_parts')
        .select('id')
        .eq('item_code', values.item_code)
        .maybeSingle();

      if (findError) throw findError;

      if (existingPart) {
        toast({
          title: 'Duplicate Item Code',
          description: `A product with code "${values.item_code}" already exists. Please use a unique code.`,
          variant: 'destructive',
        });
        return;
      }

      const { category_id, ...submissionValues } = values;

      const finalValues: any = {
        ...submissionValues,
        user_id: user.id,
        end_of_life_date: values.end_of_life_date ? values.end_of_life_date.toISOString() : null,
        // Set quantity/value fields to 0 or null
        opening_balance_quantity: 0,
        received_quantity: 0,
        total_quantity: 0,
        issued_quantity: 0,
        remaining_quantity: 0
      };

      const uuidFields = ['group_id', 'type_id', 'location_id', 'color_id'];
      uuidFields.forEach(field => {
        if (finalValues[field] === '' || finalValues[field] === 'new') {
          finalValues[field] = null;
        }
      });
      
      const { error: insertError } = await supabase.from('asset_parts').insert(finalValues);
      if (insertError) {
        throw insertError;
      }
      toast({ title: 'Success!', description: 'New product has been created.' });

      onProductCreated();
    } catch (error) {
      toast({
        title: 'Error creating product',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
          
          <div className="space-y-4">
            <div className="flex gap-2 items-end">
                <FormField control={form.control} name="location_id" render={({ field }) => (
                    <FormItem className="flex-grow">
                        <FormLabel>Location *</FormLabel>
                        <Select onValueChange={handleLocationChange} value={field.value ?? ''}>
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Search for Location" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {locations.map((l) => (
                                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                                ))}
                                <SelectItem value="new">+ New</SelectItem>
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )} />
                {!isNewLocation && <Button type="button" onClick={() => setIsNewLocation(true)}>+ New</Button>}
            </div>
            {isNewLocation && <div className='p-4 border rounded-md space-y-4 '><h3 className='font-medium'>New Location</h3><div className="grid grid-cols-2 gap-4"><Input placeholder='Location Code' value={newLocationCode} onChange={e => setNewLocationCode(e.target.value)} /><Input placeholder='Location Name' value={newLocationName} onChange={e => setNewLocationName(e.target.value)} /></div><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewLocation(false)}>Cancel</Button><Button type='button' onClick={handleAddNewLocation}>Add Location</Button></div></div>}
            
            <FormField control={form.control} name="type_id" render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <Select onValueChange={handleTypeChange} value={field.value ?? ''}>
                  <FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl>
                  <SelectContent>
                    {types.map((t) => (<SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>))}
                    <SelectItem value="new">Create New Type...</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            {isNewType && (<div className='p-4 border rounded-md space-y-4'><h3 className='font-medium'>New Type</h3><Input placeholder='Type Code' value={newTypeCode} onChange={e => setNewTypeCode(e.target.value)} /><Input placeholder='Type Name' value={newTypeName} onChange={e => setNewTypeName(e.target.value)} /><Button type='button' onClick={handleAddNewType}>Add Type</Button></div>)}
            
            <FormField
              control={form.control}
              name="category_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                   <Select onValueChange={handleCategoryChange} value={field.value ?? ''}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {allCategories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.name} ({cat.code})
                        </SelectItem>
                      ))}
                      <SelectItem value="new">Create New Category...</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isNewCategory && (
                <div className='p-4 border rounded-md space-y-4'>
                    <h3 className='font-medium'>New Category</h3>
                    <Input placeholder='Category Code' value={newCategoryCode} onChange={e => setNewCategoryCode(e.target.value)} />
                    <Input placeholder='Category Name' value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} />
                    <Button type='button' onClick={handleAddNewCategory}>Add Category</Button>
                </div>
            )}
            
            <FormField
              control={form.control}
              name="group_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Group</FormLabel>
                   <Select onValueChange={handleGroupChange} value={field.value ?? ''} disabled={!form.getValues('category_id') || form.getValues('category_id') === 'new'}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a group" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {filteredGroups.map((group) => (
                        <SelectItem key={group.id} value={group.id}>
                          {group.name} ({group.code})
                        </SelectItem>
                      ))}
                       <SelectItem value="new">Create New Group...</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isNewGroup && (
                 <div className='p-4 border rounded-md space-y-4'>
                    <h3 className='font-medium'>New Group</h3>
                    <Input placeholder='Group Code' value={newGroupCode} onChange={e => setNewGroupCode(e.target.value)} />
                    <Input placeholder='Group Name' value={newGroupName} onChange={e => setNewGroupName(e.target.value)} />
                    <Button type='button' onClick={handleAddNewGroup}>Add Group</Button>
                </div>
            )}

            <FormField control={form.control} name="item_code" render={({ field }) => (
              <FormItem>
                <FormLabel>Item Code *</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Auto-generated based on selections"
                    {...field}
                    value={field.value ?? ''}
                    onChange={(e) => {
                      field.onChange(e);
                      setIsItemCodeManuallyEdited(true);
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name *</FormLabel><FormControl><Input placeholder="e.g. Dell XPS 15 Laptop" {...field} value={field.value ?? ''}/></FormControl><FormMessage /></FormItem>)}/>
            <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel>Image</FormLabel><FormControl><div className="flex items-center gap-2"><Input placeholder="Image URL or upload" {...field} className="flex-grow" value={field.value ?? ''}/><input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" /><Button type="button" size="icon" variant="outline" onClick={handleUploadClick} disabled={isUploading}>{isUploading ? <Loader2 className="h-4 w-4 animate-spin"/> : <Upload className="h-4 w-4"/>}</Button></div></FormControl><FormMessage /></FormItem>)} />
            
            <FormField
              control={form.control}
              name="manufacturer"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Manufacturer</FormLabel>
                  <Select onValueChange={handleManufacturerChange} value={field.value ?? ''}>
                      <FormControl>
                          <SelectTrigger>
                              <SelectValue placeholder="Select a manufacturer" />
                          </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {manufacturers.map((m) => (
                          <SelectItem key={m.id} value={m.name}>
                            {m.name}
                          </SelectItem>
                        ))}
                        <SelectItem value="new">Create New Manufacturer...</SelectItem>
                      </SelectContent>
                    </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isNewManufacturer && (
              <div className='p-4 border rounded-md space-y-4'>
                  <h3 className='font-medium'>New Manufacturer</h3>
                  <Input placeholder='Manufacturer Name' value={newManufacturerName} onChange={e => setNewManufacturerName(e.target.value)} />
                  <div className="flex justify-end gap-2">
                    <Button type='button' variant="ghost" onClick={() => {setIsNewManufacturer(false); form.setValue('manufacturer', '')}}>Cancel</Button>
                    <Button type='button' onClick={handleAddNewManufacturer}>Add Manufacturer</Button>
                  </div>
              </div>
            )}
            <div className="flex gap-2 items-end">
                <FormField
                    control={form.control}
                    name="model_number"
                    render={({ field }) => (
                        <FormItem className="flex-grow">
                            <FormLabel>Model</FormLabel>
                            <Select onValueChange={(value) => {
                                if (value === 'new') {
                                    setIsNewModel(true);
                                    field.onChange('');
                                } else {
                                    setIsNewModel(false);
                                    field.onChange(value);
                                }
                            }} value={field.value ?? ''}>
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select a model" />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {models.map((m) => (
                                        <SelectItem key={m.id} value={m.name}>
                                            {m.name}
                                        </SelectItem>
                                    ))}
                                    <SelectItem value="new">+ New Model</SelectItem>
                                </SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                    )}
                />
            </div>
            {isNewModel && <div className='p-4 border rounded-md space-y-4'><h3 className='font-medium'>New Model</h3><Input placeholder='Model Name' value={newModelName} onChange={e => setNewModelName(e.target.value)} /><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => { setIsNewModel(false); form.setValue('model_number', '')}}>Cancel</Button><Button type='button' onClick={handleAddNewModel}>Add Model</Button></div></div>}
            
            <FormField control={form.control} name="color_id" render={({ field }) => (
              <FormItem>
                <FormLabel>Color</FormLabel>
                <Select onValueChange={handleColorChange} value={field.value ?? ''}>
                  <FormControl><SelectTrigger><SelectValue placeholder="Select color" /></SelectTrigger></FormControl>
                  <SelectContent>
                    {colors.map((color) => (<SelectItem key={color.id} value={color.id}>{color.name}</SelectItem>))}
                    <SelectItem value="new">Create New Color...</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            {isNewColor && (<div className="p-4 border rounded-md space-y-4"><h3 className="font-medium">New Color</h3><Input placeholder="Color Name" value={newColorName} onChange={(e) => setNewColorName(e.target.value)} /><div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setIsNewColor(false)}>Cancel</Button><Button type="button" onClick={handleAddNewColor}>Add Color</Button></div></div>)}
            
            <FormField control={form.control} name="depreciation" render={({ field }) => (<FormItem><FormLabel>Depreciation (%)</FormLabel><FormControl><Input type="number" placeholder="e.g. 10" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          </div>

          <div className="space-y-4">
             <FormField
                control={form.control}
                name="end_of_life_date"
                render={({ field }) => (
                    <FormItem className="flex flex-col">
                    <FormLabel>End of Life Date</FormLabel>
                    <FormMessage />
                    <Popover>
                        <PopoverTrigger asChild>
                        <FormControl>
                            <Button
                            variant={'outline'}
                            className={cn('w-full justify-start text-left font-normal', !field.value && 'text-muted-foreground')}
                            >
                            {field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                        </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                        </PopoverContent>
                    </Popover>
                    </FormItem>
                )}
            />
             <div className="grid grid-cols-3 gap-2">
              <FormField
                control={form.control}
                name="original_currency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Currency</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? 'USD'}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a currency" />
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
                  <FormItem className="col-span-2">
                    <FormLabel>Default Purchase Cost</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" placeholder="Default Purchase Cost" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
             <FormField
                control={form.control}
                name="supplier"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Default Supplier</FormLabel>
                    <div className="flex items-center gap-2">
                        <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl>
                            <SelectTrigger>
                            <SelectValue placeholder="Search for Supplier" />
                            </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            {allSuppliers.map((s) => (
                            <SelectItem key={s.id} value={s.supplier_company_name!}>
                                {s.supplier_company_name}
                            </SelectItem>
                            ))}
                        </SelectContent>
                        </Select>
                        <Button type="button" variant="outline">+ New</Button>
                    </div>
                    <FormMessage />
                    </FormItem>
                )}
            />
            <FormField control={form.control} name="minimum_quantity" render={({ field }) => (<FormItem><FormLabel>Minimum Quantity</FormLabel><FormControl><Input type="number" placeholder="Minimum Quantity" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            
            <FormField
                control={form.control}
                name="operating_system"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Operating System</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select an OS" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            <SelectItem value="iOS">iOS</SelectItem>
                            <SelectItem value="Android">Android</SelectItem>
                            <SelectItem value="Windows">Windows</SelectItem>
                            <SelectItem value="macOS">macOS</SelectItem>
                            <SelectItem value="Linux">Linux</SelectItem>
                            <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                    </FormItem>
                )}
            />
            <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Notes" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />

             <Collapsible className="space-y-2 pt-4">
              <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg bg-slate-100 px-4 py-3 text-left text-base font-semibold shadow-sm hover:bg-slate-200/80 data-[state=open]:rounded-b-none dark:bg-slate-800 dark:hover:bg-slate-700/80">
                Specification
                <ChevronDown className="h-4 w-4 transition-transform data-[state=open]:rotate-180" />
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-4 border px-4 pt-4 pb-6 rounded-b-lg">
                <FormField
                    control={form.control}
                    name="cpu"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>CPU</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value ?? ''}>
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
              </CollapsibleContent>
            </Collapsible>
          </div>
        </div>

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Submitting...' : 'Create Product'}
        </Button>
      </form>
    </Form>
  );
}
