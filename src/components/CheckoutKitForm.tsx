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
  User, 
  MapPin, 
  ChevronsUpDown, 
  Check, 
  Loader2,
  Briefcase,
  Clock,
  MessageSquare,
  Mail,
  PlusCircle,
  Save,
  Package
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState, useMemo } from 'react';
import type { Kit, Location, Department, Employee, PartType, KitItem } from '@/types';
import { TransactionType } from '@/types';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Alert, AlertDescription } from './ui/alert';
import { EmployeeForm } from './EmployeeForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Skeleton } from './ui/skeleton';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

const formSchema = z.object({
  checkout_to: z.enum(['employee', 'location']).default('employee'),
  employee: z.string().optional(),
  destination_location_id: z.string().optional(),
  checkout_date: z.date({ required_error: 'Checkout date is required.' }),
  expected_return_date: z.date().optional(),
  notes: z.string().optional(),
  confirmation_email_notes: z.string().optional(),
}).superRefine((data, ctx) => {
    if (data.checkout_to === 'employee' && !data.employee) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['employee'], message: 'An employee must be selected.' });
    }
    if (data.checkout_to === 'location' && !data.destination_location_id) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['destination_location_id'], message: 'A destination location must be selected.' });
    }
});

type CheckoutKitFormValues = z.infer<typeof formSchema>;

interface CheckoutKitFormProps {
  kit: Kit;
  onCheckoutComplete: () => void;
}

type KitItemWithAvailability = KitItem & {
    available: number;
    name: string;
}

