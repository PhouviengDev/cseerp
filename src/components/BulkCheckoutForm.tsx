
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
import { CalendarIcon, User, MapPin, ChevronsUpDown, Check, X, Loader2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState } from 'react';
import type { SparePart, Location, Department, Employee, PartType } from '@/types';
import { TransactionType } from '@/types';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Alert, AlertDescription } from './ui/alert';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Badge } from './ui/badge';
import { EmployeeForm } from './EmployeeForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';

// Define a type for selectable assets
type SelectableAsset = SparePart & { part_type: 'asset_parts' };

const formSchema = z.object({
  checkout_to: z.enum(['employee', 'location']).default('employee'),
  employee: z.string().optional(),
  destination_location_id: z.string().optional(),
  checkout_date: z.date({ required_error: 'Checkout date is required.' }),
  expected_return_date: z.date().optional(),
  asset_conditions: z.string().optional(),
  notes: z.string().optional(),
  confirmation_email_notes: z.string().optional(),
  asset_location_id: z.string().optional(),
  asset_department_id: z.string().optional(),
}).superRefine((data, ctx) => {
    if (data.checkout_to === 'employee' && !data.employee) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['employee'], message: 'An employee must be selected.' });
    }
    if (data.checkout_to === 'location' && !data.destination_location_id) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['destination_location_id'], message: 'A destination location must be selected.' });
    }
});

type BulkCheckoutFormValues = z.infer<typeof formSchema>;

const MultiAssetSelectCombobox = ({
    items,
    selectedItems,
    onSelect,
    placeholder,
    disabled
}: {
    items: SelectableAsset[];
    selectedItems: SelectableAsset[];
    onSelect: (item: SelectableAsset, isSelected: boolean) => void;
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
                            <CommandEmpty>No assets found.</CommandEmpty>
                            <CommandGroup>
                                {items.map((item) => (
                                    <CommandItem
                                        key={item.id}
                                        value={`${item.asset_name} (${item.serial_number})`}
                                        onSelect={() => onSelect(item, !selectedItemIds.has(item.id))}
                                    >
                                        <Check className={cn("mr-2 h-4 w-4", selectedItemIds.has(item.id) ? "opacity-100" : "opacity-0")} />
                                        {item.asset_name} ({item.serial_number})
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
                        {item.asset_name}
                        <button onClick={() => onSelect(item, false)} className="ml-1 rounded-full outline-none ring-offset-background focus:ring-2 focus:ring-ring focus:ring-offset-2">
                           <X className="h-3 w-3 text-muted-foreground hover:text-foreground" />
                        </button>
                    </Badge>
                ))}
            </div>
        </div>
    );
};


