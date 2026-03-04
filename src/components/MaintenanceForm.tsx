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
import { CalendarIcon, ChevronsUpDown, Check, Save, Loader2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { useEffect, useState } from 'react';
import type { AssetMaintenance, SparePart, Supplier } from '@/types';
import { Textarea } from './ui/textarea';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import Link from 'next/link';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { SupplierForm } from './SupplierForm';


const formSchema = z.object({
  asset_id: z.string().min(1, 'Asset is required.'),
  maintenance_type: z.string().min(1, 'Maintenance type is required.'),
  title: z.string().min(1, 'Title is required.'),
  start_date: z.date({ required_error: 'Start date is required.' }),
  completion_date: z.date().optional(),
  cost: z.coerce.number().optional(),
  currency: z.string().optional(),
  supplier_id: z.string().optional(),
  notes: z.string().optional(),
  attachment: z.any().optional(),
});

type MaintenanceFormValues = z.infer<typeof formSchema>;

interface MaintenanceFormProps {
  maintenance: AssetMaintenance | null;
  onFormSubmitted: () => void;
}

export function MaintenanceForm({ maintenance, onFormSubmitted }: MaintenanceFormProps) {
  const { toast } = useToast();
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isNewSupplierDialogOpen, setNewSupplierDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const form = useForm<MaintenanceFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        asset_id: maintenance?.asset_id || '',
        maintenance_type: maintenance?.maintenance_type || undefined,
        title: maintenance?.title || '',
        start_date: maintenance?.start_date ? new Date(maintenance.start_date) : new Date(),
        completion_date: maintenance?.completion_date ? new Date(maintenance.completion_date) : undefined,
        cost: maintenance?.cost || undefined,
        currency: (maintenance as any)?.currency || 'USD',
        supplier_id: maintenance?.supplier_id || '',
        notes: maintenance?.notes || '',
    },
  });

  useEffect(() => {
    async function fetchData() {
        try {
            const [
                { data: assetsData, error: assetsError },
                { data: suppliersData, error: suppliersError },
            ] = await Promise.all([
                supabase.from('asset_parts').select('id, asset_name, item_code'),
                supabase.from('suppliers').select('id, supplier_company_name'),
            ]);
            if (assetsError) throw assetsError;
            if (suppliersError) throw suppliersError;
            setAssets(assetsData || []);
            setSuppliers(suppliersData || []);
        } catch (error) {
            toast({ title: 'Error fetching data', description: (error as Error).message, variant: 'destructive'});
        }
    }
    fetchData();
  }, [toast]);
  
  const handleSupplierCreated = (newSupplier?: Supplier) => {
    if(newSupplier) {
        setSuppliers(prev => [...prev, newSupplier]);
        form.setValue('supplier_id', newSupplier.id);
    }
    setNewSupplierDialogOpen(false);
  }

  async function onSubmit(values: MaintenanceFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');
      
      let attachmentUrl: string | undefined = maintenance?.attachment_url || undefined;
      
      if (values.attachment && values.attachment.length > 0) {
        const file = values.attachment[0];
        const sanitizedFileName = file.name.replace(/[^\w.-]/g, '_');
        const fileName = `${user.id}-${Date.now()}-${sanitizedFileName}`;
        const filePath = `maintenance-attachments/${fileName}`;

        setIsUploading(true);
        const { error: uploadError } = await supabase.storage
            .from('images')
            .upload(filePath, file);
        setIsUploading(false);

        if (uploadError) {
            throw new Error(`Failed to upload attachment: ${uploadError.message}`);
        }

        const { data: { publicUrl } } = supabase.storage
            .from('images')
            .getPublicUrl(filePath);
        
        attachmentUrl = publicUrl;
      }
      
      const { attachment, ...dataToSaveWithoutAttachment } = values;

      const dataToSave = {
          ...dataToSaveWithoutAttachment,
          start_date: values.start_date.toISOString(),
          completion_date: values.completion_date?.toISOString() || null,
          user_id: user.id,
          supplier_id: values.supplier_id || null,
          attachment_url: attachmentUrl,
      };

      if (maintenance) {
        const { error } = await supabase.from('asset_maintenances').update(dataToSave).eq('id', maintenance.id);
        if (error) throw error;
        toast({ title: 'Success!', description: 'Maintenance record has been updated.' });
      } else {
        const { error } = await supabase.from('asset_maintenances').insert(dataToSave);
        if (error) throw error;
        toast({ title: 'Success!', description: 'New maintenance record has been created.' });
      }
      onFormSubmitted();
    } catch (error) {
      toast({ title: 'Error saving record', description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <>
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
                control={form.control}
                name="asset_id"
                render={({ field }) => (
                <FormItem className="flex flex-col md:col-span-2">
                    <FormLabel>Asset *</FormLabel>
                     <div className="flex gap-2">
                        <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                <Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>
                                    {field.value ? assets.find(asset => asset.id === field.value)?.asset_name : 'Search for Asset'}
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                <Command>
                                    <CommandInput placeholder="Search asset..." />
                                    <CommandList>
                                    <CommandEmpty>No asset found.</CommandEmpty>
                                    <CommandGroup>
                                        {assets.map(asset => (<CommandItem value={`${asset.asset_name} ${asset.item_code}`} key={asset.id} onSelect={() => form.setValue('asset_id', asset.id)}><Check className={cn('mr-2 h-4 w-4', asset.id === field.value ? 'opacity-100' : 'opacity-0')}/>{asset.asset_name} ({asset.item_code})</CommandItem>))}
                                    </CommandGroup>
                                    </CommandList>
                                </Command>
                            </PopoverContent>
                        </Popover>
                        <Button type="button" variant="outline" asChild>
                           <Link href="/asset">+ New</Link>
                        </Button>
                    </div>
                    <FormMessage />
                </FormItem>
            )} />

             <FormField
                control={form.control}
                name="supplier_id"
                render={({ field }) => (
                <FormItem className="flex flex-col md:col-span-2">
                    <FormLabel>Supplier</FormLabel>
                    <div className="flex gap-2">
                        <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                <Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>
                                    {field.value ? suppliers.find(s => s.id === field.value)?.supplier_company_name : 'Search for Supplier'}
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                <Command>
                                <CommandInput placeholder="Search supplier..." />
                                <CommandList><CommandEmpty>No supplier found.</CommandEmpty><CommandGroup>
                                    {suppliers.map(s => (<CommandItem value={s.supplier_company_name!} key={s.id} onSelect={() => form.setValue('supplier_id', s.id)}><Check className={cn('mr-2 h-4 w-4', s.id === field.value ? 'opacity-100' : 'opacity-0')}/>{s.supplier_company_name}</CommandItem>))}
                                </CommandGroup></CommandList>
                                </Command>
                            </PopoverContent>
                        </Popover>
                         <Button type="button" variant="outline" onClick={() => setNewSupplierDialogOpen(true)}>+ New</Button>
                    </div>
                    <FormMessage />
                </FormItem>
            )} />

            <FormField control={form.control} name="maintenance_type" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Maintenance Type *</FormLabel><Select onValueChange={field.onChange} value={field.value}>
                <FormControl><SelectTrigger><SelectValue placeholder="Select Maintenance Type" /></SelectTrigger></FormControl>
                <SelectContent><SelectItem value="Maintenance">Maintenance</SelectItem><SelectItem value="Repair">Repair</SelectItem><SelectItem value="Software">Software</SelectItem><SelectItem value="Upgrade">Upgrade</SelectItem><SelectItem value="PAT Test">PAT Test</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="title" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Maintenance Name *</FormLabel><FormControl><Input placeholder="Maintenance Name" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="start_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>Start Date *</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full justify-start text-left font-normal', !field.value && 'text-muted-foreground')}><CalendarIcon className="mr-2 h-4 w-4" />{field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}</Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="completion_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel>End Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={'outline'} className={cn('w-full justify-start text-left font-normal', !field.value && 'text-muted-foreground')}><CalendarIcon className="mr-2 h-4 w-4" />{field.value ? format(field.value, 'PPP') : <span>mm/dd/yyyy</span>}</Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            
            <div className="space-y-2">
                <FormLabel>Cost</FormLabel>
                <div className="flex items-start">
                    <FormField
                    control={form.control}
                    name="currency"
                    render={({ field }) => (
                        <FormItem className="w-[100px]">
                        <Select onValueChange={field.onChange} value={field.value || 'USD'}>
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
                    name="cost"
                    render={({ field }) => (
                        <FormItem className="flex-1">
                        <FormControl>
                            <Input
                            type="number"
                            step="0.01"
                            placeholder="e.g. 150.00"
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
            
            <FormField
              control={form.control}
              name="attachment"
              render={({ field: { onChange, onBlur, name, ref } }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Attachments</FormLabel>
                  <FormControl>
                    <Input
                      type="file"
                      onChange={(e) => onChange(e.target.files)}
                      onBlur={onBlur}
                      name={name}
                      ref={ref}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Notes" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting || isUploading}>
             {isUploading || form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {isUploading ? 'Uploading...' : form.formState.isSubmitting ? 'Saving...' : 'Save'}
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
