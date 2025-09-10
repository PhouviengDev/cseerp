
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
import { CalendarIcon, Upload } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState } from 'react';
import type { SparePart } from '@/types';

const formSchema = z.object({
  category_code: z.string().optional().or(z.literal('')),
  category_name: z.string().optional().or(z.literal('')),
  group_code: z.string().optional().or(z.literal('')),
  group_name: z.string().optional().or(z.literal('')),
  item_code: z.string().optional().or(z.literal('')),
  item_name: z.string().min(2, 'Item Name must be at least 2 characters.'),
  image_url: z.string().url().optional().or(z.literal('')),
  location_code: z.string().optional().or(z.literal('')),
  location_name: z.string().optional().or(z.literal('')),
  stock_name: z.string().optional().or(z.literal('')),
  stock_code: z.string().optional().or(z.literal('')),
  opening_balance_quantity: z.coerce.number().optional(),
  opening_balance_value: z.coerce.number().optional(),
  received_quantity: z.coerce.number().optional(),
  total_quantity: z.coerce.number().optional(),
  unit_of_measure: z.string().optional().or(z.literal('')),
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
  status: z.string().optional().or(z.literal('')),
  item_barcode: z.string().optional().or(z.literal('')),
  recorded_by: z.string().optional().or(z.literal('')),
  record_date: z.date().optional(),
});

type CreatePartFormValues = z.infer<typeof formSchema>;

const defaultFormValues: CreatePartFormValues = {
  item_name: '',
  status: 'Pending',
  category_code: '',
  category_name: '',
  group_code: '',
  group_name: '',
  item_code: '',
  image_url: '',
  location_code: '',
  location_name: '',
  stock_name: '',
  stock_code: '',
  opening_balance_quantity: 0,
  opening_balance_value: 0,
  received_quantity: 0,
  total_quantity: 0,
  unit_of_measure: '',
  original_currency: '',
  monthly_received_value: 0,
  cumulative_received_value: 0,
  exchange_rate: 0,
  equivalent_in_usd: 0,
  unit_price_usd: 0,
  issued_quantity: 0,
  issued_value_usd: 0,
  remaining_quantity: 0,
  remaining_value_usd: 0,
  item_barcode: '',
  recorded_by: '',
  record_date: undefined,
};

interface CreatePartFormProps {
  onPartCreated: () => void;
}

