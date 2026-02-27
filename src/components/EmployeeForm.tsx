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
import { Lightbulb, ChevronsUpDown, Check } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from './ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { cn } from '@/lib/utils';
import { Textarea } from './ui/textarea';
import { Switch } from './ui/switch';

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
        // Update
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
        // Create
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
      toast({
        title: 'Error saving employee',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Alert>
          <Lightbulb className="h-4 w-4" />
          <AlertDescription>
            If you want this person to be able to login and manage your company account, you need to invite them as Account Users under Settings by clicking here.
          </AlertDescription>
        </Alert>

        <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Employee Name *</FormLabel><FormControl><Input placeholder="Employee Name" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>Email Address *</FormLabel><FormControl><Input type="email" placeholder="Email Address" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="title" render={({ field }) => (<FormItem><FormLabel>Title</FormLabel><FormControl><Input placeholder="Title" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>)} />

        <FormField
            control={form.control}
            name="location_id"
            render={({ field }) => (
            <FormItem className="flex flex-col">
                <FormLabel>Location</FormLabel>
                <Popover>
                <PopoverTrigger asChild>
                    <FormControl>
                    <Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>
                        {field.value ? locations.find(loc => loc.id === field.value)?.name : 'Search for Location'}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                    </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search location..." /><CommandList><CommandEmpty>No location found.</CommandEmpty><CommandGroup>
                    {locations.map(loc => (<CommandItem value={loc.name} key={loc.id} onSelect={() => form.setValue('location_id', loc.id)}><Check className={cn('mr-2 h-4 w-4', loc.id === field.value ? 'opacity-100' : 'opacity-0')}/>{loc.name}</CommandItem>))}
                </CommandGroup></CommandList></Command></PopoverContent>
                </Popover>
                <FormMessage />
            </FormItem>
            )}
        />
        <FormField
            control={form.control}
            name="department_id"
            render={({ field }) => (
            <FormItem className="flex flex-col">
                <FormLabel>Department</FormLabel>
                <Popover>
                <PopoverTrigger asChild>
                    <FormControl>
                    <Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>
                        {field.value ? departments.find(dept => dept.id === field.value)?.name : 'Search for Department'}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                    </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search department..." /><CommandList><CommandEmpty>No department found.</CommandEmpty><CommandGroup>
                    {departments.map(dept => (<CommandItem value={dept.name} key={dept.id} onSelect={() => form.setValue('department_id', dept.id)}><Check className={cn('mr-2 h-4 w-4', dept.id === field.value ? 'opacity-100' : 'opacity-0')}/>{dept.name}</CommandItem>))}
                </CommandGroup></CommandList></Command></PopoverContent>
                </Popover>
                <FormMessage />
            </FormItem>
            )}
        />
        <FormField
            control={form.control}
            name="manager_id"
            render={({ field }) => (
            <FormItem className="flex flex-col">
                <FormLabel>Manager</FormLabel>
                <Popover>
                <PopoverTrigger asChild>
                    <FormControl>
                    <Button variant="outline" role="combobox" className={cn('w-full justify-between', !field.value && 'text-muted-foreground')}>
                        {field.value ? employees.find(emp => emp.id === field.value)?.name : 'Search for Employee'}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                    </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search employee..." /><CommandList><CommandEmpty>No employee found.</CommandEmpty><CommandGroup>
                    {employees.filter(e => e.id !== employee?.id).map(emp => (<CommandItem value={emp.name} key={emp.id} onSelect={() => form.setValue('manager_id', emp.id)}><Check className={cn('mr-2 h-4 w-4', emp.id === field.value ? 'opacity-100' : 'opacity-0')}/>{emp.name}</CommandItem>))}
                </CommandGroup></CommandList></Command></PopoverContent>
                </Popover>
                <FormMessage />
            </FormItem>
            )}
        />
        
        <FormField control={form.control} name="badge_number" render={({ field }) => (<FormItem><FormLabel>Badge Number</FormLabel><FormControl><Input placeholder="Badge Number" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Notes" {...field} value={field.value || ''}/></FormControl><FormMessage /></FormItem>)} />
        
        <FormField
            control={form.control}
            name="archived"
            render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                <div className="space-y-0.5">
                <FormLabel>Archive Employee</FormLabel>
                </div>
                <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
            </FormItem>
            )}
        />

        <div className="flex justify-end pt-4">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
