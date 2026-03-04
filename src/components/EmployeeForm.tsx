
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
import { useEffect, useState } from 'react';
import type { Department, Employee, Location } from '@/types';
import { Alert, AlertDescription } from './ui/alert';
import { Lightbulb, ChevronsUpDown, Check, User, Mail, Briefcase, MapPin, Building, Tag, MessageSquare, ShieldCheck, Save, Loader2 } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from './ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { cn } from '@/lib/utils';
import { Textarea } from './ui/textarea';
import { Switch } from './ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

const formSchema = z.object({
  name: z.string().min(1, 'Employee Name is required.'),
  email: z.string().email('A valid Email Address is required.'),
  title: z.string().optional(),
  location_id: z.string().optional(),
  department_id: z.string().optional(),
  manager_id: z.string().optional(),
  badge_number: z.string().optional(),
  notes: z.string().optional(),
  archived: z.boolean().default(false),
});

type EmployeeFormValues = z.infer<typeof formSchema>;

interface EmployeeFormProps {
  employee?: Employee | null;
  onFormSubmitted: (employee: Employee) => void;
}

export function EmployeeForm({ employee, onFormSubmitted }: EmployeeFormProps) {
  const { toast } = useToast();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: employee?.name || '',
      email: employee?.email || '',
      title: employee?.title || '',
      location_id: employee?.location_id || '',
      department_id: employee?.department_id || '',
      manager_id: employee?.manager_id || '',
      badge_number: employee?.badge_number || '',
      notes: employee?.notes || '',
      archived: employee?.archived || false,
    },
  });

  useEffect(() => {
    form.reset({
      name: employee?.name || '',
      email: employee?.email || '',
      title: employee?.title || '',
      location_id: employee?.location_id || '',
      department_id: employee?.department_id || '',
      manager_id: employee?.manager_id || '',
      badge_number: employee?.badge_number || '',
      notes: employee?.notes || '',
      archived: employee?.archived || false,
    });
  }, [employee, form]);

  useEffect(() => {
    async function fetchData() {
        const [
            { data: deptData, error: deptErr },
            { data: locData, error: locErr },
            { data: empData, error: empErr },
        ] = await Promise.all([
            supabase.from('departments').select('*'),
            supabase.from('locations').select('*'),
            supabase.from('employees').select('*')
        ]);
        if(deptErr) toast({ title: 'Error fetching departments', description: deptErr.message, variant: 'destructive'});
        else setDepartments(deptData || []);

        if(locErr) toast({ title: 'Error fetching locations', description: locErr.message, variant: 'destructive'});
        else setLocations(locData || []);
        
        if(empErr) toast({ title: 'Error fetching employees', description: empErr.message, variant: 'destructive'});
        else setEmployees(empData || []);
    }
    fetchData();
  }, [toast]);

  async function onSubmit(values: EmployeeFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');

      const submissionValues = {
        ...values,
        location_id: values.location_id || null,
        department_id: values.department_id || null,
        manager_id: values.manager_id || null,
      };
      
      if (employee) {
        const { data: updatedEmployee, error } = await supabase
            .from('employees')
            .update(submissionValues)
            .eq('id', employee.id)
            .select()
            .single();
        if (error) throw error;
        toast({ title: 'Success!', description: 'Employee has been updated.' });
        onFormSubmitted(updatedEmployee);
      } else {
        const { data: newEmployee, error } = await supabase
            .from('employees')
            .insert({ ...submissionValues, user_id: user.id })
            .select()
            .single();
        if (error) throw error;
        toast({ title: 'Success!', description: 'New employee has been created.' });
        onFormSubmitted(newEmployee);
      }
    } catch (error) {
      toast({ title: 'Error saving employee', description: (error as Error).message, variant: 'destructive' });
    }
  }

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Alert className="bg-primary/5 border-primary/20">
          <Lightbulb className="h-4 w-4 text-primary" />
          <AlertDescription className="text-primary/80">
            Link this person to an account under <strong>Settings</strong> to grant them portal access.
          </AlertDescription>
        </Alert>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="h-5 w-5 text-primary"/>
              Personal Identity
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><User className="h-3.5 w-3.5" />Full Name *</FormLabel><FormControl><Input placeholder="John Doe" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" />Email Address *</FormLabel><FormControl><Input type="email" placeholder="john.doe@company.com" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="title" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel className="flex items-center gap-2"><Briefcase className="h-3.5 w-3.5" />Job Title</FormLabel><FormControl><Input placeholder="e.g. Senior Software Engineer" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>)} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Building className="h-5 w-5 text-primary"/>
              Organization
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="location_id" render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Primary Location</FormLabel>
                <Popover><PopoverTrigger asChild><FormControl><Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>{field.value ? locations.find(loc => loc.id === field.value)?.name : 'Select Location'}<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search locations..." /><CommandList><CommandEmpty>No location found.</CommandEmpty><CommandGroup>{locations.map(loc => (<CommandItem value={loc.name} key={loc.id} onSelect={() => form.setValue('location_id', loc.id)}><Check className={cn('mr-2 h-4 w-4', loc.id === field.value ? 'opacity-100' : 'opacity-0')}/>{loc.name}</CommandItem>))}</CommandGroup></CommandList></Command></PopoverContent></Popover>
              </FormItem>
            )} />
            <FormField control={form.control} name="department_id" render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel className="flex items-center gap-2"><Building className="h-3.5 w-3.5" />Department</FormLabel>
                <Popover><PopoverTrigger asChild><FormControl><Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>{field.value ? departments.find(dept => dept.id === field.value)?.name : 'Select Department'}<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search departments..." /><CommandList><CommandEmpty>No department found.</CommandEmpty><CommandGroup>{departments.map(dept => (<CommandItem value={dept.name} key={dept.id} onSelect={() => form.setValue('department_id', dept.id)}><Check className={cn('mr-2 h-4 w-4', dept.id === field.value ? 'opacity-100' : 'opacity-0')}/>{dept.name}</CommandItem>))}</CommandGroup></CommandList></Command></PopoverContent></Popover>
              </FormItem>
            )} />
            <FormField control={form.control} name="manager_id" render={({ field }) => (
              <FormItem className="flex flex-col md:col-span-2">
                <FormLabel className="flex items-center gap-2"><User className="h-3.5 w-3.5" />Reporting Manager</FormLabel>
                <Popover><PopoverTrigger asChild><FormControl><Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>{field.value ? employees.find(emp => emp.id === field.value)?.name : 'Select Manager'}<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search employees..." /><CommandList><CommandEmpty>No employee found.</CommandEmpty><CommandGroup>{employees.filter(e => e.id !== employee?.id).map(emp => (<CommandItem value={emp.name} key={emp.id} onSelect={() => form.setValue('manager_id', emp.id)}><Check className={cn('mr-2 h-4 w-4', emp.id === field.value ? 'opacity-100' : 'opacity-0')}/>{emp.name}</CommandItem>))}</CommandGroup></CommandList></Command></PopoverContent></Popover>
              </FormItem>
            )} />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Tag className="h-5 w-5 text-primary"/>
              Logistics & Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="badge_number" render={({ field }) => (<FormItem><FormLabel className="flex items-center gap-2"><Tag className="h-3.5 w-3.5" />Badge Number</FormLabel><FormControl><Input placeholder="ID-12345" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>)} />
            <FormField control={form.control} name="archived" render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border bg-muted/10 p-3 shadow-sm">
                <div className="space-y-0.5"><FormLabel className="flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5" />Archived Status</FormLabel></div>
                <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
              </FormItem>
            )} />
            <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel className="flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5" />Internal Notes</FormLabel><FormControl><Textarea placeholder="Any additional employee details..." className="min-h-[100px]" {...field} value={field.value || ''}/></FormControl><FormMessage /></FormItem>)} />
          </CardContent>
        </Card>

        <div className="flex justify-end pt-4">
          <Button type="submit" size="lg" disabled={form.formState.isSubmitting} className="min-w-[160px] shadow-lg">
            {form.formState.isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
            {form.formState.isSubmitting ? 'Saving...' : 'Save Employee'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
