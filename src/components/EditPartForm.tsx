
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
import { CalendarIcon, Upload, Loader2, ChevronsUpDown, Check, ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import type { SparePart, Category, Group, Location, Stock, Type, Uom, Currency, Department, Color, Subgroup } from '@/types';
import { useEffect, useState, useRef } from 'react';
import { Textarea } from './ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';

const formSchema = z.object({
  group_id: z.string().min(1, 'Group is required.'),
  subgroup_id: z.string().optional(),
  location_id: z.string().optional(),
  stock_id: z.string().optional(),
  uom_id: z.string().optional(),
  item_code: z.string().optional().or(z.literal('')),
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  opening_balance_quantity: z.coerce.number().optional(),
  opening_balance_value: z.coerce.number().optional(),
  received_quantity: z.coerce.number().optional(),
  total_quantity: z.coerce.number().optional(),
  original_currency: z.string().optional().or(z.literal('')),
  monthly_received_value: z.coerce.number().optional(),
  cumulative_received_value: z.coerce.number().optional(),
  exchange_rate: z.coerce.number().optional(),
  equivalent_in_usd: z.coerce.number().optional(),
  unit_price_usd: z.coerce.number().optional(),
  issued_quantity: z.coerce.number().optional(),
  issued_value_usd: z.coerce.number().optional(),
  remaining_quantity: z.coerce.number().optional(),
  remaining_value_usd: z.coerce.number().optional(),
  item_barcode: z.string().optional().or(z.literal('')),
  recorded_by: z.string().optional().or(z.literal('')),
  record_date: z.date().optional(),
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
  expire_date: z.date().optional(),
  manufacturer: z.string().optional().or(z.literal('')),
  depreciation: z.coerce.number().optional(),
  model_number: z.string().optional().or(z.literal('')),
  end_of_life_date: z.date().optional(),
  supplier: z.string().optional().or(z.literal('')),
  minimum_quantity: z.coerce.number().optional(),
  cpu: z.string().optional().or(z.literal('')),
  gpu: z.string().optional().or(z.literal('')),
  operating_system: z.string().optional().or(z.literal('')),
  ram: z.string().optional().or(z.literal('')),
  screen_size: z.string().optional().or(z.literal('')),
  storage_size: z.string().optional().or(z.literal('')),
  notes: z.string().optional().or(z.literal('')),
  asset_name: z.string().optional().or(z.literal('')),
  serial_number: z.string().optional().or(z.literal('')),
  warranty_expiry: z.date().optional(),
  order_number: z.string().optional().or(z.literal('')),
});


type EditPartFormValues = z.infer<typeof formSchema>;

interface EditPartFormProps {
  part: SparePart;
  onPartUpdated: () => void;
  tableName: 'spare_parts' | 'consumable_parts' | 'asset_parts';
}

export function EditPartForm({ part, onPartUpdated, tableName }: EditPartFormProps) {
  const { toast } = useToast();
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [allSubgroups, setAllSubgroups] = useState<Subgroup[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [uoms, setUoms] = useState<Uom[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [colors, setColors] = useState<Color[]>([]);
  const [existingOwners, setExistingOwners] = useState<string[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);
  const [filteredSubgroups, setFilteredSubgroups] = useState<Subgroup[]>([]);
  
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryCode, setNewCategoryCode] = useState('');
  
  const [isNewGroup, setIsNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCode, setNewGroupCode] = useState('');
  
  const [isNewSubgroup, setIsNewSubgroup] = useState(false);
  const [newSubgroupName, setNewSubgroupName] = useState('');
  const [newSubgroupCode, setNewSubgroupCode] = useState('');

  const [isNewLocation, setIsNewLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationCode, setNewLocationCode] = useState('');

  const [isNewStock, setIsNewStock] = useState(false);
  const [newStockName, setNewStockName] = useState('');
  const [newStockCode, setNewStockCode] = useState('');
  
  const [isNewType, setIsNewType] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeCode, setNewTypeCode] = useState('');

  const [isNewUom, setIsNewUom] = useState(false);
  const [newUomName, setNewUomName] = useState('');
  const [newUomCode, setNewUomCode] = useState('');

  const [isNewDepartment, setIsNewDepartment] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [newDepartmentCode, setNewDepartmentCode] = useState('');
  
  const [isNewColor, setIsNewColor] = useState(false);
  const [newColorName, setNewColorName] = useState('');

  const [isOwnerSelectorOpen, setOwnerSelectorOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getDefaultValues = (partToEdit: SparePart | null) => {
    if (!partToEdit) {
      return {};
    }
    const values: Partial<EditPartFormValues> = {};
    for (const key in formSchema.shape) {
      if (key in partToEdit) {
        const partKey = key as keyof SparePart;
        const value = partToEdit[partKey];
        const isDateField = ['record_date', 'purchase_date', 'receive_date', 'expire_date', 'end_of_life_date', 'warranty_expiry'].includes(key);
        
        if (isDateField) {
            // If value is a valid date string, convert to Date object.
            // Otherwise, set to undefined so the placeholder shows.
            (values as any)[key] = value ? new Date(value as string) : undefined;
        } else if (value !== null && value !== undefined) {
          (values as any)[key] = value;
        } else {
          // For non-date fields, empty string is fine.
          (values as any)[key] = '';
        }
      }
    }
    // Set helper category_id
    if(partToEdit.groups) {
      (values as any)['category_id'] = partToEdit.groups.category_id;
    }

    return values;
  };

  const form = useForm<EditPartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: getDefaultValues(part),
  });
  
  const opening_balance_quantity = form.watch('opening_balance_quantity');
  const received_quantity = form.watch('received_quantity');
  const total_quantity = form.watch('total_quantity');
  const issued_quantity = form.watch('issued_quantity');

  useEffect(() => {
    const obq = Number(opening_balance_quantity) || 0;
    const rq = Number(received_quantity) || 0;
    form.setValue('total_quantity', obq + rq);
  }, [opening_balance_quantity, received_quantity, form]);
  
  useEffect(() => {
    const tq = Number(total_quantity) || 0;
    const iq = Number(issued_quantity) || 0;
    form.setValue('remaining_quantity', tq - iq);
  }, [total_quantity, issued_quantity, form]);

  useEffect(() => {
    const fetchFormData = async () => {
      try {
        const promises: any[] = [
          supabase.from('categories').select('*'),
          supabase.from('groups').select('*'),
          supabase.from('subgroups').select('*'),
          supabase.from('locations').select('*'),
          supabase.from('stocks').select('*'),
          supabase.from('types').select('*'),
          supabase.from('uom').select('*'),
          supabase.from('currencies').select('*'),
          supabase.from('departments').select('*'),
          supabase.from('colors').select('*'),
        ];
        
        if (tableName === 'asset_parts') {
            promises.push(supabase.from('asset_parts').select('owner'));
        }

        const [
          { data: categoriesData, error: catError },
          { data: groupsData, error: grpError },
          { data: subgroupsData, error: subGrpError },
          { data: locationsData, error: locError },
          { data: stocksData, error: stkError },
          { data: typesData, error: typeError },
          { data: uomsData, error: uomError },
          { data: currenciesData, error: currError },
          { data: departmentsData, error: deptError },
          { data: colorsData, error: colorError },
          assetFieldsResponse
        ] = await Promise.all(promises);

        if (catError || grpError || subGrpError || locError || stkError || typeError || uomError || currError || deptError || colorError) {
          throw catError || grpError || subGrpError || locError || stkError || typeError || uomError || currError || deptError || colorError;
        }
        
        setAllCategories(categoriesData || []);
        setAllGroups(groupsData || []);
        setAllSubgroups(subgroupsData || []);
        setLocations(locationsData || []);
        setStocks(stocksData || []);
        setTypes(typesData || []);
        setUoms(uomsData || []);
        setCurrencies(currenciesData || []);
        setDepartments(departmentsData || []);
        setColors(colorsData || []);

        if (assetFieldsResponse && assetFieldsResponse.data) {
            const data = assetFieldsResponse.data as { owner: string | null }[];
            setExistingOwners(Array.from(new Set(data.map(d => d.owner).filter(Boolean) as string[])));
        }

        // Reset form with part data AFTER all dropdown data is fetched
        const defaultVals = getDefaultValues(part);
        form.reset(defaultVals);
        
        // Pre-populate groups if a category is already selected
        if (defaultVals.category_id && groupsData) {
          const groupsForCategory = groupsData.filter(g => g.category_id === defaultVals.category_id);
          setFilteredGroups(groupsForCategory);
        }

        // Pre-populate subgroups if a group is already selected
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
    if(categoryId === 'new') {
      setIsNewCategory(true);
      form.setValue('category_id', 'new');
      setFilteredGroups([]);
      setFilteredSubgroups([]);
      form.setValue('group_id', '');
      form.setValue('subgroup_id', '');
    } else {
      setIsNewCategory(false);
      form.setValue('category_id', categoryId);
      const groupsForCategory = allGroups.filter(g => g.category_id === categoryId);
      setFilteredGroups(groupsForCategory);
      setFilteredSubgroups([]);
      form.setValue('group_id', '');
      form.setValue('subgroup_id', '');
    }
  }

  const handleGroupChange = (groupId: string) => {
    if(groupId === 'new') {
      setIsNewGroup(true);
      form.setValue('group_id', 'new');
      setFilteredSubgroups([]);
      form.setValue('subgroup_id', '');
    } else {
      setIsNewGroup(false);
      form.setValue('group_id', groupId);
      const subgroupsForGroup = allSubgroups.filter(sg => sg.group_id === groupId);
      setFilteredSubgroups(subgroupsForGroup);
      form.setValue('subgroup_id', '');
    }
  }

  const handleSubgroupChange = (subgroupId: string) => {
    if(subgroupId === 'new') {
      setIsNewSubgroup(true);
      form.setValue('subgroup_id', 'new');
    } else {
      setIsNewSubgroup(false);
      form.setValue('subgroup_id', subgroupId);
    }
  }

  const handleLocationChange = (locationId: string) => {
    if(locationId === 'new') {
      setIsNewLocation(true);
      form.setValue('location_id', 'new');
    } else {
      setIsNewLocation(false);
      form.setValue('location_id', locationId);
    }
  }

  const handleStockChange = (stockId: string) => {
    if(stockId === 'new') {
      setIsNewStock(true);
      form.setValue('stock_id', 'new');
    } else {
      setIsNewStock(false);
      form.setValue('stock_id', stockId);
    }
  }

  const handleTypeChange = (typeId: string) => {
    if(typeId === 'new') {
      setIsNewType(true);
      form.setValue('type_id', 'new');
    } else {
      setIsNewType(false);
      form.setValue('type_id', typeId);
    }
  }

  const handleUomChange = (uomId: string) => {
    if(uomId === 'new') {
      setIsNewUom(true);
      form.setValue('uom_id', 'new');
    } else {
      setIsNewUom(false);
      form.setValue('uom_id', uomId);
    }
  }

    const handleDepartmentChange = (departmentId: string) => {
    if(departmentId === 'new') {
      setIsNewDepartment(true);
      form.setValue('department_id', 'new');
    } else {
      setIsNewDepartment(false);
      form.setValue('department_id', departmentId);
    }
  }
  
    const handleColorChange = (colorId: string) => {
    if (colorId === 'new') {
      setIsNewColor(true);
      form.setValue('color_id', 'new');
    } else {
      setIsNewColor(false);
      form.setValue('color_id', colorId);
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
    setAllGroups(prev => [...prev, newGroup]);
    toast({title: "Success", description: "New group created."});
    setIsNewGroup(false);
    setNewGroupCode('');
    setNewGroupName('');
    const groupsForCategory = [...allGroups, newGroup].filter(g => g.category_id === categoryId);
    setFilteredGroups(groupsForCategory);
    form.setValue('group_id', newGroup.id);
  }

  const handleAddNewSubgroup = async () => {
    const groupId = form.getValues('group_id');
    if (!newSubgroupCode || !newSubgroupName || !groupId || groupId === 'new') {
      toast({ title: 'Validation Error', description: 'Please select a group and enter a code and name for the new subgroup.', variant: 'destructive' });
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: newSubgroup, error } = await supabase.from('subgroups').insert({ code: newSubgroupCode, name: newSubgroupName, group_id: groupId, user_id: user.id }).select().single();
    if (error) {
      toast({ title: 'Error creating new subgroup', description: error.message, variant: 'destructive' });
      return;
    }
    setAllSubgroups(prev => [...prev, newSubgroup]);
    toast({ title: 'Success', description: 'New subgroup created.' });
    setIsNewSubgroup(false);
    setNewSubgroupCode('');
    setNewSubgroupName('');
    const subgroupsForGroup = [...allSubgroups, newSubgroup].filter(sg => sg.group_id === groupId);
    setFilteredSubgroups(subgroupsForGroup);
    form.setValue('subgroup_id', newSubgroup.id);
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

  const handleAddNewStock = async () => {
    if (!newStockCode || !newStockName) {
        toast({title: "Validation Error", description: "Please enter both a code and name for the new stock.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newStock, error} = await supabase.from('stocks').insert({code: newStockCode, name: newStockName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error", description: error.message, variant: "destructive"});
        return;
    }
    setStocks(prev => [...prev, newStock]);
    toast({title: "Success", description: "New stock created."});
    setIsNewStock(false);
    setNewStockCode('');
    setNewStockName('');
    form.setValue('stock_id', newStock.id);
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
  }

  const handleAddNewUom = async () => {
    if (!newUomCode || !newUomName) {
        toast({title: "Validation Error", description: "Please enter both a code and name for the new Unit of Measure.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newUom, error} = await supabase.from('uom').insert({code: newUomCode, name: newUomName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error creating new UoM", description: error.message, variant: "destructive"});
        return;
    }
    setUoms(prev => [...prev, newUom]);
    toast({title: "Success", description: "New Unit of Measure created."});
    setIsNewUom(false);
    setNewUomCode('');
    setNewUomName('');
    form.setValue('uom_id', newUom.id);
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
        record_date: values.record_date ? values.record_date.toISOString() : null,
        purchase_date: values.purchase_date ? values.purchase_date.toISOString() : null,
        receive_date: values.receive_date ? values.receive_date.toISOString() : null,
        expire_date: values.expire_date ? values.expire_date.toISOString() : null,
        end_of_life_date: values.end_of_life_date ? values.end_of_life_date.toISOString() : null,
        warranty_expiry: values.warranty_expiry ? values.warranty_expiry.toISOString() : null,
      };

      // Convert empty strings to null for UUID fields
      const uuidFields = ['location_id', 'stock_id', 'uom_id', 'type_id', 'color_id', 'department_id', 'group_id', 'subgroup_id'];
      for (const field of uuidFields) {
          if (finalValues[field] === '') {
              finalValues[field] = null;
          }
      }

      if (tableName !== 'asset_parts') {
        const assetFields = [
          'type_id', 'color_id', 'department_id', 'owner', 'asset_po_number', 
          'purchase_value', 'purchase_date', 'receive_date', 'expire_date', 
          'manufacturer', 'depreciation', 'model_number', 'end_of_life_date', 
          'supplier', 'minimum_quantity', 'cpu', 'gpu', 'operating_system', 
          'ram', 'screen_size', 'storage_size', 'notes',
          'asset_name', 'serial_number', 'warranty_expiry', 'order_number',
          'status'
        ];
        assetFields.forEach(field => delete finalValues[field]);
      }

      const { error } = await supabase
        .from(tableName)
        .update(finalValues)
        .eq('id', part.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: 'Part has been updated.',
      });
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
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Asset Information</CardTitle>
            <CardDescription>
              Basic details to identify the asset.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <FormField control={form.control} name="category_id" render={({ field }) => ( <FormItem><FormLabel>Category</FormLabel><Select onValueChange={handleCategoryChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger></FormControl><SelectContent>{allCategories.map((cat) => (<SelectItem key={cat.id} value={cat.id}>{cat.name} ({cat.code})</SelectItem>))}<SelectItem value="new">Create New Category...</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
              {isNewCategory && (<div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Category</h3><Input placeholder='Category Code' value={newCategoryCode} onChange={e => setNewCategoryCode(e.target.value)} /><Input placeholder='Category Name' value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} /><Button type='button' onClick={handleAddNewCategory}>Add Category</Button></div>)}
              <FormField control={form.control} name="group_id" render={({ field }) => (<FormItem><FormLabel>Group</FormLabel><Select onValueChange={handleGroupChange} value={field.value} disabled={!form.getValues('category_id') || form.getValues('category_id') === 'new'}><FormControl><SelectTrigger><SelectValue placeholder="Select a group" /></SelectTrigger></FormControl><SelectContent>{filteredGroups.map((group) => (<SelectItem key={group.id} value={group.id}>{group.name} ({group.code})</SelectItem>))}<SelectItem value="new">Create New Group...</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
              {isNewGroup && (<div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Group</h3><Input placeholder='Group Code' value={newGroupCode} onChange={e => setNewGroupCode(e.target.value)} /><Input placeholder='Group Name' value={newGroupName} onChange={e => setNewGroupName(e.target.value)} /><Button type='button' onClick={handleAddNewGroup}>Add Group</Button></div>)}
              <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name *</FormLabel><FormControl><Input placeholder="e.g. Engine Oil Filter" {...field} value={field.value ?? ''}/></FormControl><FormMessage /></FormItem>)}/>
              <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel>Image</FormLabel><FormControl><div className="flex items-center gap-2"><Input placeholder="Image URL or upload" {...field} className="flex-grow" value={field.value ?? ''}/><input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" /><Button type="button" size="icon" variant="outline" onClick={handleUploadClick} disabled={isUploading}>{isUploading ? <Loader2 className="h-4 w-4 animate-spin"/> : <Upload className="h-4 w-4"/>}</Button></div></FormControl><FormMessage /></FormItem>)} />
          </CardContent>
        </Card>
        
        <div className="flex justify-end">
            <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Updating...' : 'Update Part'}
            </Button>
        </div>
      </form>
    </Form>
  );
}

