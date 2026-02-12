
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
                            <CommandEmpty>No deployed assets found.</CommandEmpty>
                            <CommandGroup>
                                {items.map((item) => (
                                    <CommandItem
                                        key={item.id}
                                        value={`${item.asset_name} (${item.serial_number})`}
                                        onSelect={() => onSelect(item, !selectedItemIds.has(item.id))}
                                    >
                                        <Check className={cn("mr-2 h-4 w-4", selectedItemIds.has(item.id) ? "opacity-100" : "opacity-0")} />
                                        {item.asset_name} ({item.serial_number}) - Deployed to {item.owner}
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
  const [allDeployedAssets, setAllDeployedAssets] = useState<SelectableAsset[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedAssets, setSelectedAssets] = useState<SelectableAsset[]>([]);
  
  const form = useForm<BulkCheckoutFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      checkout_to: 'employee',
      checkout_date: new Date(),
    },
  });
  
  useEffect(() => {
    async function fetchData() {
      const [
        { data: assetsData },
        { data: locationsData },
        { data: departmentsData },
      ] = await Promise.all([
        supabase.from('asset_parts').select('*').not('owner', 'is', null),
        supabase.from('locations').select('*'),
        supabase.from('departments').select('*'),
      ]);
      setAllDeployedAssets((assetsData || []).map(a => ({...a, part_type: 'asset_parts'} as SelectableAsset)));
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

  async function onSubmit(values: BulkCheckoutFormValues) {
    if (selectedAssets.length === 0) {
        toast({ title: 'No assets selected', description: 'Please select at least one asset to checkin.', variant: 'destructive'});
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
            owner: null,
            status: values.status,
            expected_return_date: null,
            location_id: values.asset_location_id || asset.location_id,
            department_id: values.asset_department_id || asset.department_id,
            notes: values.notes || asset.notes,
        }));

        const { error: updateError } = await supabase.from('asset_parts').upsert(assetUpdates);
        if (updateError) throw updateError;
        
        const transactions = selectedAssets.map(asset => ({
            transaction_type: TransactionType.Receive,
            part_type: 'asset_parts' as PartType,
            item_code: asset.item_code,
            item_name: asset.asset_name,
            image_url: asset.image_url,
            received_quantity: 1,
            received_by: user.email,
            requested_by: asset.owner,
            receiving_datetime: values.checkin_date.toISOString(),
            remarks: values.notes,
            location_id: values.asset_location_id || asset.location_id,
            user_id: user.id
        }));

        const { error: transactionError } = await supabase.from('transactions').insert(transactions);
        if (transactionError) throw transactionError;

        toast({ title: 'Bulk Checkin Successful', description: `${selectedAssets.length} assets have been checked in.` });
        setSelectedAssets([]);
        form.reset();
        // Refetch deployed assets
        const { data: assetsData } = await supabase.from('asset_parts').select('*').not('owner', 'is', null);
        setAllDeployedAssets((assetsData || []).map(a => ({...a, part_type: 'asset_parts'} as SelectableAsset)));
        
    } catch (error) {
        toast({ title: 'Bulk Checkin Failed', description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="space-y-4 rounded-md border p-6">
            <h2 className="text-lg font-semibold">Step 1: Select Assets to Checkin</h2>
            <FormItem>
              <FormLabel>Select Assets *</FormLabel>
              <MultiAssetSelectCombobox
                items={allDeployedAssets}
                selectedItems={selectedAssets}
                onSelect={handleItemSelection}
                placeholder="Search for Assets"
              />
            </FormItem>
        </div>

        <div className="space-y-6 rounded-md border p-6">
            <h2 className="text-lg font-semibold">Step 2: Specify Checkin Details</h2>
            <p className="text-sm text-muted-foreground">Configure the checkin details that will be applied to all selected assets.</p>
            <FormField control={form.control} name="checkin_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Checkin Date *</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={"outline"} className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>{field.value ? format(field.value, "PPP") : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="status" render={({ field }) => (<FormItem><FormLabel>Status *</FormLabel><div className="flex items-center gap-2"><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Search for Status" /></SelectTrigger></FormControl><SelectContent>{statuses.filter(s => s.status_type === 'deployable' || s.status_type === 'undeployable').map(s => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}</SelectContent></Select><Button type="button" variant="outline">+ New</Button></div><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="asset_conditions" render={({ field }) => (<FormItem><FormLabel>Asset Conditions</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select Asset Conditions" /></SelectTrigger></FormControl><SelectContent><SelectItem value="new">New</SelectItem><SelectItem value="good">Good</SelectItem><SelectItem value="fair">Fair</SelectItem><SelectItem value="damaged">Damaged</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Notes" {...field} /></FormControl></FormItem>)} />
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
            {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : '<'}
            Checkin
        </Button>
      </form>
    </Form>
  );
}
