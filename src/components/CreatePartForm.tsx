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
import { useEffect, useState, useRef } from 'react';
import type { SparePart, Category, Group, Location, Stock, Type, Uom, Currency, Department, Color, Subgroup, Project, Condition, Floor } from '@/types';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Textarea } from './ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';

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
  const [partsInGroup, setPartsInGroup] = useState<SparePart[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryCode, setNewCategoryCode] = useState('');
  
  const [isNewGroup, setIsNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCode, setNewGroupCode] = useState('');
  
  const [isNewSubgroup, setIsNewSubgroup] = useState(false);
  const [newSubgroupName, setNewSubgroupName] = useState('');
  const [newSubgroupCode, setNewSubgroupCode] = useState('');

  const [isNewProject, setIsNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectCode, setNewProjectCode] = useState('');

  const [isNewType, setIsNewType] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeCode, setNewTypeCode] = useState('');
  
  const [isNewColor, setIsNewColor] = useState(false);
  const [newColorName, setNewColorName] = useState('');

  const [isOwnerSelectorOpen, setOwnerSelectorOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isItemCodeManuallyEdited, setIsItemCodeManuallyEdited] = useState(false);

  const [isNewLocation, setIsNewLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationCode, setNewLocationCode] = useState('');

  const [isNewDepartment, setIsNewDepartment] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [newDepartmentCode, setNewDepartmentCode] = useState('');
  
  const [isNewFloor, setIsNewFloor] = useState(false);
  const [newFloorName, setNewFloorName] = useState('');
  const [newFloorCode, setNewFloorCode] = useState('');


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

    if (!part) {
        return baseDefaults;
    }

    const clonedValues: Partial<CreatePartFormValues> = {};
    for (const key in formSchema.shape) {
        if (key in part) {
            const partKey = key as keyof SparePart;
            const value = part[partKey];
            const isDateField = ['record_date', 'purchase_date', 'receive_date', 'expire_date', 'end_of_life_date', 'warranty_expiry'].includes(key);

            // Don't clone fields that should be unique or are related to checkout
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
  const categoryId = form.watch('category_id');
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
          
          const { data, error } = await supabase
              .from(tableName)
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
        
      } catch (error) {
        toast({ title: 'Error fetching form data', description: (error as Error).message, variant: 'destructive' });
      }
    };
    fetchFormData();
  }, [toast, tableName]);

  useEffect(() => {
    if (partToClone && allGroups.length > 0 && partToClone.groups?.category_id) {
        const groupsForCategory = allGroups.filter(g => g.category_id === partToClone.groups?.category_id);
        setFilteredGroups(groupsForCategory);
    }
    if (partToClone && allSubgroups.length > 0 && partToClone.group_id) {
        const subgroupsForGroup = allSubgroups.filter(sg => sg.group_id === partToClone.group_id);
        setFilteredSubgroups(subgroupsForGroup);
    }
  }, [partToClone, allGroups, allSubgroups]);
  
  const fetchPartsForGroup = async (groupId: string) => {
    try {
      let selectQuery = 'item_code, item_name, group_id, id';
      
      const { data, error } = await supabase
        .from(tableName)
        .select(selectQuery)
        .eq('group_id', groupId);

      if (error) throw error;
      // Get unique parts by item_code for pre-filling generic data
      const uniqueParts = data.filter((part, index, self) =>
            part.item_code && self.findIndex(p => p.item_code === part.item_code) === index
      );
      setPartsInGroup(uniqueParts as any);
    } catch (error) {
      toast({ title: 'Error fetching parts for group', description: (error as Error).message, variant: 'destructive' });
    }
  };

  const handleCategoryChange = (categoryId: string) => {
    setIsItemCodeManuallyEdited(false);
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
      setPartsInGroup([]);
    }
  };

  const handleGroupChange = (groupId: string) => {
    setIsItemCodeManuallyEdited(false);
    if(groupId === 'new') {
      setIsNewGroup(true);
      form.setValue('group_id', 'new');
      setFilteredSubgroups([]);
      form.setValue('subgroup_id', '');
    } else {
      setIsNewGroup(false);
      form.setValue('group_id', groupId);
      fetchPartsForGroup(groupId);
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

  const handleProjectChange = (projectId: string) => {
    setIsItemCodeManuallyEdited(false);
    if(projectId === 'new') {
      setIsNewProject(true);
      form.setValue('project_id', 'new');
    } else {
      setIsNewProject(false);
      form.setValue('project_id', projectId);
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

  const handleColorChange = (colorId: string) => {
    if(colorId === 'new') {
      setIsNewColor(true);
      form.setValue('color_id', 'new');
    } else {
      setIsNewColor(false);
      form.setValue('color_id', colorId);
    }
  }
  
  const handleFloorChange = (floorId: string) => {
    if (floorId === 'new') {
      setIsNewFloor(true);
      form.setValue('floor_id', 'new');
    } else {
      setIsNewFloor(false);
      form.setValue('floor_id', floorId);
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
    setAllGroups(prev => [...prev, newGroup]);
    toast({title: "Success", description: "New group created."});
    setIsNewGroup(false);
    setNewGroupCode('');
    setNewGroupName('');
    const groupsForCategory = [...allGroups, newGroup].filter(g => g.category_id === categoryId);
    setFilteredGroups(groupsForCategory);
    form.setValue('group_id', newGroup.id);
    setIsItemCodeManuallyEdited(false);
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

  const handleAddNewProject = async () => {
    if (!newProjectCode || !newProjectName) {
        toast({title: "Validation Error", description: "Please enter both a code and name for the new project.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newProject, error} = await supabase.from('projects').insert({code: newProjectCode, name: newProjectName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error", description: error.message, variant: "destructive"});
        return;
    }
    setProjects(prev => [...prev, newProject]);
    toast({title: "Success", description: "New project created."});
    setIsNewProject(false);
    setNewProjectCode('');
    setNewProjectName('');
    form.setValue('project_id', newProject.id);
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

  const handleAddNewColor = async () => {
    if (!newColorName) {
      toast({ title: 'Validation Error', description: 'Please enter a name for the new color.', variant: 'destructive' });
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Check for existing color first to prevent unique constraint violation
    const { data: existingColor, error: selectError } = await supabase
        .from('colors')
        .select('id')
        .eq('name', newColorName)
        .single();
    
    // PGRST116 code means no rows were found, which is what we want for a new color.
    if (selectError && selectError.code !== 'PGRST116') {
        toast({ title: 'Error checking color', description: selectError.message, variant: 'destructive'});
        return;
    }
    
    if (existingColor) {
        toast({ title: 'Duplicate Color', description: `A color named "${newColorName}" already exists.`, variant: 'destructive'});
        return;
    }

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

   const handleLocationChange = (locationId: string) => {
    if(locationId === 'new') {
      setIsNewLocation(true);
      form.setValue('location_id', 'new');
    } else {
      setIsNewLocation(false);
      form.setValue('location_id', locationId);
    }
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
  
  const handleAddNewFloor = async () => {
    if (!newFloorCode || !newFloorName) {
        toast({title: "Validation Error", description: "Please enter both a code and name for the new floor.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newFloor, error} = await supabase.from('floors').insert({code: newFloorCode, name: newFloorName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error creating new floor", description: error.message, variant: "destructive"});
        return;
    }
    setFloors(prev => [...prev, newFloor]);
    toast({title: "Success", description: "New floor created."});
    setIsNewFloor(false);
    setNewFloorCode('');
    setNewFloorName('');
    form.setValue('floor_id', newFloor.id);
  };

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


  async function onSubmit(values: CreatePartFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in to create a part.');

      const { category_id, ...submissionValues } = values;

      const finalValues: any = {
        ...submissionValues,
        user_id: user.id,
        receive_date: values.receive_date ? values.receive_date.toISOString() : null,
        end_of_life_date: values.end_of_life_date ? values.end_of_life_date.toISOString() : null,
        warranty_expiry: values.warranty_expiry ? values.warranty_expiry.toISOString() : null,
      };

      const uuidFields = ['subgroup_id', 'type_id', 'color_id', 'project_id', 'location_id', 'department_id', 'floor_id'];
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
      
      const { error: insertError } = await supabase.from(tableName).insert(finalValues);
      if (insertError) {
        throw insertError;
      }
      toast({ title: 'Success!', description: 'New part has been created.' });

      onPartCreated();
    } catch (error) {
      toast({
        title: partToClone ? 'Error cloning asset' : 'Error creating part',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }
  
  const isAsset = tableName === 'asset_parts';
  const submitButtonText = partToClone ? 'Create Cloned Asset' : 'Create Part';


  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

        <Card>
          <CardHeader>
            <CardTitle>Asset Information</CardTitle>
            <CardDescription>
              Basic details to identify the asset. The item code will be auto-generated based on your selections.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              <FormField control={form.control} name="project_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Project</FormLabel>
                  <Select onValueChange={handleProjectChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger></FormControl>
                    <SelectContent>{projects.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name} ({p.code})</SelectItem>))}<SelectItem value="new">Create New Project...</SelectItem></SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              {isNewProject && (<div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Project</h3><Input placeholder='Project Code' value={newProjectCode} onChange={e => setNewProjectCode(e.target.value)} /><Input placeholder='Project Name' value={newProjectName} onChange={e => setNewProjectName(e.target.value)} /><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewProject(false)}>Cancel</Button><Button type='button' onClick={handleAddNewProject}>Add Project</Button></div></div>)}
              
              {isAsset && (
              <>
                  <FormField control={form.control} name="type_id" render={({ field }) => (<FormItem><FormLabel>Type</FormLabel><Select onValueChange={handleTypeChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl><SelectContent>{types.filter(t => t.category === 'A-TYPE').map((type) => (<SelectItem key={type.id} value={type.id}>{type.name}</SelectItem>))}<SelectItem value="new">Create New Type...</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                  {isNewType && (<div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Type</h3><Input placeholder='Type Code' value={newTypeCode} onChange={e => setNewTypeCode(e.target.value)} /><Input placeholder='Type Name' value={newTypeName} onChange={e => setNewTypeName(e.target.value)} /><Button type='button' onClick={handleAddNewType}>Add Type</Button></div>)}
              </>
              )}
              <FormField control={form.control} name="category_id" render={({ field }) => ( <FormItem><FormLabel>Category</FormLabel><Select onValueChange={handleCategoryChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger></FormControl><SelectContent>{allCategories.map((cat) => (<SelectItem key={cat.id} value={cat.id}>{cat.name} ({cat.code})</SelectItem>))}<SelectItem value="new">Create New Category...</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
              {isNewCategory && (<div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Category</h3><Input placeholder='Category Code' value={newCategoryCode} onChange={e => setNewCategoryCode(e.target.value)} /><Input placeholder='Category Name' value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} /><Button type='button' onClick={handleAddNewCategory}>Add Category</Button></div>)}
              
              <FormField control={form.control} name="group_id" render={({ field }) => (<FormItem><FormLabel>Group</FormLabel><Select onValueChange={handleGroupChange} value={field.value} disabled={!form.getValues('category_id') || form.getValues('category_id') === 'new'}><FormControl><SelectTrigger><SelectValue placeholder="Select a group" /></SelectTrigger></FormControl><SelectContent>{filteredGroups.map((group) => (<SelectItem key={group.id} value={group.id}>{group.name} ({group.code})</SelectItem>))}<SelectItem value="new">Create New Group...</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
              {isNewGroup && (<div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Group</h3><Input placeholder='Group Code' value={newGroupCode} onChange={e => setNewGroupCode(e.target.value)} /><Input placeholder='Group Name' value={newGroupName} onChange={e => setNewGroupName(e.target.value)} /><Button type='button' onClick={handleAddNewGroup}>Add Group</Button></div>)}

              <FormField control={form.control} name="subgroup_id" render={({ field }) => (<FormItem><FormLabel>Subgroup</FormLabel><Select onValueChange={handleSubgroupChange} value={field.value} disabled={!form.getValues('group_id') || form.getValues('group_id') === 'new'}><FormControl><SelectTrigger><SelectValue placeholder="Select a subgroup" /></SelectTrigger></FormControl><SelectContent>{filteredSubgroups.map((subgroup) => (<SelectItem key={subgroup.id} value={subgroup.id}>{subgroup.name} ({subgroup.code})</SelectItem>))}<SelectItem value="new">Create New Subgroup...</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
              {isNewSubgroup && (<div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Subgroup</h3><Input placeholder='Subgroup Code' value={newSubgroupCode} onChange={e => setNewSubgroupCode(e.target.value)} /><Input placeholder='Subgroup Name' value={newSubgroupName} onChange={e => setNewSubgroupName(e.target.value)} /><Button type='button' onClick={handleAddNewSubgroup}>Add Subgroup</Button></div>)}
            
              <FormField control={form.control} name="item_code" render={({ field }) => (<FormItem><FormLabel>Item Code</FormLabel><FormControl><Input placeholder="Auto-generated based on selections" {...field} value={field.value ?? ''} onChange={(e) => { field.onChange(e); setIsItemCodeManuallyEdited(true); }}/></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name *</FormLabel><FormControl><Input placeholder="e.g. Engine Oil Filter" {...field} value={field.value ?? ''}/></FormControl><FormMessage /></FormItem>)}/>
              
              <FormField control={form.control} name="brand" render={({ field }) => (<FormItem><FormLabel>Brand</FormLabel><FormControl><Input placeholder="e.g. Toyota" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="vehicle_model" render={({ field }) => (<FormItem><FormLabel>Model</FormLabel><FormControl><Input placeholder="e.g. Hilux" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Image</FormLabel><FormControl><div className="flex items-center gap-2"><Input placeholder="Image URL or upload" {...field} className="flex-grow" value={field.value ?? ''}/><input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" /><Button type="button" size="icon" variant="outline" onClick={handleUploadClick} disabled={isUploading}>{isUploading ? <Loader2 className="h-4 w-4 animate-spin"/> : <Upload className="h-4 w-4"/>}</Button></div></FormControl><FormMessage /></FormItem>)} />

              <FormField control={form.control} name="serial_number" render={({ field }) => (<FormItem><FormLabel>Serial Number</FormLabel><FormControl><Input placeholder="Serial Number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="color_id" render={({ field }) => (<FormItem><FormLabel>Color</FormLabel><Select onValueChange={handleColorChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select color" /></SelectTrigger></FormControl><SelectContent>{colors.map((color) => (<SelectItem key={color.id} value={color.id}>{color.name}</SelectItem>))}<SelectItem value="new">Create New Color...</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
              {isNewColor && (<div className="p-4 border rounded-md space-y-4 md:col-span-2"><h3 className="font-medium">New Color</h3><Input placeholder="Color Name" value={newColorName} onChange={(e) => setNewColorName(e.target.value)} /><div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setIsNewColor(false)}>Cancel</Button><Button type="button" onClick={handleAddNewColor}>Add Color</Button></div></div>)}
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
                  <FormField control={form.control} name="department_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Department/Section</FormLabel><div className="flex gap-2 items-end"><Select onValueChange={handleDepartmentChange} value={field.value || ''}><FormControl><SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger></FormControl><SelectContent>{departments.map((dept) => (<SelectItem key={dept.id} value={dept.id}>{dept.name} ({dept.code})</SelectItem>))}<SelectItem value="new">Create New Department...</SelectItem></SelectContent></Select>{!isNewDepartment && <Button type="button" onClick={() => setIsNewDepartment(true)}>+ New</Button>}</div><FormMessage /></FormItem>)} />
                  {isNewDepartment && (<div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Department</h3><Input placeholder='Department Code' value={newDepartmentCode} onChange={e => setNewDepartmentCode(e.target.value)} /><Input placeholder='Department Name' value={newDepartmentName} onChange={e => setNewDepartmentName(e.target.value)} /><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewDepartment(false)}>Cancel</Button><Button type='button' onClick={handleAddNewDepartment}>Add Department</Button></div></div>)}
                  
                  <FormField control={form.control} name="location_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Location</FormLabel><div className="flex gap-2 items-end"><Select onValueChange={handleLocationChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger></FormControl><SelectContent>{locations.map((loc) => (<SelectItem key={loc.id} value={loc.id}>{loc.name} ({loc.code})</SelectItem>))}<SelectItem value="new">Create New Location...</SelectItem></SelectContent></Select>{!isNewLocation && <Button type="button" onClick={() => setIsNewLocation(true)}>+ New</Button>}</div><FormMessage /></FormItem>)} />
                  {isNewLocation && (<div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Location</h3><Input placeholder='Location Code' value={newLocationCode} onChange={e => setNewLocationCode(e.target.value)} /><Input placeholder='Location Name' value={newLocationName} onChange={e => setNewLocationName(e.target.value)} /><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewLocation(false)}>Cancel</Button><Button type='button' onClick={handleAddNewLocation}>Add Location</Button></div></div>)}
                  
                  <FormField control={form.control} name="floor_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Floor</FormLabel><div className="flex gap-2 items-end"><Select onValueChange={handleFloorChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select floor" /></SelectTrigger></FormControl><SelectContent>{floors.map((floor) => (<SelectItem key={floor.id} value={floor.id}>{floor.name} ({floor.code})</SelectItem>))}<SelectItem value="new">Create New Floor...</SelectItem></SelectContent></Select>{!isNewFloor && <Button type="button" onClick={() => setIsNewFloor(true)}>+ New</Button>}</div><FormMessage /></FormItem>)} />
                  {isNewFloor && (<div className='p-4 border rounded-md space-y-4 md:col-span-2'><h3 className='font-medium'>New Floor</h3><Input placeholder='Floor Code' value={newFloorCode} onChange={e => setNewFloorCode(e.target.value)} /><Input placeholder='Floor Name' value={newFloorName} onChange={e => setNewFloorName(e.target.value)} /><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewFloor(false)}>Cancel</Button><Button type='button' onClick={handleAddNewFloor}>Add Floor</Button></div></div>)}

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
            {form.formState.isSubmitting ? 'Submitting...' : submitButtonText}
          </Button>
        </div>
      </form>
    </Form>
  );
}