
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
import { 
  Calendar as CalendarIcon, 
  ChevronsUpDown, 
  Check, 
  Package, 
  Clock, 
  Banknote, 
  MapPin, 
  User, 
  CheckCircle2, 
  Save, 
  Loader2, 
  Search,
  MessageSquare,
  Layers,
  Hash,
  Building,
  RefreshCw
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import { ApprovalStatus } from '@/types';
import React, { useEffect, useState, useMemo } from 'react';
import type { SparePart, PartType, Location, Department } from '@/types';
import { TransactionType } from '@/types';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

const formatWithCommas = (value: string | number | undefined | null) => {
  if (value === undefined || value === null || value === '') return '';
  const stringValue = value.toString().replace(/,/g, '');
  const parts = stringValue.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
};

const formSchema = z.object({
  part_type: z.enum(['spare_parts', 'inventory_parts', 'asset_parts']),
  item_code: z.string().min(1, "Please select an item."),
  item_name: z.string().min(2, 'Name must be at least 2 characters.'),
  unit_of_measure: z.string().optional(),
  unit_price: z.coerce.number().optional(),
  currency: z.string().optional(),
  location_id: z.string().optional(),
  remarks: z.string().optional(),
  
  // Receive specific
  pr_code: z.string().optional(),
  received_quantity: z.coerce.number().optional(),
  total_price: z.coerce.number().optional(),
  total_price_lak: z.coerce.number().optional(),
  received_by: z.string().optional(),
  receiving_type: z.string().optional(),
  receiving_datetime: z.date().optional(),
  exchange_id: z.string().optional(),
  
  // Issue specific
  issued_quantity: z.coerce.number().optional(),
  total_price_usd: z.coerce.number().optional(),
  requested_by: z.string().optional(),
  department_id: z.string().optional(),
  issued_by: z.string().optional(),
  issue_date: z.date().optional(),
  issue_time: z.string().optional(),
  
  // Universal
  remaining_quantity: z.coerce.number().optional(),
});

type CreateTransactionFormValues = z.infer<typeof formSchema>;

interface CreateTransactionFormProps {
  transactionType: 'Receive' | 'Issue';
  onTransactionCreated: () => void;
  initialPart?: SparePart;
}

export function CreateTransactionForm({ transactionType, onTransactionCreated, initialPart }: CreateTransactionFormProps) {
  const { toast } = useToast();
  const [allParts, setAllParts] = useState<SparePart[]>([]);
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isItemSelectorOpen, setItemSelectorOpen] = useState(false);
  const [isDeptSelectorOpen, setIsDeptSelectorOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const isReceive = transactionType === 'Receive';
  const isIssue = transactionType === 'Issue';

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-2xl overflow-hidden";

  const defaultValues: Partial<CreateTransactionFormValues> = {
    part_type: (initialPart as any)?.part_type || 'spare_parts',
    item_code: initialPart?.item_code || '',
    item_name: initialPart?.item_name || '',
    unit_of_measure: initialPart?.uom?.name || '',
    currency: initialPart?.original_currency || 'USD',
    unit_price: initialPart?.unit_price_usd || 0,
    received_quantity: 0,
    issued_quantity: 0,
    total_price: 0,
    remarks: '',
    received_by: '',
    requested_by: '',
    department_id: '',
    issued_by: '',
    location_id: initialPart?.location_id || '',
    remaining_quantity: initialPart?.remaining_quantity || 0,
    receiving_datetime: new Date(),
    issue_date: new Date(),
  };

  const schemaWithRefinement = useMemo(() => {
    return formSchema.superRefine((data, ctx) => {
      if (isReceive) {
        if ((data.received_quantity ?? 0) < 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Quantity must be at least 1",
            path: ["received_quantity"],
          });
        }
      } else {
        if ((data.issued_quantity ?? 0) < 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Quantity must be at least 1",
            path: ["issued_quantity"],
          });
        }
        if (data.issued_quantity !== undefined && data.remaining_quantity !== undefined && data.issued_quantity > 0) {
          if (data.issued_quantity > data.remaining_quantity) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Deployment volume exceeds remaining catalog stock (${data.remaining_quantity} available).`,
              path: ["issued_quantity"],
            });
          }
        }
      }
    });
  }, [isReceive]);

  const form = useForm<CreateTransactionFormValues>({
    resolver: zodResolver(schemaWithRefinement),
    defaultValues,
  });

  const partType = form.watch('part_type');
  const received_quantity = form.watch('received_quantity');
  const issued_quantity = form.watch('issued_quantity');
  const unit_price = form.watch('unit_price');

  useEffect(() => {
    async function fillCurrentUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.email) {
        if (isReceive) form.setValue('received_by', session.user.email);
        if (isIssue) form.setValue('issued_by', session.user.email);
      }
    }
    fillCurrentUser();
  }, [form, isReceive, isIssue]);

  useEffect(() => {
    const qty = Number(isReceive ? received_quantity : issued_quantity) || 0;
    const price = Number(unit_price) || 0;
    const total = qty * price;

    if (isReceive) {
        form.setValue('total_price', total);
    } else if (isIssue) {
        form.setValue('total_price_usd', total);
    }
  }, [received_quantity, issued_quantity, unit_price, form, isReceive, isIssue]);

  useEffect(() => {
    async function fetchAllData() {
      const [
          { data: sparePartsData },
          { data: inventoryPartsData },
          { data: assetPartsData },
          { data: locationsData },
          { data: deptsData },
      ] = await Promise.all([
          supabase.from('spare_parts').select('*, locations(name)').order('item_code', { ascending: true }),
          supabase.from('inventory_parts').select('*, locations(name)').order('item_code', { ascending: true }),
          supabase.from('asset_parts').select('*, locations(name)').order('item_code', { ascending: true }),
          supabase.from('locations').select('*').order('name', { ascending: true }),
          supabase.from('departments').select('*').order('name', { ascending: true })
      ]);

      const combinedParts = [
          ...(sparePartsData || []).map(p => ({ ...p, part_type: 'spare_parts' })),
          ...(inventoryPartsData || []).map(p => ({ ...p, part_type: 'inventory_parts' })),
          ...(assetPartsData || []).map(p => ({ ...p, part_type: 'asset_parts' }))
      ];
      setAllParts(combinedParts as any);
      setAllLocations(locationsData || []);
      setDepartments(deptsData || []);
    }
    fetchAllData();
  }, []);

  const onSubmit = async (data: CreateTransactionFormValues) => {
    setIsSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated.');

      const normalizedLocationId = data.location_id === '' ? null : data.location_id;
      const deptName = departments.find(d => d.id === data.department_id)?.name;

      let transactionData: any = {
          user_id: user.id,
          transaction_type: transactionType,
          part_type: data.part_type,
          item_code: data.item_code,
          item_name: data.item_name,
          unit_of_measure: data.unit_of_measure || null,
          unit_price: data.unit_price || 0,
          currency: data.currency || 'USD',
          location_id: normalizedLocationId,
          remarks: data.remarks || null,
          approval_status: ApprovalStatus.Pending,
          department_name: deptName || null,
      };
        
      if (isReceive) {
          transactionData = {
              ...transactionData,
              pr_code: data.pr_code || null,
              received_quantity: data.received_quantity || 0,
              total_price: data.total_price || 0,
              received_by: data.received_by || user.email,
          };
          if (data.receiving_datetime) {
              transactionData.receiving_datetime = data.receiving_datetime.toISOString();
          }
      } else if (isIssue) {
          transactionData = {
              ...transactionData,
              issued_quantity: data.issued_quantity || 0,
              total_price_usd: data.total_price_usd || 0,
              requested_by: data.requested_by || null,
              issued_by: data.issued_by || user.email,
          };
          if (data.issue_date) {
              transactionData.issue_date = data.issue_date.toISOString();
          }
      }
        
      const { error } = await supabase.from('transactions').insert([transactionData]);
      if (error) throw error;

      toast({ title: 'Success!', description: 'Transaction recorded successfully.' });
      onTransactionCreated();
      form.reset(defaultValues);
    } catch (error) {
      toast({ title: 'Submission Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const partTypeParts = useMemo(() => {
    return allParts.filter(part => (part as any).part_type === partType);
  }, [allParts, partType]);
  
  const handlePartSelect = (itemCode: string) => {
    const selectedPart = partTypeParts.find(part => part.item_code === itemCode);
    if (selectedPart) {
         form.setValue('item_code', selectedPart.item_code!, { shouldValidate: true });
         form.setValue('item_name', selectedPart.item_name!, { shouldValidate: true });
         form.setValue('unit_of_measure', (selectedPart as any).unit_of_measure || selectedPart.uom?.name || '');
         form.setValue('unit_price', selectedPart.unit_price_usd || 0);
         form.setValue('currency', selectedPart.original_currency || 'USD');
         form.setValue('remaining_quantity', selectedPart.remaining_quantity || 0);
         form.setValue('location_id', selectedPart.location_id || '');
    }
    setItemSelectorOpen(false);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pb-8">
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Package className="h-3.5 w-3.5 text-primary"/>
              Item Selection
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="part_type" render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Layers className="h-3.5 w-3.5" />Classification</FormLabel>
                <Select onValueChange={field.onChange} value={field.value} disabled={!!initialPart}>
                  <FormControl>
                    <SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent className="rounded-xl border-none shadow-2xl">
                    <SelectItem value="spare_parts" className="text-xs py-2.5">Spare Parts</SelectItem>
                    <SelectItem value="inventory_parts" className="text-xs py-2.5">Inventories</SelectItem>
                    <SelectItem value="asset_parts" className="text-xs py-2.5">Hardware Assets</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )} />

            <FormField control={form.control} name="item_code" render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Search className="h-3.5 w-3.5" />Reference Code</FormLabel>
                {initialPart ? (
                  <Input readOnly value={`${field.value} — ${form.getValues('item_name')}`} className="h-10 bg-slate-100 border-slate-200 rounded-xl font-bold px-4 text-xs cursor-not-allowed" />
                ) : (
                  <Popover open={isItemSelectorOpen} onOpenChange={setItemSelectorOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button variant="outline" role="combobox" className={cn("w-full justify-between h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs", !field.value && "text-muted-foreground")}>
                          <span className="truncate">{field.value ? `${field.value} — ${form.getValues('item_name')}` : "Select item from catalog..."}</span>
                          <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                      <Command>
                        <CommandInput placeholder="Type code or name..." className="h-10" />
                        <CommandList>
                          <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No matching items found.</CommandEmpty>
                          <CommandGroup>
                            {partTypeParts.map((p) => (
                              <CommandItem key={p.id} value={p.item_code!} onSelect={() => handlePartSelect(p.item_code!)} className="py-2.5 px-4 text-xs font-medium">
                                <div className="flex items-center gap-3">
                                  <div className="size-8 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
                                    {p.image_url ? <img src={p.image_url} alt="" className="h-full w-full object-cover" /> : <Package className="h-4 w-4 text-slate-300" />}
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="font-bold text-slate-900">{p.item_name}</span>
                                    <span className="text-[10px] text-slate-400 font-mono">TAG: {p.item_code}</span>
                                  </div>
                                </div>
                                <Check className={cn("ml-auto h-3.5 w-3.5 text-primary", p.item_code === field.value ? "opacity-100" : "opacity-0")} />
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                )}
                <FormMessage />
              </FormItem>
            )} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 pb-4 border-b border-slate-100">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Banknote className="h-3.5 w-3.5 text-primary"/>
              Logistics & Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="flex flex-col gap-2">
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Physical Site</FormLabel>
                <FormField control={form.control} name="location_id" render={({ field }) => (
                  <FormItem>
                    <Select onValueChange={field.onChange} value={field.value || ''} disabled={!!initialPart}>
                      <FormControl><SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"><SelectValue placeholder="Select site" /></SelectTrigger></FormControl>
                      <SelectContent className="rounded-xl border-none shadow-2xl">{allLocations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs py-2.5">{l.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>

              {isReceive ? (
                <>
                  <FormField control={form.control} name="received_quantity" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Hash className="h-3.5 w-3.5" />Received Volume</FormLabel>
                      <FormControl><Input type="number" {...field} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="total_price" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Banknote className="h-3.5 w-3.5" />Total Value (USD)</FormLabel>
                      <FormControl><Input readOnly value={formatWithCommas(field.value)} className="h-10 bg-primary/5 border-primary/10 rounded-xl font-bold px-4 text-xs text-primary shadow-inner"/></FormControl>
                    </FormItem>
                  )} />
                  <div className="grid grid-cols-2 gap-2 md:col-span-2 lg:col-span-3">
                    <FormField control={form.control} name="received_by" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><User className="h-3.5 w-3.5" />Received by</FormLabel>
                        <FormControl><Input {...field} value={field.value ?? ''} placeholder="Handler Name" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      </FormItem>
                    )} />
                    <div className="grid grid-cols-2 gap-2">
                        <FormField control={form.control} name="receiving_datetime" render={({ field }) => (
                        <FormItem className="flex flex-col">
                            <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />Received Date</FormLabel>
                            <Popover>
                            <PopoverTrigger asChild>
                                <FormControl>
                                <Button type="button" variant={'outline'} className={cn('w-full h-10 pl-4 h-10 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl text-xs shadow-sm', !field.value && 'text-muted-foreground')}>
                                    {field.value ? format(field.value, 'MMM do, yyyy') : <span>Pick a date</span>}
                                    <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" />
                                </Button>
                                </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false}>
                                <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                            </PopoverContent>
                            </Popover>
                        </FormItem>
                        )} />
                        <FormField control={form.control} name="remarks" render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5" />Received Note</FormLabel>
                            <FormControl><Input placeholder="Classification / Type" {...field} value={field.value ?? ''} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                        </FormItem>
                        )} />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <FormField control={form.control} name="issued_quantity" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Hash className="h-3.5 w-3.5" />Deployment Volume</FormLabel>
                      <FormControl><Input type="number" {...field} className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="requested_by" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><User className="h-3.5 w-3.5" />Requested By</FormLabel>
                      <FormControl><Input {...field} value={field.value ?? ''} placeholder="Recipient Name" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="department_id" render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Building className="h-3.5 w-3.5" />Recipient Department</FormLabel>
                      <Popover open={isDeptSelectorOpen} onOpenChange={setIsDeptSelectorOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant="outline" role="combobox" className={cn("w-full justify-between h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs", !field.value && "text-muted-foreground")}>
                              <span className="truncate">{field.value ? departments.find(d => d.id === field.value)?.name : "Assign department..."}</span>
                              <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                          <Command>
                            <CommandInput placeholder="Search department..." className="h-10" />
                            <CommandList>
                              <CommandEmpty>No results found.</CommandEmpty>
                              <CommandGroup>
                                {departments.map(d => (
                                  <CommandItem key={d.id} value={d.name} onSelect={() => { field.onChange(d.id); setIsDeptSelectorOpen(false); }}>
                                    <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", d.id === field.value ? "opacity-100" : "opacity-0")} />
                                    {d.name}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="issued_by" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><User className="h-3.5 w-3.5" />Authorized by</FormLabel>
                      <FormControl><Input {...field} value={field.value ?? ''} placeholder="Issuer Name" className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"/></FormControl>
                    </FormItem>
                  )} />
                </>
              )}
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 px-5 py-3 border-b border-slate-100/50">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <MessageSquare className="h-3.5 w-3.5 text-primary"/>
              Audit Remarks
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
              <FormField control={form.control} name="remarks" render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Textarea 
                      placeholder="Add any contextual information regarding this handover..." 
                      className="min-h-[100px] resize-none bg-slate-50/50 border-slate-200 rounded-2xl font-medium focus:bg-white transition-all py-3 text-xs shadow-inner" 
                      {...field} 
                      value={field.value ?? ''}
                    />
                  </FormControl>
                </FormItem>
              )} />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3 pt-4">
            <Button type="submit" size="lg" disabled={isSubmitting} className="min-w-[180px] h-12 rounded-xl shadow-lg font-bold text-sm bg-slate-900 hover:bg-slate-800 transition-all active:scale-95">
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4" />}
              {isSubmitting ? 'Archiving...' : `Confirm ${transactionType}`}
            </Button>
        </div>
      </form>
    </Form>
  );
}
