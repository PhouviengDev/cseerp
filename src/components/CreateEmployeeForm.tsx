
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useState } from 'react';
import type { Department, Employee } from '@/types';

const formSchema = z.object({
  name: z.string().min(2, 'Name is required.'),
  email: z.string().email('Invalid email address.').optional().or(z.literal('')),
  phone: z.string().optional(),
  department_id: z.string().optional(),
});

type CreateEmployeeFormValues = z.infer<typeof formSchema>;

interface CreateEmployeeFormProps {
  onEmployeeCreated: (newEmployee: Employee) => void;
}

export function CreateEmployeeForm({ onEmployeeCreated }: CreateEmployeeFormProps) {
  const { toast } = useToast();
  const [departments, setDepartments] = useState<Department[]>([]);

  const form = useForm<CreateEmployeeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      department_id: '',
    },
  });

  useEffect(() => {
    async function fetchDepartments() {
      const { data, error } = await supabase.from('departments').select('*');
      if (error) {
        toast({ title: 'Error fetching departments', description: error.message, variant: 'destructive' });
      } else {
        setDepartments(data || []);
      }
    }
    fetchDepartments();
  }, [toast]);

  async function onSubmit(values: CreateEmployeeFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');

      const { data: newEmployee, error } = await supabase
        .from('employees')
        .insert({ ...values, user_id: user.id })
        .select()
        .single();
      
      if (error) throw error;
      
      toast({ title: 'Success!', description: 'New employee has been created.' });
      onEmployeeCreated(newEmployee);
    } catch (error) {
      toast({
        title: 'Error creating employee',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Full Name</FormLabel><FormControl><Input placeholder="e.g. John Doe" {...field} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" placeholder="e.g. john.doe@example.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
        <FormField control={form.control} name="phone" render={({ field }) => (<FormItem><FormLabel>Phone Number</FormLabel><FormControl><Input placeholder="e.g. +1 555-1234" {...field} /></FormControl><FormMessage /></FormItem>)} />
        <FormField
          control={form.control}
          name="department_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Department</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger><SelectValue placeholder="Select a department" /></SelectTrigger>
                </FormControl>
                <SelectContent>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>{dept.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving...' : 'Create Employee'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
