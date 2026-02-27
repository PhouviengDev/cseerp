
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
import { CalendarIcon, Upload, Loader2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState, useRef } from 'react';
import type { SparePart, Category, Group, Type, Supplier } from '@/types';
import { Textarea } from './ui/textarea';

const formSchema = z.object({
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  category_id: z.string().optional(),
  group_id: z.string().optional(),
  type_id: z.string().optional(),
  manufacturer: z.string().optional().or(z.literal('')),
  depreciation: z.coerce.number().optional(),
  model_number: z.string().optional().or(z.literal('')),
  end_of_life_date: z.date().optional(),
  purchase_value: z.coerce.number().optional(),
  supplier: z.string().optional().or(z.literal('')),
  minimum_quantity: z.coerce.number().optional(),
  cpu: z.string().optional().or(z.literal('')),
  gpu: z.string().optional().or(z.literal('')),
  operating_system: z.string().optional().or(z.literal('')),
  ram: z.string().optional().or(z.literal('')),
  screen_size: z.string().optional().or(z.literal('')),
  storage_size: z.string().optional().or(z.literal('')),
  notes: z.string().optional().or(z.literal('')),
});


type EditProductFormValues = z.infer<typeof formSchema>;

interface EditProductFormProps {
  product: SparePart;
  onProductUpdated: () => void;
}

export function EditProductForm({ product, onProductUpdated }: EditProductFormProps) {
  const { toast } = useToast();
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [types, setTypes] = useState<Type[]>([]);
  const [allSuppliers, setAllSuppliers] = useState<Supplier[]>([]);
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

  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<EditProductFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        item_name: product.item_name || '',
        image_url: product.image_url || '',
        category_id: product.groups?.category_id || '',
        group_id: product.group_id || '',
        type_id: product.type_id || '',
        manufacturer: product.manufacturer || '',
        depreciation: product.depreciation || undefined,
        model_number: product.model_number || '',
        end_of_life_date: product.end_of_life_date ? new Date(product.end_of_life_date) : undefined,
        purchase_value: product.purchase_value || undefined,
        supplier: product.supplier || '',
        minimum_quantity: product.minimum_quantity || undefined,
        cpu: product.cpu || '',
        gpu: product.gpu || '',
        operating_system: product.operating_system || '',
        ram: product.ram || '',
        screen_size: product.screen_size || '',
        storage_size: product.storage_size || '',
        notes: product.notes || '',
    },
  });

  useEffect(() => {
    async function fetchFormData() {
      try {
        const [
          { data: categoriesData, error: catError },
          { data: groupsData, error: grpError },
          { data: typesData, error: typeError },
          { data: suppliersData, error: supError },
        ] = await Promise.all([
          supabase.from('categories').select('*'),
          supabase.from('groups').select('*, categories(id, name, code)'),
          supabase.from('types').select('*').eq('category', 'A-TYPE'),
          supabase.from('suppliers').select('*').order('supplier_company_name'),
        ]);

        if (catError || grpError || typeError || supError) {
          throw catError || grpError || typeError || supError;
        }
        
        setAllCategories(categoriesData || []);
        setAllGroups(groupsData as any || []);
        setTypes(typesData || []);
        setAllSuppliers(suppliersData || []);
        
        if (product.groups?.category_id && groupsData) {
             const groupsForCategory = (groupsData as any[]).filter(g => g.category_id === product.groups?.category_id);
            setFilteredGroups(groupsForCategory);
        }
        
      } catch (error) {
        toast({ title: 'Error fetching form data', description: (error as Error).message, variant: 'destructive' });
      }
    };
    fetchFormData();
  }, [product, toast]);
  

  const handleCategoryChange = (categoryId: string) => {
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
    if(groupId === 'new') {
      setIsNewGroup(true);
      form.setValue('group_id', 'new');
    } else {
      setIsNewGroup(false);
      form.setValue('group_id', groupId);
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
    setAllGroups(prev => [...prev, newGroup as any]);
    toast({title: "Success", description: "New group created."});
    setIsNewGroup(false);
    setNewGroupCode('');
    setNewGroupName('');
    const groupsForCategory = [...allGroups, newGroup].filter(g => g.category_id === categoryId);
    setFilteredGroups(groupsForCategory as any[]);
    form.setValue('group_id', newGroup.id);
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


  async function onSubmit(values: EditProductFormValues) {
    try {
      const submissionData: any = {
        ...values,
        end_of_life_date: values.end_of_life_date ? values.end_of_life_date.toISOString() : null,
      };

      const uuidFields = ['group_id', 'type_id'];
      uuidFields.forEach(field => {
        if (submissionData[field] === '' || submissionData[field] === 'new') {
          submissionData[field] = null;
        }
      });

      const { error } = await supabase
        .from('asset_parts')
        .update(submissionData)
        .eq('item_code', product.item_code!);

      if (error) throw error;
      
      toast({ title: 'Success!', description: 'Product definition has been updated for all associated assets.' });
      onProductUpdated();
    } catch (error) {
      toast({
        title: 'Error updating product',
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
            <FormItem>
              <FormLabel>Item Code</FormLabel>
              <FormControl>
                <Input value={product.item_code} disabled />
              </FormControl>
            </FormItem>
            <FormField control={form.control} name="item_name" render={({ field }) => (<FormItem><FormLabel>Item Name</FormLabel><FormControl><Input placeholder="e.g. Dell XPS 15 Laptop" {...field} value={field.value ?? ''}/></FormControl><FormMessage /></FormItem>)}/>
            <FormField control={form.control} name="image_url" render={({ field }) => (<FormItem><FormLabel>Image</FormLabel><FormControl><div className="flex items-center gap-2"><Input placeholder="Image URL or upload" {...field} className="flex-grow" value={field.value ?? ''}/><input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" /><Button type="button" size="icon" variant="outline" onClick={handleUploadClick} disabled={isUploading}>{isUploading ? <Loader2 className="h-4 w-4 animate-spin"/> : <Upload className="h-4 w-4"/>}</Button></div></FormControl><FormMessage /></FormItem>)} />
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
            <FormField control={form.control} name="manufacturer" render={({ field }) => (<FormItem><FormLabel>Manufacturer</FormLabel><FormControl><Input placeholder="e.g. Dell, Toyota" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="model_number" render={({ field }) => (<FormItem><FormLabel>Model Number</FormLabel><FormControl><Input placeholder="e.g. XPS 15, Corolla" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="depreciation" render={({ field }) => (<FormItem><FormLabel>Depreciation (%)</FormLabel><FormControl><Input type="number" placeholder="e.g. 10" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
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
             <FormField
              control={form.control}
              name="purchase_value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Default Purchase Cost</FormLabel>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">USD</span>
                    <FormControl>
                      <Input type="number" step="0.01" placeholder="Default Purchase Cost" {...field} value={field.value ?? ''} className="pl-12" />
                    </FormControl>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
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
          </div>
        </div>

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Updating...' : 'Update Product'}
        </Button>
      </form>
    </Form>
  );
}
