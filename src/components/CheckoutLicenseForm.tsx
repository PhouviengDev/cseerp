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
  User, 
  ChevronsUpDown, 
  Check, 
  Loader2,
  Clock,
  MessageSquare,
  PlusCircle,
  Save,
  CheckCircle2,
  KeyRound,
  Tag
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState } from 'react';
import type { License, Employee, PartType } from '@/types';
import { TransactionType } from '@/types';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { EmployeeForm } from './EmployeeForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

const formSchema = z.object({
  checkout_to: z.enum(['employee']).default('employee'),
  employee: z.string().optional(),
  checkout_date: z.date({ required_error: 'Checkout date is required.' }),
  expected_return_date: z.date().optional(),
  notes: z.string().optional(),
}).superRefine((data, ctx) => {
    if (data.checkout_to === 'employee' && !data.employee) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['employee'], message: 'An employee must be selected.' });
    }
});

type CheckoutLicenseFormValues = z.infer<typeof formSchema>;

interface CheckoutLicenseFormProps {
  license: License;
  onCheckoutComplete: () => void;
  onCancel: () => void;
}

export function CheckoutLicenseForm({ license, onCheckoutComplete, onCancel }: CheckoutLicenseFormProps) {
  const { toast } = useToast();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isNewEmployeeDialogOpen, setNewEmployeeDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [employeeOpen, setEmployeeOpen] = useState(false);

  const form = useForm<CheckoutLicenseFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      checkout_to: 'employee',
      checkout_date: new Date(),
    },
  });
  
  const checkoutTo = form.watch('checkout_to');

  useEffect(() => {
    async function fetchData() {
        const { data: empData } = await supabase.from('employees').select('*').order('name');
        setEmployees(empData || []);
    }
    fetchData();
  }, []);

  async function onSubmit(values: CheckoutLicenseFormValues) {
    const checkoutTarget = values.employee;
    if (!checkoutTarget) return;

    setIsSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase.from('license_assignments').insert({
        license_id: license.id,
        employee_name: values.employee,
        user_id: user.id,
      });

      if (error) throw error;

      await supabase.from('transactions').insert({
        transaction_type: TransactionType.Issue,
        part_type: 'licenses' as PartType,
        item_code: license.id,
        item_name: license.name,
        image_url: license.image_url,
        issued_quantity: 1,
        issued_by: user.email,
        requested_by: checkoutTarget,
        issue_date: values.checkout_date.toISOString(),
        remarks: values.notes || `Assigned to employee`,
      });

      toast({ title: 'Success', description: `License assigned to ${checkoutTarget}` });
      onCheckoutComplete();
    } catch (error) {
      toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleEmployeeCreated = (newEmployee: Employee) => {
    setEmployees(prev => [...prev, newEmployee]);
    form.setValue('employee', newEmployee.name);
    setNewEmployeeDialogOpen(false);
  }

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md";

  return (
    <div className="space-y-6">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pb-10">
          
          <Card className={cn("border shadow-sm", cardStyle)}>
            <CardHeader className="bg-muted/50 pb-4">
              <CardTitle className="text-base flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-primary" />
                Assign License Seat
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <FormField
                control={form.control}
                name="checkout_to"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel className="flex items-center gap-2">
                      <Tag className="h-3.5 w-3.5" />
                      Assignment Type *
                    </FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="flex items-center space-x-4"
                      >
                        <FormItem className="flex items-center space-x-2 space-y-0">
                          <FormControl><RadioGroupItem value="employee" /></FormControl>
                          <FormLabel className="font-normal flex items-center gap-2"><User className="h-4 w-4" /> Employee</FormLabel>
                        </FormItem>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="employee"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="flex items-center gap-2">
                      <User className="h-3.5 w-3.5" />
                      Employee *
                    </FormLabel>
                    <div className="flex gap-2 items-center">
                      <Popover open={employeeOpen} onOpenChange={setEmployeeOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn("flex-1 justify-between font-normal", !field.value && "text-muted-foreground")}
                            >
                              {field.value || "Search for Employee"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                          <Command>
                            <CommandInput placeholder="Search employee..." />
                            <CommandList>
                              <CommandEmpty>No employee found.</CommandEmpty>
                              <CommandGroup>
                                {employees.map((emp) => (
                                  <CommandItem
                                    key={emp.id}
                                    value={emp.name}
                                    onPointerDown={(e) => e.preventDefault()}
                                    onSelect={() => {
                                      form.setValue("employee", emp.name, { shouldValidate: true, shouldDirty: true });
                                      setEmployeeOpen(false);
                                    }}
                                  >
                                    <Check className={cn("mr-2 h-4 w-4", emp.name === field.value ? "opacity-100" : "opacity-0")} />
                                    {emp.name}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <Button type="button" variant="outline" size="icon" onClick={() => setNewEmployeeDialogOpen(true)} title="Add New Employee">
                        <PlusCircle className="h-4 w-4" />
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="checkout_date"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="flex items-center gap-2">
                        <CalendarIcon className="h-3.5 w-3.5" />
                        Assignment Date *
                      </FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant={"outline"} className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>
                              {field.value ? format(field.value, "MMMM do, yyyy") : <span>Pick a date</span>}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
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
                      <FormLabel className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5" />
                        Expected Return Date
                      </FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button variant={"outline"} className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>
                              {field.value ? format(field.value, "MMMM do, yyyy") : <span>mm/dd/yyyy</span>}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                          <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Additional Notes
                  </FormLabel>
                  <FormControl><Textarea placeholder="Optional internal context for this assignment..." className="min-h-[80px]" {...field} value={field.value ?? ''} /></FormControl>
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3 pt-2 pb-8">
            <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
            <Button type="submit" size="lg" disabled={isSubmitting} className="min-w-[140px] shadow-sm">
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isSubmitting ? 'Saving...' : 'Checkout Seat'}
            </Button>
          </div>
        </form>
      </Form>

      <Dialog open={isNewEmployeeDialogOpen} onOpenChange={setNewEmployeeDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh]">
          <DialogHeader><DialogTitle>Create New Employee</DialogTitle></DialogHeader>
          <div className="overflow-y-auto pr-6 -mr-6">
            <EmployeeForm onFormSubmitted={handleEmployeeCreated} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