export function BulkCheckoutForm() {
  const { toast } = useToast();
  const [allAssets, setAllAssets] = useState<SelectableAsset[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedAssets, setSelectedAssets] = useState<SelectableAsset[]>([]);
  const [isNewEmployeeDialogOpen, setNewEmployeeDialogOpen] = useState(false);
  
  const form = useForm<BulkCheckoutFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      checkout_to: 'employee',
      checkout_date: new Date(),
    },
  });

  const checkoutTo = form.watch('checkout_to');
  
  useEffect(() => {
    async function fetchData() {
      const [
        { data: assetsData },
        { data: employeesData },
        { data: locationsData },
        { data: departmentsData }
      ] = await Promise.all([
        supabase.from('asset_parts').select('*').is('owner', null),
        supabase.from('employees').select('*'),
        supabase.from('locations').select('*'),
        supabase.from('departments').select('*')
      ]);
      setAllAssets((assetsData || []).map(a => ({...a, part_type: 'asset_parts'} as SelectableAsset)));
      setEmployees(employeesData || []);
      setLocations(locationsData || []);
      setDepartments(departmentsData || []);
    }
    fetchData();
  }, []);
  
  const handleItemSelection = (
    item: SelectableAsset, 
    isSelected: boolean
  ) => {
    setSelectedAssets(prev => {
        if (isSelected) {
            return [...prev, item];
        } else {
            return prev.filter(i => i.id !== item.id);
        }
    });
  };

  const handleEmployeeCreated = (newEmployee: Employee) => {
    setEmployees(currentEmployees => [...currentEmployees, newEmployee]);
    form.setValue('employee', newEmployee.name);
    setNewEmployeeDialogOpen(false);
  }

  async function onSubmit(values: BulkCheckoutFormValues) {
    if (selectedAssets.length === 0) {
        toast({ title: 'No assets selected', description: 'Please select at least one asset to checkout.', variant: 'destructive'});
        return;
    }

    const ownerName = values.checkout_to === 'employee' ? values.employee : locations.find(l => l.id === values.destination_location_id)?.name;
    if (!ownerName) {
        toast({ title: "Checkout Error", description: "A valid employee or location must be selected.", variant: "destructive"});
        return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        toast({ title: 'Not authenticated', variant: 'destructive' });
        return;
    }

    try {
        const assetUpdates = selectedAssets.map(asset => ({
            id: asset.id,
            owner: ownerName,
            status: null,
            expected_return_date: values.expected_return_date?.toISOString() || null,
            location_id: values.asset_location_id || asset.location_id,
            department_id: values.asset_department_id || asset.department_id,
        }));

        const { error: updateError } = await supabase.from('asset_parts').upsert(assetUpdates);
        if (updateError) throw updateError;
        
        const transactions = selectedAssets.map(asset => ({
            transaction_type: TransactionType.Issue,
            part_type: 'asset_parts',
            item_code: asset.item_code,
            item_name: asset.asset_name,
            image_url: asset.image_url,
            issued_quantity: 1,
            issued_by: user.email,
            requested_by: ownerName,
            issue_date: values.checkout_date.toISOString(),
            remarks: values.notes,
            location_id: asset.location_id,
            user_id: user.id
        }));

        const { error: transactionError } = await supabase.from('transactions').insert(transactions);
        if (transactionError) throw transactionError;

        toast({ title: 'Bulk Checkout Successful', description: `${selectedAssets.length} assets have been deployed to ${ownerName}.` });
        setSelectedAssets([]);
        form.reset();
        
    } catch (error) {
        toast({ title: 'Bulk Checkout Failed', description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <>
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="space-y-4 rounded-md border p-6">
            <h2 className="text-lg font-semibold">Step 1: Select Assets to Checkout</h2>
            <FormItem>
              <FormLabel>Select Assets *</FormLabel>
              <MultiAssetSelectCombobox
                items={allAssets}
                selectedItems={selectedAssets}
                onSelect={handleItemSelection}
                placeholder="Search for Assets"
              />
            </FormItem>
        </div>

        <div className="space-y-6 rounded-md border p-6">
            <h2 className="text-lg font-semibold">Step 2: Specify Checkout Details</h2>
            <p className="text-sm text-muted-foreground">Configure the checkout details that will be applied to all selected assets.</p>
             <FormField
                control={form.control}
                name="checkout_to"
                render={({ field }) => (
                    <FormItem className="space-y-3">
                    <FormLabel>Checkout to *</FormLabel>
                    <FormControl>
                        <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex items-center space-x-4">
                        <FormItem className="flex items-center space-x-2 space-y-0"><FormControl><RadioGroupItem value="employee" /></FormControl><FormLabel className="font-normal flex items-center gap-2"><User className="h-4 w-4" /> Employee</FormLabel></FormItem>
                        <FormItem className="flex items-center space-x-2 space-y-0"><FormControl><RadioGroupItem value="location" /></FormControl><FormLabel className="font-normal flex items-center gap-2"><MapPin className="h-4 w-4" /> Location</FormLabel></FormItem>
                        </RadioGroup>
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
            />
            {checkoutTo === 'employee' && (
              <FormField
                control={form.control}
                name="employee"
                render={({ field }) => (
                    <FormItem className="flex flex-col">
                        <FormLabel>Employee *</FormLabel>
                        <div className="flex gap-2">
                             <Popover>
                                <PopoverTrigger asChild><FormControl><Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>{field.value ? employees.find(emp => emp.name === field.value)?.name : 'Search for Employee'}<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></FormControl></PopoverTrigger>
                                <PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search employee..." /><CommandList><CommandEmpty>No employee found.</CommandEmpty><CommandGroup>
                                    {employees.map((employee) => (<CommandItem value={employee.name} key={employee.id} onSelect={() => form.setValue('employee', employee.name)}><Check className={cn('mr-2 h-4 w-4', employee.name === field.value ? 'opacity-100' : 'opacity-0')}/>{employee.name}</CommandItem>))}
                                </CommandGroup></CommandList></Command></PopoverContent>
                            </Popover>
                            <Button type="button" variant="outline" onClick={() => setNewEmployeeDialogOpen(true)}>+ New</Button>
                        </div>
                        <FormMessage />
                    </FormItem>
                )}
                />
            )}
             {checkoutTo === 'location' && (
                <FormField control={form.control} name="destination_location_id" render={({ field }) => (<FormItem><FormLabel>Destination Location *</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select destination" /></SelectTrigger></FormControl><SelectContent>{locations.map((loc) => (<SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>))}</SelectContent></Select><FormMessage /></FormItem>)} />
            )}
            <FormField control={form.control} name="checkout_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Checkout Date *</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={"outline"} className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>{field.value ? format(field.value, "PPP") : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="expected_return_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Expected Return Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={"outline"} className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>{field.value ? format(field.value, "PPP") : <span>mm/dd/yyyy</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="asset_conditions" render={({ field }) => (<FormItem><FormLabel>Assets Condition</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select Assets Condition" /></SelectTrigger></FormControl><SelectContent><SelectItem value="new">New</SelectItem><SelectItem value="good">Good</SelectItem><SelectItem value="fair">Fair</SelectItem><SelectItem value="damaged">Damaged</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Notes" {...field} /></FormControl></FormItem>)} />
            <Alert variant="default" className="bg-amber-100 border-amber-200 text-amber-800"><AlertDescription>The employee/location you're checking out to will receive a checkout confirmation email, unless this has been disabled in the categories of the selected assets.</AlertDescription></Alert>
            <FormField control={form.control} name="confirmation_email_notes" render={({ field }) => (<FormItem><FormLabel>Confirmation Email Notes</FormLabel><FormControl><Textarea placeholder="Confirmation Email Notes" {...field} /></FormControl></FormItem>)} />
            <div className="flex gap-2 items-end">
                <FormField control={form.control} name="asset_location_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Assets Location</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Search for Location" /></SelectTrigger></FormControl><SelectContent>{locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
                <Button type="button" variant="outline">+ New</Button>
            </div>
            <div className="flex gap-2 items-end">
                <FormField control={form.control} name="asset_department_id" render={({ field }) => (<FormItem className="flex-grow"><FormLabel>Assets Department</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Search for Department" /></SelectTrigger></FormControl><SelectContent>{departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
                <Button type="button" variant="outline">+ New</Button>
            </div>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : '>'}
            Checkout
        </Button>
      </form>
    </Form>
    <Dialog open={isNewEmployeeDialogOpen} onOpenChange={setNewEmployeeDialogOpen}>
      <DialogContent className="max-w-3xl max-h-[90vh]">
        <DialogHeader><DialogTitle>Create New Employee</DialogTitle></DialogHeader>
        <div className="overflow-y-auto pr-6 -mr-6"><EmployeeForm onFormSubmitted={handleEmployeeCreated} /></div>
      </DialogContent>
    </Dialog>
    </>
  );
}