export function CreatePartForm({ onPartCreated }: CreatePartFormProps) {
  const { toast } = useToast();
  const [allParts, setAllParts] = useState<SparePart[]>([]);
  const [categories, setCategories] = useState<Pick<SparePart, 'category_code' | 'category_name'>[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Pick<SparePart, 'group_code' | 'group_name'>[]>([]);
  const [filteredItems, setFilteredItems] = useState<Pick<SparePart, 'item_code' | 'item_name'>[]>([]);

  const [isNewCategory, setIsNewCategory] = useState(false);
  const [isNewGroup, setIsNewGroup] = useState(false);
  const [isNewItem, setIsNewItem] = useState(false);

  const form = useForm<CreatePartFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: defaultFormValues,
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
    async function fetchFormData() {
      const { data, error } = await supabase
        .from('spare_parts')
        .select('*');

      if (error) {
        toast({ title: 'Error fetching form data', description: error.message, variant: 'destructive' });
        return;
      }
      setAllParts(data);
      
      const uniqueCategories = data.filter(
        (category, index, self) =>
          category.category_code && index === self.findIndex((c) => c.category_code === category.category_code)
      ).map(({category_code, category_name}) => ({category_code, category_name}));

      setCategories(uniqueCategories as Pick<SparePart, 'category_code' | 'category_name'>[]);
    }

    fetchFormData();
  }, [toast]);

  const handleCategoryChange = (categoryCode: string) => {
    const selectedCategory = categories.find(c => c.category_code === categoryCode);
    if (selectedCategory) {
      form.setValue('category_code', selectedCategory.category_code);
      form.setValue('category_name', selectedCategory.category_name);
      
      const groupsForCategory = allParts
        .filter(item => item.category_code === categoryCode)
        .filter((group, index, self) => group.group_code && index === self.findIndex(g => g.group_code === group.group_code))
        .map(({group_code, group_name}) => ({group_code, group_name}));
      
      setFilteredGroups(groupsForCategory as Pick<SparePart, 'group_code' | 'group_name'>[]);
      setFilteredItems([]);

      form.setValue('group_code', '');
      form.setValue('group_name', '');
      form.setValue('item_code', '');
      setIsNewGroup(false);
      setIsNewItem(false);
    }
  };
  
  const handleGroupChange = (groupCode: string) => {
    const selectedGroup = filteredGroups.find(g => g.group_code === groupCode);
    if(selectedGroup) {
        form.setValue('group_code', selectedGroup.group_code);
        form.setValue('group_name', selectedGroup.group_name);
        
        const itemsForGroup = allParts
            .filter(item => item.group_code === groupCode)
            .filter((item, index, self) => item.item_code && index === self.findIndex(i => i.item_code === item.item_code))
            .map(({item_code, item_name}) => ({item_code, item_name}));
        
        setFilteredItems(itemsForGroup as Pick<SparePart, 'item_code' | 'item_name'>[]);
        form.setValue('item_code', '');
        setIsNewItem(false);
    }
  }

  const handleItemChange = (itemCode: string) => {
    const selectedPart = allParts.find(p => p.item_code === itemCode);
    if (selectedPart) {
      // Reset form with the selected part's data
      const newValues: Partial<CreatePartFormValues> = {};
       for (const key in formSchema.shape) {
        if (key in selectedPart) {
          const partKey = key as keyof SparePart;
          const value = selectedPart[partKey];
          if (key === 'record_date' && typeof value === 'string') {
            (newValues as any)[key] = new Date(value);
          } else if(value !== null && value !== undefined) {
            (newValues as any)[key] = value;
          }
        }
      }
      form.reset({ ...defaultFormValues, ...newValues });
    }
  }

  async function onSubmit(values: CreatePartFormValues) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in to create a part.');

      const submissionValues = {
        ...values,
        record_date: values.record_date ? values.record_date.toISOString() : null,
      };

      const { error } = await supabase
        .from('spare_parts')
        .insert([{ ...submissionValues, user_id: user.id }]);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: 'New spare part has been added.',
      });
      onPartCreated();
    } catch (error) {
      toast({
        title: 'Error creating part',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Column 1 */}
          <div className="space-y-4">
            <FormItem>
                <FormLabel>Category</FormLabel>
                <div className="flex gap-2">
                    {isNewCategory ? (
                        <FormField
                            control={form.control}
                            name="category_code"
                            render={({ field }) => (
                                <Input placeholder="New Category Code" {...field} value={field.value ?? ''} />
                            )}
                        />
                    ) : (
                        <FormField
                            control={form.control}
                            name="category_code"
                            render={({ field }) => (
                                <Select onValueChange={(value) => { field.onChange(value); handleCategoryChange(value); }} value={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select a category" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        {categories.map((cat, index) => (
                                            <SelectItem key={`${cat.category_code}-${index}`} value={cat.category_code!}>
                                                {cat.category_code}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        />
                    )}
                    <Button type="button" variant="outline" onClick={() => setIsNewCategory(!isNewCategory)}>
                        {isNewCategory ? 'Select' : 'New'}
                    </Button>
                </div>
                <FormMessage />
            </FormItem>
             <FormField
              control={form.control}
              name="category_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Maintenance Parts" {...field} readOnly={!isNewCategory} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormItem>
                <FormLabel>Group</FormLabel>
                <div className="flex gap-2">
                {isNewGroup ? (
                    <FormField
                        control={form.control}
                        name="group_code"
                        render={({ field }) => (
                            <Input placeholder="New Group Code" {...field} value={field.value ?? ''} />
                        )}
                    />
                ) : (
                    <FormField
                        control={form.control}
                        name="group_code"
                        render={({ field }) => (
                            <Select onValueChange={(value) => { field.onChange(value); handleGroupChange(value); }} value={field.value} disabled={!form.getValues('category_code')}>
                                <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a group" />
                                </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                {filteredGroups.map((group, index) => (
                                    <SelectItem key={`${group.group_code}-${index}`} value={group.group_code!}>
                                    {group.group_code}
                                    </SelectItem>
                                ))}
                                </SelectContent>
                            </Select>
                        )}
                    />
                )}
                 <Button type="button" variant="outline" onClick={() => setIsNewGroup(!isNewGroup)} disabled={!form.getValues('category_code') && !isNewCategory}>
                    {isNewGroup ? 'Select' : 'New'}
                </Button>
                </div>
                <FormMessage />
            </FormItem>
            <FormField
              control={form.control}
              name="group_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Group Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Filters" {...field} readOnly={!isNewGroup} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormItem>
                <FormLabel>Item</FormLabel>
                <div className="flex gap-2">
                {isNewItem ? (
                     <FormField
                        control={form.control}
                        name="item_code"
                        render={({ field }) => (
                            <Input placeholder="New Item Code" {...field} value={field.value ?? ''} />
                        )}
                    />
                ) : (
                    <FormField
                        control={form.control}
                        name="item_code"
                        render={({ field }) => (
                            <Select onValueChange={(value) => { field.onChange(value); handleItemChange(value); }} value={field.value} disabled={!form.getValues('group_code')}>
                                <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select an item" />
                                </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                {filteredItems.map((item, index) => (
                                    <SelectItem key={`${item.item_code}-${index}`} value={item.item_code!}>
                                    {item.item_code} - {item.item_name}
                                    </SelectItem>
                                ))}
                                </SelectContent>
                            </Select>
                        )}
                    />
                )}
                 <Button type="button" variant="outline" onClick={() => setIsNewItem(!isNewItem)} disabled={!form.getValues('group_code') && !isNewGroup}>
                    {isNewItem ? 'Select' : 'New'}
                </Button>
                </div>
                <FormMessage />
            </FormItem>
            <FormField
              control={form.control}
              name="item_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Item Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Engine Oil Filter" {...field} readOnly={!isNewItem} value={field.value ?? ''}/>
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
                       <Button type="button" size="icon" variant="outline" disabled>
                         <Upload className="h-4 w-4"/>
                       </Button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="location_code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Location Code</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. WH-A1" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="location_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Location Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Warehouse A, Shelf 1" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="stock_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Stock Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Central Warehouse Stock" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="stock_code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Stock Code</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. STK-001" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Column 2 */}
          <div className="space-y-4">
             <FormField
              control={form.control}
              name="opening_balance_quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Opening Balance Quantity</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="e.g. 50" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="opening_balance_value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Opening Balance Value</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="e.g. 500.00" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="received_quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Received Quantity</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="e.g. 10" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="total_quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Total Quantity</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="e.g. 60" {...field} value={field.value ?? ''} readOnly />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="unit_of_measure"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Unit of Measure</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. PCS" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="original_currency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Original Currency</FormLabel>
                   <Select onValueChange={field.onChange} value={field.value}>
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
              name="monthly_received_value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Monthly Received Value</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="e.g. 100.00" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="cumulative_received_value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cumulative Received Value</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="e.g. 600.00" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
              <FormField
              control={form.control}
              name="exchange_rate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Exchange Rate</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.0001" placeholder="e.g. 21500" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="equivalent_in_usd"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Equivalent in USD</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="e.g. 600.00" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Column 3 */}
          <div className="space-y-4">
             <FormField
              control={form.control}
              name="unit_price_usd"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Unit Price (USD)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="e.g. 10.00" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="issued_quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Issued Quantity</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="e.g. 5" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="issued_value_usd"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Issued Value (USD)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="e.g. 50.00" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="remaining_quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Remaining Quantity</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="e.g. 55" {...field} value={field.value ?? ''} readOnly/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="remaining_value_usd"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Remaining Value (USD)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" placeholder="e.g. 550.00" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                   <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Inactive">Inactive</SelectItem>
                      <SelectItem value="Pending">Pending</SelectItem>
                      <SelectItem value="Approved">Approved</SelectItem>
                      <SelectItem value="Rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="item_barcode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Item Barcode</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. 123456789012" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="recorded_by"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Recorded By</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. John Doe" {...field} value={field.value ?? ''}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="record_date"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Record Date</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={'outline'}
                          className={cn(
                            'w-full pl-3 text-left font-normal',
                            !field.value && 'text-muted-foreground'
                          )}
                        >
                          {field.value ? (
                            format(field.value, 'PPP')
                          ) : (
                            <span>Pick a date</span>
                          )}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        disabled={(date) =>
                          date > new Date() || date < new Date('1900-01-01')
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Creating...' : 'Create Part'}
        </Button>
      </form>
    </Form>
  );
}

    

    