export function CheckoutKitForm({ kit, onCheckoutComplete }: CheckoutKitFormProps) {
  const { toast } = useToast();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [isNewEmployeeDialogOpen, setNewEmployeeDialogOpen] = useState(false);
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [kitItems, setKitItems] = useState<KitItemWithAvailability[]>([]);

  const form = useForm<CheckoutKitFormValues>({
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
            { data: employeesData, error: empError },
            { data: locationsData, error: locError }
        ] = await Promise.all([
            supabase.from('employees').select('*'),
            supabase.from('locations').select('*')
        ]);
        if (empError) toast({ title: 'Error fetching employees', description: empError.message, variant: 'destructive'});
        else setEmployees(employeesData || []);
        
        if (locError) toast({ title: 'Error fetching locations', description: locError.message, variant: 'destructive'});
        else setLocations(locationsData || []);
    }
    fetchData();
  }, [toast]);
  
  useEffect(() => {
    const checkAvailability = async () => {
        if (!kit.kit_items || kit.kit_items.length === 0) {
            setIsCheckingAvailability(false);
            return;
        }

        setIsCheckingAvailability(true);
        try {
            const availabilityPromises = kit.kit_items.map(async (item) => {
                const { count, error } = await supabase
                    .from(item.part_type)
                    .select('id', { count: 'exact', head: true })
                    .eq('item_code', item.item_code)
                    .is('owner', null);
                if (error) throw error;
                
                const { data: partData, error: partError } = await supabase
                    .from(item.part_type)
                    .select('item_name')
                    .eq('item_code', item.item_code)
                    .limit(1)
                    .single();
                if(partError) throw partError;

                return { ...item, available: count || 0, name: partData.item_name || item.item_code };
            });

            const itemsWithAvailability = await Promise.all(availabilityPromises);
            setKitItems(itemsWithAvailability);
        } catch(error) {
            toast({ title: 'Error checking item availability', description: (error as Error).message, variant: 'destructive'});
        } finally {
            setIsCheckingAvailability(false);
        }
    };
    checkAvailability();
  }, [kit, toast]);

  const allItemsAvailable = useMemo(() => {
    if (isCheckingAvailability || kitItems.length === 0) return false;
    return kitItems.every(item => item.available >= item.quantity);
  }, [kitItems, isCheckingAvailability]);

  async function onSubmit(values: CheckoutKitFormValues) {
    if (!allItemsAvailable) {
        toast({ title: 'Not all items are available', description: 'Some items in the kit are out of stock.', variant: 'destructive'});
        return;
    }

    const checkoutTarget = values.checkout_to === 'employee'
        ? values.employee
        : locations.find(l => l.id === values.destination_location_id)?.name;
    
    if (!checkoutTarget) {
        toast({ title: 'Invalid checkout target', variant: 'destructive'});
        return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email) {
        toast({ title: 'Not authenticated', variant: 'destructive' });
        return;
    }

    setIsSubmitting(true);

    try {
        const allUpdates = kitItems.map(async (item) => {
            const { data: availableItems, error: findError } = await supabase
                .from(item.part_type)
                .select('id, item_name, image_url, item_code, unit_price_usd')
                .eq('item_code', item.item_code)
                .is('owner', null)
                .limit(item.quantity);
            
            if (findError) throw new Error(`Could not find available ${item.name}: ${findError.message}`);
            
            const itemIdsToCheckOut = availableItems.map(i => i.id);

            await supabase
                .from(item.part_type)
                .update({ 
                    owner: checkoutTarget,
                    expected_return_date: values.expected_return_date?.toISOString() || null
                })
                .in('id', itemIdsToCheckOut);

            const transactions = availableItems.map(avItem => ({
                transaction_type: TransactionType.Issue,
                part_type: item.part_type,
                item_code: avItem.item_code,
                item_name: avItem.item_name,
                image_url: avItem.image_url,
                issued_quantity: 1,
                issued_by: user.email,
                requested_by: checkoutTarget,
                issue_date: new Date().toISOString(),
                remarks: `Checked out as part of kit "${kit.name}". ${values.notes || ''}`.trim(),
                user_id: user.id,
                unit_price: avItem.unit_price_usd,
                total_price_usd: avItem.unit_price_usd,
            }));
            
            await supabase.from('transactions').insert(transactions);
        });

        await Promise.all(allUpdates);
        onCheckoutComplete();

    } catch (error) {
        toast({ title: 'Checkout Failed', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setIsSubmitting(false);
    }
  }

  const handleEmployeeCreated = (newEmployee: Employee) => {
    setEmployees(currentEmployees => [...currentEmployees, newEmployee]);
    form.setValue('employee', newEmployee.name);
    setNewEmployeeDialogOpen(false);
  }

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md";

  return (
    <>
    <Card className="border shadow-sm mb-6">
        <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="h-5 w-5 text-primary" />
              Kit Contents
            </CardTitle>
            <CardDescription>Assets from Location: All Locations</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
            <Table>
                <TableHeader>
                    <TableRow className="hover:bg-transparent">
                        <TableHead className="px-6 h-10 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">ITEM</TableHead>
                        <TableHead className="text-right h-10 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">QUANTITY</TableHead>
                        <TableHead className="text-right pr-6 h-10 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">AVAILABLE</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {isCheckingAvailability ? (
                        [...Array(kit.kit_items.length || 1)].map((_, i) => (
                            <TableRow key={i}>
                                <TableCell className="px-6"><Skeleton className="h-5 w-3/4" /></TableCell>
                                <TableCell className="text-right"><Skeleton className="h-5 w-1/4 ml-auto" /></TableCell>
                                <TableCell className="text-right pr-6"><Skeleton className="h-5 w-1/4 ml-auto" /></TableCell>
                            </TableRow>
                        ))
                    ) : kitItems.length > 0 ? (
                        kitItems.map(item => (
                            <TableRow key={item.id}>
                                <TableCell className="px-6 font-medium text-primary">{item.name}</TableCell>
                                <TableCell className="text-right">{item.quantity}</TableCell>
                                <TableCell className={cn("text-right pr-6 font-bold", item.available >= item.quantity ? 'text-green-600' : 'text-red-600')}>
                                    {item.available}
                                </TableCell>
                            </TableRow>
                        ))
                    ) : (
                        <TableRow><TableCell colSpan={3} className="text-center h-24">This kit has no items.</TableCell></TableRow>
                    )}
                </TableBody>
            </Table>
             <div className="p-4 bg-muted/10 border-t">
                <p className="text-[10px] text-muted-foreground italic">You will see specific Asset IDs and License Keys in the history after completion.</p>
             </div>
        </CardContent>
    </Card>

    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Checkout Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <FormField
              control={form.control}
              name="checkout_to"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <FormLabel className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5" />
                    Checkout Target *
                  </FormLabel>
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
                        <FormLabel className="flex items-center gap-2">
                          <User className="h-3.5 w-3.5" />
                          Employee *
                        </FormLabel>
                        <div className="flex gap-2">
                            <Popover>
                                <PopoverTrigger asChild><FormControl><Button variant="outline" role="combobox" className={cn('w-full justify-between font-normal', !field.value && 'text-muted-foreground')}>{field.value ? employees.find(emp => emp.name === field.value)?.name : "Search for Employee"}<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></FormControl></PopoverTrigger>
                                <PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search employee..." /><CommandList><CommandEmpty>No employee found.</CommandEmpty><CommandGroup>
                                    {employees.map((employee) => (<CommandItem value={employee.name} key={employee.id} onSelect={() => form.setValue("employee", employee.name)}><Check className={cn('mr-2 h-4 w-4', employee.name === field.value ? 'opacity-100' : 'opacity-0')}/>{employee.name}</CommandItem>))}
                                </CommandGroup></CommandList></Command></PopoverContent>
                            </Popover>
                            <Button type="button" variant="outline" size="icon" onClick={() => setNewEmployeeDialogOpen(true)} title="Add New Employee">
                              <PlusCircle className="h-4 w-4" />
                            </Button>
                        </div>
                        <FormMessage />
                    </FormItem>
                )}
                />
            )}
            {checkoutTo === 'location' && (
                <FormField control={form.control} name="destination_location_id" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Destination Location *</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="font-normal"><SelectValue placeholder="Select destination" /></SelectTrigger></FormControl><SelectContent>{locations.map((loc) => (<SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>))}</SelectContent></Select><FormMessage /></FormItem>)} />
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="checkout_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel className="flex items-center gap-2"><CalendarIcon className="h-3.5 w-3.5" />Checkout Date *</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={"outline"} className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>{field.value ? format(field.value, "PPP") : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start" portal={false}><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="expected_return_date" render={({ field }) => (<FormItem className="flex flex-col"><FormLabel className="flex items-center gap-2"><Clock className="h-3.5 w-3.5" />Expected Return Date</FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={"outline"} className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>{field.value ? format(field.value, "PPP") : <span>mm/dd/yyyy</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start" portal={false}><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
            </div>

            <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5" />Notes</FormLabel><FormControl><Textarea placeholder="Any internal notes for this checkout..." className="min-h-[80px]" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            
            <Alert variant="default" className="bg-amber-50 border-amber-200 text-amber-800">
                <Mail className="h-4 w-4 text-amber-600" />
                <AlertDescription className="text-xs">Confirmation emails will be sent automatically based on category settings.</AlertDescription>
            </Alert>

            <FormField control={form.control} name="confirmation_email_notes" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" />Confirmation Email Notes</FormLabel><FormControl><Textarea placeholder="Additional context for the automated email..." className="min-h-[80px]" {...field} value={field.value ?? ''}/></FormControl><FormMessage /></FormItem>)} />
          </CardContent>
        </Card>
        
        <div className="flex justify-end pt-4 pb-8">
            <Button type="submit" size="lg" disabled={isSubmitting || !allItemsAvailable} className="min-w-[160px] shadow-lg">
                {isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin"/> : <Save className="mr-2 h-5 w-5" />}
                {isSubmitting ? 'Processing...' : 'Complete Kit Checkout'}
            </Button>
        </div>
      </form>
    </Form>

    <Dialog open={isNewEmployeeDialogOpen} onOpenChange={setNewEmployeeDialogOpen}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col"><DialogHeader><DialogTitle>Create New Employee</DialogTitle></DialogHeader>
        <div className="flex-grow overflow-y-auto pr-6 -mr-6"><EmployeeForm onFormSubmitted={handleEmployeeCreated} /></div>
      </DialogContent>
    </Dialog>
    </>
  );
}
