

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
import { CalendarIcon, Upload, ChevronsUpDown, Check, Loader2, PlusCircle } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState, useRef } from 'react';
import type { SparePart, Category, Group, Location, Stock, Type, Department, Color, Subgroup, Project } from '@/types';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Textarea } from './ui/textarea';

const formSchema = z.object({
  group_id: z.string().min(1, 'Group is required.'),
  subgroup_id: z.string().optional(),
  project_id: z.string().min(1, 'Project is required.'),
  item_code: z.string().min(1, 'Item code is required.').optional().or(z.literal('')),
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  recorded_by: z.string().optional().or(z.literal('')),
  record_date: z.date().optional(),
  // Helper fields for the form, not in the DB
  category_id: z.string().optional(),
  // Asset specific fields
  type_id: z.string().optional(),
  color_id: z.string().optional(),
  owner: z.string().optional().or(z.literal('')),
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
  location_id: z.string().min(1, "A location must be selected"),
});


type CreatePartFormValues = z.infer<typeof formSchema>;

const defaultFormValues: Partial<CreatePartFormValues> = {
  item_name: '',
};

interface CreatePartFormProps {
  onPartCreated: () => void;
  tableName: 'spare_parts' | 'inventory_parts' | 'asset_parts';
}

export function CreatePartForm({ onPartCreated, tableName }: CreatePartFormProps) {
  const { toast } = useToast();
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [relevantCategories, setRelevantCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [allSubgroups, setAllSubgroups] = useState<Subgroup[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [colors, setColors] = useState<Color[]>([]);
  const [existingOwners, setExistingOwners] = useState<string[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);
  const [filteredSubgroups, setFilteredSubgroups] = useState<Subgroup[]>([]);
  const [partsInGroup, setPartsInGroup] = useState<SparePart[]>([]);
  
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

  const [isNewProject, setIsNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectCode, setNewProjectCode] = useState('');

  const [isNewType, setIsNewType] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeCode, setNewTypeCode] = useState('');
  
  const [isNewColor, setIsNewColor] = useState(false);
  const [newColorName, setNewColorName] = useState('');

  const [isItemSelectorOpen, setItemSelectorOpen] = useState(false);
  const [isOwnerSelectorOpen, setOwnerSelectorOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isItemCodeManuallyEdited, setIsItemCodeManuallyEdited] = useState(false);


  const form = useForm<CreatePartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: defaultFormValues,
  });

  const projectId = form.watch('project_id');
  const typeId = form.watch('type_id');
  const groupId = form.watch('group_id');
  const categoryId = form.watch('category_id');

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
        let selectQuery = '*, groups(*, categories(*)), locations(*)';
        if (tableName === 'asset_parts') {
          selectQuery += ', stocks(*), types(*)';
        } else {
          selectQuery += ', stocks(*)';
        }
        
        const promises: any[] = [
          supabase.from('categories').select('*'),
          supabase.from('groups').select('*'),
          supabase.from('subgroups').select('*'),
          supabase.from('locations').select('*'),
          supabase.from('projects').select('*'),
          supabase.from('types').select('*'),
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
          { data: projectsData, error: projError },
          { data: typesData, error: typeError },
          { data: departmentsData, error: deptError },
          { data: colorsData, error: colorError },
          assetFieldsResponse
        ] = await Promise.all(promises);

        if (catError || grpError || subGrpError || locError || typeError || deptError || colorError || projError) {
          throw catError || grpError || subGrpError || locError || typeError || deptError || colorError || projError;
        }
        
        setAllCategories(categoriesData || []);
        setAllGroups(groupsData || []);
        setAllSubgroups(subgroupsData || []);
        setLocations(locationsData || []);
        setProjects(projectsData || []);
        setTypes(typesData || []);
        setDepartments(departmentsData || []);
        setColors(colorsData || []);

        if (assetFieldsResponse && assetFieldsResponse.data) {
            const data = assetFieldsResponse.data as { owner: string | null }[];
            setExistingOwners(Array.from(new Set(data.map(d => d.owner).filter(Boolean) as string[])));
        }
        
        setRelevantCategories(categoriesData || []);
        
      } catch (error) {
        toast({ title: 'Error fetching form data', description: (error as Error).message, variant: 'destructive' });
      }
    };
    fetchFormData();
  }, [toast, tableName]);
  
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

  const handlePartSelect = async (itemCode: string) => {
    try {
        const { data, error } = await supabase
            .from(tableName)
            .select('*')
            .eq('item_code', itemCode)
            .limit(1)
            .single();

        if (error && error.code !== 'PGRST116') throw error; // Ignore "no rows found"

        if (data) {
             const selectedPart = data as SparePart;
             const { id, created_at, user_id, locations, stocks, types, uom, location_id, ...formData } = selectedPart;
             const values: Partial<CreatePartFormValues> = {};
            for (const key in formSchema.shape) {
                if (key in formData) {
                    const partKey = key as keyof typeof formData;
                    const value = formData[partKey];
                    if (key === 'record_date' && typeof value === 'string') {
                        (values as any)[key] = new Date(value);
                    } else if(value !== null && value !== undefined) {
                        (values as any)[key] = value;
                    }
                }
            }
             form.reset({
                ...defaultFormValues, // Start with defaults
                ...values,
                project_id: '', // Clear project so user has to select a new one
            });
            form.setValue('item_code', selectedPart.item_code || ''); // Ensure item code is set
        }

    } catch (e) {
        toast({ title: 'Error pre-filling part data', description: (e as Error).message, variant: 'destructive' });
    }
    
    setItemSelectorOpen(false);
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
    setRelevantCategories(prev => [...prev, newCategory]);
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


  async function onSubmit(values: CreatePartFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in to create a part.');

      const { category_id, ...submissionValues } = values;

      const finalValues: any = {
        ...submissionValues,
        user_id: user.id,
        record_date: values.record_date ? values.record_date.toISOString() : null,
        purchase_date: values.purchase_date ? values.purchase_date.toISOString() : null,
        receive_date: values.receive_date ? values.receive_date.toISOString() : null,
        expire_date: values.expire_date ? values.expire_date.toISOString() : null,
        end_of_life_date: values.end_of_life_date ? values.end_of_life_date.toISOString() : null,
        warranty_expiry: values.warranty_expiry ? values.warranty_expiry.toISOString() : null,
      };

      if (tableName !== 'asset_parts') {
        const assetFields = [
          'type_id', 'color_id', 'owner', 'asset_po_number', 
          'purchase_value', 'purchase_date', 'receive_date', 'expire_date', 
          'manufacturer', 'depreciation', 'model_number', 'end_of_life_date', 
          'supplier', 'minimum_quantity', 'cpu', 'gpu', 'operating_system', 
          'ram', 'screen_size', 'storage_size', 'notes',
          'asset_name', 'serial_number', 'warranty_expiry', 'order_number'
        ];
        assetFields.forEach(field => delete finalValues[field]);
      }
      
      const { data: existingPart, error: findError } = await supabase
        .from(tableName)
        .select('id')
        .eq('item_code', values.item_code!)
        .limit(1)
        .single();
      
      if (findError && findError.code !== 'PGRST116') { // PGRST116 means no rows found
          throw findError;
      }

      if (existingPart) {
          const { error: updateError } = await supabase
            .from(tableName)
            .update(finalValues)
            .eq('id', existingPart.id);
          
          if (updateError) throw updateError;
          toast({ title: 'Success!', description: 'Part has been updated for this location.' });

      } else {
          const { error: insertError } = await supabase.from(tableName).insert(finalValues);
          if (insertError) {
            throw insertError;
          }
          toast({ title: 'Success!', description: 'New part has been created.' });
      }

      onPartCreated();
    } catch (error) {
      toast({
        title: 'Error creating/updating part',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }
  
  const isAsset = tableName === 'asset_parts';

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Column 1 */}
          <div className="space-y-4">
             <FormField
                control={form.control}
                name="location_id"
                render={({ field }) => (
                    <FormItem className="flex flex-col">
                        <FormLabel>Location</FormLabel>
                        <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                    <Button variant="outline" role="combobox" className={cn("w-full justify-between", !field.value && "text-muted-foreground")}>
                                        {field.value ? locations.find(loc => loc.id === field.value)?.name : "Select or type new location"}
                                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                    </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                <Command>
                                    <CommandInput placeholder="Search location..." onValueChange={(value) => setNewLocationName(value)}/>
                                    <CommandList>
                                        <CommandEmpty>
                                            <Button variant="ghost" className="w-full" onClick={() => handleAddNewLocation()}>
                                                <PlusCircle className="mr-2 h-4 w-4" /> Add "{newLocationName}"
                                            </Button>
                                        </CommandEmpty>
                                        <CommandGroup>
                                            {locations.map(loc => (
                                                <CommandItem value={loc.name} key={loc.id} onSelect={() => { form.setValue("location_id", loc.id);}}>
                                                    <Check className={cn("mr-2 h-4 w-4", loc.id === field.value ? "opacity-100" : "opacity-0")} />
                                                    {loc.name} ({loc.code})
                                                </CommandItem>
                                            ))}
                                        </CommandGroup>
                                    </CommandList>
                                </Command>
                            </PopoverContent>
                        </Popover>
                        <FormMessage />
                    </FormItem>
                )}
            />
            {isNewLocation && (
                <div className='p-4 border rounded-md space-y-4'>
                    <h3 className='font-medium'>New Location</h3>
                    <Input placeholder='Location Code' value={newLocationCode} onChange={e => setNewLocationCode(e.target.value)} />
                    <Input placeholder='Location Name' value={newLocationName} onChange={e => setNewLocationName(e.target.value)} />
                    <div className="flex justify-end gap-2">
                      <Button type='button' variant="ghost" onClick={() => setIsNewLocation(false)}>Cancel</Button>
                      <Button type='button' onClick={handleAddNewLocation}>Add Location</Button>
                    </div>
                </div>
            )}

            <FormField control={form.control} name="project_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Project *</FormLabel>
                  <Select onValueChange={handleProjectChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger></FormControl>
                    <SelectContent>{projects.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name} ({p.code})</SelectItem>))}<SelectItem value="new">Create New Project...</SelectItem></SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
            )} />
            {isNewProject && (<div className='p-4 border rounded-md space-y-4'><h3 className='font-medium'>New Project</h3><Input placeholder='Project Code' value={newProjectCode} onChange={e => setNewProjectCode(e.target.value)} /><Input placeholder='Project Name' value={newProjectName} onChange={e => setNewProjectName(e.target.value)} /><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewProject(false)}>Cancel</Button><Button type='button' onClick={handleAddNewProject}>Add Project</Button></div></div>)}
            
            {isAsset && (
              <>
                <FormField control={form.control} name="type_id" render={({ field }) => (<FormItem><FormLabel>Type</FormLabel><Select onValueChange={handleTypeChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl><SelectContent>{types.filter(t => t.category === 'A-TYPE').map((type) => (<SelectItem key={type.id} value={type.id}>{type.name} ({type.code})</SelectItem>))}<SelectItem value="new">Create New Type...</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                {isNewType && (<div className='p-4 border rounded-md space-y-4'><h3 className='font-medium'>New Type</h3><Input placeholder='Type Code' value={newTypeCode} onChange={e => setNewTypeCode(e.target.value)} /><Input placeholder='Type Name' value={newTypeName} onChange={e => setNewTypeName(e.target.value)} /><div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewType(false)}>Cancel</Button><Button type='button' onClick={handleAddNewType}>Add Type</Button></div></div>)}
              </>
            )}
            <FormField
              control={form.control}
              name="category_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                   <Select onValueChange={handleCategoryChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {relevantCategories.map((cat) => (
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
                    <div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewCategory(false)}>Cancel</Button><Button type='button' onClick={handleAddNewCategory}>Add Category</Button></div>
                </div>
            )}
            
            <FormField
              control={form.control}
              name="group_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Group</FormLabel>
                   <Select onValueChange={handleGroupChange} value={field.value} disabled={!form.getValues('category_id') || form.getValues('category_id') === 'new'}>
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
                    <div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewGroup(false)}>Cancel</Button><Button type='button' onClick={handleAddNewGroup}>Add Group</Button></div>
                </div>
            )}

            <FormField
              control={form.control}
              name="subgroup_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Subgroup</FormLabel>
                   <Select onValueChange={handleSubgroupChange} value={field.value} disabled={!form.getValues('group_id') || form.getValues('group_id') === 'new'}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a subgroup" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {filteredSubgroups.map((subgroup) => (
                        <SelectItem key={subgroup.id} value={subgroup.id}>
                          {subgroup.name} ({subgroup.code})
                        </SelectItem>
                      ))}
                       <SelectItem value="new">Create New Subgroup...</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isNewSubgroup && (
                <div className='p-4 border rounded-md space-y-4'>
                    <h3 className='font-medium'>New Subgroup</h3>
                    <Input placeholder='Subgroup Code' value={newSubgroupCode} onChange={e => setNewSubgroupCode(e.target.value)} />
                    <Input placeholder='Subgroup Name' value={newSubgroupName} onChange={e => setNewSubgroupName(e.target.value)} />
                    <div className="flex justify-end gap-2"><Button type='button' variant="ghost" onClick={() => setIsNewSubgroup(false)}>Cancel</Button><Button type='button' onClick={handleAddNewSubgroup}>Add Subgroup</Button></div>
                </div>
            )}
            <FormField
              control={form.control}
              name="item_code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Item Code</FormLabel>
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
              )}
            />
            <FormField
              control={form.control}
              name="item_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Item Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Engine Oil Filter" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="image_url"
              render={({ field }) => (
                <FormItem>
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

          {/* Column 2 */}
          <div className="space-y-4">
             <FormField control={form.control} name="recorded_by" render={({ field }) => (<FormItem><FormLabel>Recorded By</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} value={field.value ?? ''}/></FormControl><FormMessage /></FormItem>)} />
             <FormField control={form.control} name="record_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Record Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? (format(field.value, 'PPP')) : (<span>Pick a date</span>)}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date() || date < new Date('1900-01-01')} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
          </div>

          {/* Column 3 */}
          <div className="space-y-4">
             {isAsset && (
              <>
                <FormField control={form.control} name="color_id" render={({ field }) => (<FormItem><FormLabel>Color</FormLabel><Select onValueChange={handleColorChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select color" /></SelectTrigger></FormControl><SelectContent>{colors.map((color) => (<SelectItem key={color.id} value={color.id}>{color.name}</SelectItem>))}<SelectItem value="new">Create New Color...</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                {isNewColor && (<div className="p-4 border rounded-md space-y-4"><h3 className="font-medium">New Color</h3><Input placeholder="Color Name" value={newColorName} onChange={(e) => setNewColorName(e.target.value)} /><div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setIsNewColor(false)}>Cancel</Button><Button type="button" onClick={handleAddNewColor}>Add Color</Button></div></div>)}
                <FormField control={form.control} name="owner" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Owner</FormLabel><Popover open={isOwnerSelectorOpen} onOpenChange={setOwnerSelectorOpen}><PopoverTrigger asChild><FormControl><Button variant="outline" role="combobox" className={cn("w-full justify-between", !field.value && "text-muted-foreground")}>{field.value || "Select or type owner..."}<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search owner..." onValueChange={field.onChange} /><CommandList><CommandEmpty>No owners found. Type to add new.</CommandEmpty><CommandGroup>{existingOwners.map((owner) => (<CommandItem key={owner} value={owner} onSelect={() => { form.setValue("owner", owner); setOwnerSelectorOpen(false); }}><Check className={cn("mr-2 h-4 w-4", owner === field.value ? "opacity-100" : "opacity-0")} />{owner}</CommandItem>))}</CommandGroup></CommandList></Command></PopoverContent></Popover><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="asset_po_number" render={({ field }) => (<FormItem><FormLabel>Asset PO Number</FormLabel><FormControl><Input placeholder="e.g. PO12345" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="purchase_value" render={({ field }) => (<FormItem><FormLabel>Purchase Cost</FormLabel><FormControl><Input type="number" step="0.01" placeholder="e.g. 1200.50" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="purchase_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Purchase Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? (format(new Date(field.value), 'PPP')) : (<span>Pick a date</span>)}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="receive_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Receive Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? (format(new Date(field.value), 'PPP')) : (<span>Pick a date</span>)}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="expire_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Expire Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? (format(new Date(field.value), 'PPP')) : (<span>Pick a date</span>)}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="manufacturer" render={({ field }) => (<FormItem><FormLabel>Manufacturer</FormLabel><FormControl><Input placeholder="e.g. Dell, Toyota" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="model_number" render={({ field }) => (<FormItem><FormLabel>Model Number</FormLabel><FormControl><Input placeholder="e.g. XPS 15, Corolla" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="supplier" render={({ field }) => (<FormItem><FormLabel>Supplier</FormLabel><FormControl><Input placeholder="e.g. Official Dealer" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="depreciation" render={({ field }) => (<FormItem><FormLabel>Depreciation (%)</FormLabel><FormControl><Input type="number" placeholder="e.g. 10" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="minimum_quantity" render={({ field }) => (<FormItem><FormLabel>Minimum Quantity</FormLabel><FormControl><Input type="number" placeholder="e.g. 1" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="end_of_life_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>End of Life</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? format(new Date(field.value), 'PPP') : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="cpu" render={({ field }) => (<FormItem><FormLabel>CPU</FormLabel><FormControl><Input placeholder="e.g. Intel Core i7" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="gpu" render={({ field }) => (<FormItem><FormLabel>GPU</FormLabel><FormControl><Input placeholder="e.g. NVIDIA RTX 3050" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="operating_system" render={({ field }) => (<FormItem><FormLabel>Operating System</FormLabel><FormControl><Input placeholder="e.g. Windows 11" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="ram" render={({ field }) => (<FormItem><FormLabel>RAM</FormLabel><FormControl><Input placeholder="e.g. 16GB" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="screen_size" render={({ field }) => (<FormItem><FormLabel>Screen Size</FormLabel><FormControl><Input placeholder="e.g. 15.6 inches" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="storage_size" render={({ field }) => (<FormItem><FormLabel>Storage</FormLabel><FormControl><Input placeholder="e.g. 512GB SSD" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Any additional notes..." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="asset_name" render={({ field }) => (<FormItem><FormLabel>Asset Name</FormLabel><FormControl><Input placeholder="e.g. CEO's Laptop" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="serial_number" render={({ field }) => (<FormItem><FormLabel>Serial Number</FormLabel><FormControl><Input placeholder="Serial Number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="warranty_expiry" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Warranty Expiry</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>{field.value ? format(new Date(field.value), 'PPP') : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value ? new Date(field.value) : undefined} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="order_number" render={({ field }) => (<FormItem><FormLabel>Order Number</FormLabel><FormControl><Input placeholder="Order Number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              </>
            )}
          </div>
        </div>

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Submitting...' : 'Create or Update Part'}
        </Button>
      </form>
    </Form>
  );
}
