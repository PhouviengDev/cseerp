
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
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import { CalendarIcon, ChevronsUpDown, Check, Loader2, X, AlertCircle } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState, useMemo } from 'react';
import type { SparePart, Employee, PartType, License } from '@/types';
import { TransactionType } from '@/types';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Card, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import { Alert, AlertTitle, AlertDescription } from './ui/alert';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from './ui/select';
import { EmployeeForm } from './EmployeeForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';

type SelectableItem = (SparePart | License) & { part_type: PartType; name: string };

const formSchema = z.object({
  checkout_to: z.string().min(1, "An employee must be selected."),
  checkout_date: z.date({ required_error: "Checkout date is required." }),
  expected_return_date: z.date().optional(),
  asset_conditions: z.string().optional(),
  notes: z.string().optional(),
  confirmation_email_notes: z.string().optional(),
});

type PicklistFormValues = z.infer<typeof formSchema>;

const MultiSelectCombobox = ({
    items,
    selectedItems,
    onSelect,
    placeholder,
    disabled
}: {
    items: SelectableItem[];
    selectedItems: SelectableItem[];
    onSelect: (item: SelectableItem, isSelected: boolean) => void;
    placeholder: string;
    disabled?: boolean;
}) => {
    const [open, setOpen] = useState(false);
    const selectedItemIds = new Set(selectedItems.map(item => item.id));

    return (
        <div className="space-y-2">
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button variant="outline" role="combobox" className="w-full justify-between font-normal" disabled={disabled}>
                        {placeholder}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                    <Command>
                        <CommandInput placeholder={placeholder} />
                        <CommandList>
                            <CommandEmpty>No items found.</CommandEmpty>
                            <CommandGroup>
                                {items.map((item) => (
                                    <CommandItem
                                        key={item.id}
                                        value={`${item.name} (${item.item_code || item.id.substring(0, 5)})`}
                                        onSelect={() => {
                                            onSelect(item, !selectedItemIds.has(item.id));
                                        }}
                                    >
                                        <Check className={cn("mr-2 h-4 w-4", selectedItemIds.has(item.id) ? "opacity-100" : "opacity-0")} />
                                        {item.name}
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
            <div className="flex flex-wrap gap-1 min-h-[24px]">
                {selectedItems.map(item => (
                    <Badge key={item.id} variant="secondary">
                        {item.name}
                        <button onClick={() => onSelect(item, false)} className="ml-1 rounded-full outline-none ring-offset-background focus:ring-2 focus:ring-ring focus:ring-offset-2">
                           <X className="h-3 w-3 text-muted-foreground hover:text-foreground" />
                        </button>
                    </Badge>
                ))}
            </div>
        </div>
    );
};

export function PicklistCheckoutForm() {
    const { toast } = useToast();
    const [loading, setLoading] = useState(true);
    const [allAssets, setAllAssets] = useState<SelectableItem[]>([]);
    const [allAccessories, setAllAccessories] = useState<SelectableItem[]>([]);
    const [allLicenses, setAllLicenses] = useState<SelectableItem[]>([]);
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [isNewEmployeeDialogOpen, setNewEmployeeDialogOpen] = useState(false);

    const [selectedAssets, setSelectedAssets] = useState<SelectableItem[]>([]);
    const [selectedAccessories, setSelectedAccessories] = useState<SelectableItem[]>([]);
    const [selectedLicenses, setSelectedLicenses] = useState<SelectableItem[]>([]);
    
    const form = useForm<PicklistFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            checkout_date: new Date(),
        },
    });
    
    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [
                    {data: assetsData},
                    {data: accessoriesData},
                    {data: licensesData},
                    {data: employeesData},
                ] = await Promise.all([
                    supabase.from('asset_parts').select('*').is('owner', null),
                    supabase.from('accessories').select('*').is('owner', null),
                    supabase.from('licenses').select('*, license_assignments(*)'),
                    supabase.from('employees').select('*'),
                ]);

                setAllAssets((assetsData || []).map(p => ({...p, name: p.asset_name || p.item_name, part_type: 'asset_parts'} as SelectableItem)));
                setAllAccessories((accessoriesData || []).map(p => ({...p, name: p.item_name, part_type: 'accessories'} as SelectableItem)));
                
                const availableLicenses = (licensesData || []).filter(l => l.license_assignments.length < l.total_seats);
                setAllLicenses(availableLicenses.map(p => ({...p, part_type: 'licenses'} as SelectableItem)));

                setEmployees(employeesData || []);

            } catch (err) {
                 toast({ title: 'Error fetching data', description: (err as Error).message, variant: 'destructive' });
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [toast]);
    
    async function onSubmit(values: PicklistFormValues) {
        toast({ title: "Checkout Initiated", description: "Processing checkout..."});
        // TODO: Implement the complex checkout logic here.
        // This will involve iterating through each selected item list and performing the appropriate database updates.
        console.log({ ...values, selectedAssets, selectedAccessories, selectedLicenses });
        toast({ title: "Submitted!", description: "Check console for form data. Full checkout logic not yet implemented."});
    }

    const handleItemSelection = (
        item: SelectableItem, 
        isSelected: boolean, 
        setter: React.Dispatch<React.SetStateAction<SelectableItem[]>>
    ) => {
        setter(prev => {
            if (isSelected) {
                return [...prev, item];
            } else {
                return prev.filter(i => i.id !== item.id);
            }
        });
    };

    const handleEmployeeCreated = (newEmployee: Employee) => {
      setEmployees(currentEmployees => [...currentEmployees, newEmployee]);
      form.setValue('checkout_to', newEmployee.name);
      setNewEmployeeDialogOpen(false);
    }
    
    return (
      <>
        <Card>
          <CardContent className="pt-6">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="space-y-4 rounded-md border p-4">
                  
                  <FormItem>
                    <FormLabel>Select Assets</FormLabel>
                    <MultiSelectCombobox
                      items={allAssets}
                      selectedItems={selectedAssets}
                      onSelect={(item, isSelected) => handleItemSelection(item, isSelected, setSelectedAssets)}
                      placeholder="Search for Assets"
                      disabled={loading}
                    />
                  </FormItem>

                  <FormItem>
                    <FormLabel>Select Accessories</FormLabel>
                     <MultiSelectCombobox
                      items={allAccessories}
                      selectedItems={selectedAccessories}
                      onSelect={(item, isSelected) => handleItemSelection(item, isSelected, setSelectedAccessories)}
                      placeholder="Search for Accessories"
                      disabled={loading}
                    />
                  </FormItem>

                  <FormItem>
                    <FormLabel>Select Consumables</FormLabel>
                    <Input placeholder="Search for Consumables" disabled />
                  </FormItem>
                  
                  <FormItem>
                    <FormLabel>Select Licenses</FormLabel>
                    <MultiSelectCombobox
                      items={allLicenses}
                      selectedItems={selectedLicenses}
                      onSelect={(item, isSelected) => handleItemSelection(item, isSelected, setSelectedLicenses)}
                      placeholder="Search for Licenses"
                      disabled={loading}
                    />
                  </FormItem>
                  
                  {/* Product Key license - assuming it's the same as dynamic for now */}
                  <FormItem>
                    <FormLabel>Select Licenses (Product Key)</FormLabel>
                     <Input placeholder="Search for Licenses" disabled />
                  </FormItem>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                    <FormField
                      control={form.control}
                      name="checkout_to"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel>Checkout to *</FormLabel>
                          <div className="flex gap-2">
                             <Popover>
                              <PopoverTrigger asChild>
                                  <FormControl>
                                  <Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>
                                      {field.value ? employees.find(emp => emp.name === field.value)?.name : 'Search for Employee'}
                                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                  </Button>
                                  </FormControl>
                              </PopoverTrigger>
                              <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                  <Command>
                                  <CommandInput placeholder="Search employee..." />
                                  <CommandList>
                                      <CommandEmpty>No employee found.</CommandEmpty>
                                      <CommandGroup>
                                      {employees.map(employee => (
                                          <CommandItem value={employee.name} key={employee.id} onSelect={() => form.setValue('checkout_to', employee.name)}>
                                          <Check className={cn('mr-2 h-4 w-4', employee.name === field.value ? 'opacity-100' : 'opacity-0')} />
                                          {employee.name}
                                          </CommandItem>
                                      ))}
                                      </CommandGroup>
                                  </CommandList>
                                  </Command>
                              </PopoverContent>
                              </Popover>
                              <Button type="button" variant="outline" onClick={() => setNewEmployeeDialogOpen(true)}>+ New</Button>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                   <FormField
                      control={form.control}
                      name="checkout_date"
                      render={({ field }) => (
                      <FormItem className="flex flex-col">
                          <FormLabel>Checkout Date *</FormLabel>
                          <Popover>
                          <PopoverTrigger asChild>
                              <FormControl>
                              <Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>
                                  {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                                  <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                              </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                              <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                          </PopoverContent>
                          </Popover>
                          <FormMessage />
                      </FormItem>
                      )}
                  />
                   <FormField
                      control={form.control}
                      name="expected_return_date"
                      render={({ field }) => (
                      <FormItem className="flex flex-col">
                          <FormLabel>Expected Return Date</FormLabel>
                          <Popover>
                          <PopoverTrigger asChild>
                              <FormControl>
                              <Button variant={'outline'} className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>
                                  {field.value ? format(field.value, 'PPP') : <span>mm/dd/yyyy</span>}
                                  <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                              </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                              <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                          </PopoverContent>
                          </Popover>
                          <FormMessage />
                      </FormItem>
                      )}
                  />
                  <FormField
                      control={form.control}
                      name="asset_conditions"
                      render={({ field }) => (
                          <FormItem>
                          <FormLabel>Asset Conditions</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                              <SelectTrigger><SelectValue placeholder="Select Asset Conditions" /></SelectTrigger>
                              </FormControl>
                              <SelectContent>
                              <SelectItem value="new">New</SelectItem>
                              <SelectItem value="good">Good</SelectItem>
                              <SelectItem value="fair">Fair</SelectItem>
                              <SelectItem value="damaged">Damaged</SelectItem>
                              </SelectContent>
                          </Select>
                          <FormMessage />
                          </FormItem>
                      )}
                  />
                </div>

                 <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Notes" {...field} /></FormControl><FormMessage /></FormItem>)} />
          
                  <Alert variant="default" className="bg-amber-100 border-amber-200 text-amber-800">
                      <AlertCircle className="h-4 w-4 !text-amber-800" />
                      <AlertDescription>
                      The employee you're checking out to will receive a checkout confirmation email, unless this has been disabled in the categories of the selected items.
                      </AlertDescription>
                  </Alert>

                  <FormField control={form.control} name="confirmation_email_notes" render={({ field }) => (<FormItem><FormLabel>Confirmation Email Notes</FormLabel><FormControl><Textarea placeholder="Confirmation Email Notes" {...field} /></FormControl></FormItem>)} />
                  
                <div className="flex justify-end">
                  <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
                      {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                      Checkout
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
        <Dialog open={isNewEmployeeDialogOpen} onOpenChange={setNewEmployeeDialogOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
              <DialogHeader><DialogTitle>Create New Employee</DialogTitle></DialogHeader>
              <div className="flex-grow overflow-y-auto pr-6 -mr-6">
                  <EmployeeForm onFormSubmitted={handleEmployeeCreated} />
              </div>
          </DialogContent>
        </Dialog>
      </>
    );
}
