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
import type { Department, Employee, Project, Location } from '@/types';
import { Alert, AlertDescription } from './ui/alert';
import { 
  Lightbulb, 
  ChevronsUpDown, 
  Check, 
  User, 
  Mail, 
  Briefcase, 
  Building, 
  Save, 
  Loader2,
  Settings2,
  MapPin,
  Hash,
  MessageSquare,
  Archive
} from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from './ui/popover';
import { 
  Command, 
  CommandEmpty, 
  CommandGroup, 
  CommandInput, 
  CommandItem, 
  CommandList 
} from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Textarea } from './ui/textarea';
import { Switch } from './ui/switch';

const formSchema = z.object({
  name: z.string().min(1, 'Employee Name is required.'),
  email: z.string().email('A valid Email Address is required.'),
  title: z.string().optional(),
  department_id: z.string().optional(),
  project_id: z.string().optional(),
  location_id: z.string().optional(),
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
  const [projects, setProjects] = useState<Project[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Controlled Popover states
  const [departmentOpen, setDepartmentOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: employee?.name || '',
      email: employee?.email || '',
      title: employee?.title || '',
      department_id: employee?.department_id || '',
      project_id: employee?.project_id || '',
      location_id: employee?.location_id || '',
      manager_id: employee?.manager_id || '',
      badge_number: employee?.badge_number || '',
      notes: employee?.notes || '',
      archived: employee?.archived || false,
    },
  });

  useEffect(() => {
    if (employee) {
      form.reset({
        name: employee.name || '',
        email: employee.email || '',
        title: employee.title || '',
        department_id: employee.department_id || '',
        project_id: employee.project_id || '',
        location_id: employee.location_id || '',
        manager_id: employee.manager_id || '',
        badge_number: employee.badge_number || '',
        notes: employee.notes || '',
        archived: employee.archived || false,
      });
    }
  }, [employee, form]);

  useEffect(() => {
    async function fetchData() {
        setLoadingData(true);
        try {
            const [deptRes, projRes, locRes, empRes] = await Promise.all([
                supabase.from('departments').select('*').order('name'),
                supabase.from('projects').select('*').order('name'),
                supabase.from('locations').select('*').order('name'),
                supabase.from('employees').select('*').order('name')
            ]);
            
            setDepartments(deptRes.data || []);
            setProjects(projRes.data || []);
            setLocations(locRes.data || []);
            // Exclude current employee from manager list to prevent circular references
            setAllEmployees((empRes.data || []).filter(e => e.id !== employee?.id));
        } catch (error) {
            console.error('Error fetching form data:', error);
        } finally {
            setLoadingData(false);
        }
    }
    fetchData();
  }, [employee?.id]);

  async function onSubmit(values: EmployeeFormValues) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');

      const submissionValues = {
        ...values,
        department_id: values.department_id || null,
        project_id: values.project_id || null,
        location_id: values.location_id || null,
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
        toast({ title: 'Success!', description: 'Employee profile has been updated.' });
        onFormSubmitted(updatedEmployee);
      } else {
        const { data: newEmployee, error } = await supabase
            .from('employees')
            .insert({ ...submissionValues, user_id: user.id })
            .select()
            .single();
        if (error) throw error;
        toast({ title: 'Success!', description: 'New employee created successfully.' });
        onFormSubmitted(newEmployee);
      }
    } catch (error) {
      toast({ title: 'Error saving employee', description: (error as Error).message, variant: 'destructive' });
    }
  }

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pb-8">
        <Alert className="bg-primary/5 border-primary/20">
          <Lightbulb className="h-4 w-4 text-primary" />
          <AlertDescription className="text-primary/80 text-xs">
            Link this person to an account under <strong>Settings</strong> to grant them portal access.
          </AlertDescription>
        </Alert>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-5 w-5 text-primary"/>
              Employee Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <User className="h-3.5 w-3.5" /> Full Name *
                  </FormLabel>
                  <FormControl><Input placeholder="John Doe" {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5" /> Email Address *
                  </FormLabel>
                  <FormControl><Input type="email" placeholder="john.doe@company.com" {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Briefcase className="h-3.5 w-3.5" /> Job Title
                  </FormLabel>
                  <FormControl><Input placeholder="e.g. Senior Software Engineer" {...field} value={field.value || ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              
              {/* Department Selector */}
              <FormField control={form.control} name="department_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="flex items-center gap-2"><Building className="h-3.5 w-3.5" />Department</FormLabel>
                  <Popover open={departmentOpen} onOpenChange={setDepartmentOpen}>
                      <PopoverTrigger asChild>
                          <FormControl>
                              <Button 
                                type="button"
                                variant="outline" 
                                role="combobox" 
                                className={cn('w-full justify-between font-normal text-left', !field.value && 'text-muted-foreground')}
                              >
                                  <span className="truncate">
                                    {field.value 
                                      ? (departments.find(dept => dept.id === field.value)?.name || 'Select Department') 
                                      : 'Select Department'}
                                  </span>
                                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                          </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                          <Command>
                              <CommandInput placeholder="Search departments..." />
                              <CommandList>
                                  <CommandEmpty>{loadingData ? 'Loading...' : 'No department found.'}</CommandEmpty>
                                  <CommandGroup>
                                      {departments.map(dept => (
                                          <CommandItem 
                                              key={dept.id}
                                              value={dept.name} 
                                              onPointerDown={(e) => e.preventDefault()}
                                              onSelect={() => {
                                                  form.setValue("department_id", dept.id, { shouldValidate: true, shouldDirty: true });
                                                  setDepartmentOpen(false);
                                              }}
                                          >
                                              <Check className={cn('mr-2 h-4 w-4', dept.id === field.value ? 'opacity-100' : 'opacity-0')}/>
                                              {dept.name}
                                          </CommandItem>
                                      ))}
                                  </CommandGroup>
                              </CommandList>
                          </Command>
                      </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Project Selector */}
              <FormField control={form.control} name="project_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="flex items-center gap-2"><Settings2 className="h-3.5 w-3.5" />Project</FormLabel>
                  <Popover open={projectOpen} onOpenChange={setProjectOpen}>
                      <PopoverTrigger asChild>
                          <FormControl>
                              <Button 
                                type="button"
                                variant="outline" 
                                role="combobox" 
                                className={cn('w-full justify-between font-normal text-left', !field.value && 'text-muted-foreground')}
                              >
                                  <span className="truncate">
                                    {field.value 
                                      ? (projects.find(p => p.id === field.value)?.name || 'Select Project') 
                                      : 'Select Project'}
                                  </span>
                                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                          </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                          <Command>
                              <CommandInput placeholder="Search projects..." />
                              <CommandList>
                                  <CommandEmpty>{loadingData ? 'Loading...' : 'No project found.'}</CommandEmpty>
                                  <CommandGroup>
                                      {projects.map(project => (
                                          <CommandItem 
                                              key={project.id}
                                              value={project.name} 
                                              onPointerDown={(e) => e.preventDefault()}
                                              onSelect={() => {
                                                  form.setValue("project_id", project.id, { shouldValidate: true, shouldDirty: true });
                                                  setProjectOpen(false);
                                              }}
                                          >
                                              <Check className={cn('mr-2 h-4 w-4', project.id === field.value ? 'opacity-100' : 'opacity-0')}/>
                                              {project.name}
                                          </CommandItem>
                                      ))}
                                  </CommandGroup>
                              </CommandList>
                          </Command>
                      </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Location Selector */}
              <FormField control={form.control} name="location_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Primary Location</FormLabel>
                  <Popover open={locationOpen} onOpenChange={setLocationOpen}>
                      <PopoverTrigger asChild>
                          <FormControl>
                              <Button 
                                type="button"
                                variant="outline" 
                                role="combobox" 
                                className={cn('w-full justify-between font-normal text-left', !field.value && 'text-muted-foreground')}
                              >
                                  <span className="truncate">
                                    {field.value 
                                      ? (locations.find(l => l.id === field.value)?.name || 'Select Location') 
                                      : 'Select Location'}
                                  </span>
                                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                          </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                          <Command>
                              <CommandInput placeholder="Search locations..." />
                              <CommandList>
                                  <CommandEmpty>{loadingData ? 'Loading...' : 'No location found.'}</CommandEmpty>
                                  <CommandGroup>
                                      {locations.map(loc => (
                                          <CommandItem 
                                              key={loc.id}
                                              value={loc.name} 
                                              onPointerDown={(e) => e.preventDefault()}
                                              onSelect={() => {
                                                  form.setValue("location_id", loc.id, { shouldValidate: true, shouldDirty: true });
                                                  setLocationOpen(false);
                                              }}
                                          >
                                              <Check className={cn('mr-2 h-4 w-4', loc.id === field.value ? 'opacity-100' : 'opacity-0')}/>
                                              {loc.name}
                                          </CommandItem>
                                      ))}
                                  </CommandGroup>
                              </CommandList>
                          </Command>
                      </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )} />

              {/* Reporting Manager Selector */}
              <FormField control={form.control} name="manager_id" render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel className="flex items-center gap-2"><User className="h-3.5 w-3.5" />Reporting Manager</FormLabel>
                  <Popover open={managerOpen} onOpenChange={setManagerOpen}>
                      <PopoverTrigger asChild>
                          <FormControl>
                              <Button 
                                type="button"
                                variant="outline" 
                                role="combobox" 
                                className={cn('w-full justify-between font-normal text-left', !field.value && 'text-muted-foreground')}
                              >
                                  <span className="truncate">
                                    {field.value 
                                      ? (allEmployees.find(e => e.id === field.value)?.name || 'Select Manager') 
                                      : 'Select Manager'}
                                  </span>
                                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                          </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                          <Command>
                              <CommandInput placeholder="Search employees..." />
                              <CommandList>
                                  <CommandEmpty>{loadingData ? 'Loading...' : 'No manager found.'}</CommandEmpty>
                                  <CommandGroup>
                                      {allEmployees.map(emp => (
                                          <CommandItem 
                                              key={emp.id}
                                              value={emp.name} 
                                              onPointerDown={(e) => e.preventDefault()}
                                              onSelect={() => {
                                                  form.setValue("manager_id", emp.id, { shouldValidate: true, shouldDirty: true });
                                                  setManagerOpen(false);
                                              }}
                                          >
                                              <Check className={cn('mr-2 h-4 w-4', emp.id === field.value ? 'opacity-100' : 'opacity-0')}/>
                                              {emp.name}
                                          </CommandItem>
                                      ))}
                                  </CommandGroup>
                              </CommandList>
                          </Command>
                      </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="badge_number" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Hash className="h-3.5 w-3.5" /> Badge Number
                  </FormLabel>
                  <FormControl><Input placeholder="ID-12345" {...field} value={field.value || ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="archived" render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                  <div className="space-y-0.5">
                    <FormLabel className="flex items-center gap-2"><Archive className="h-3.5 w-3.5" /> Archived Status</FormLabel>
                    <p className="text-xs text-muted-foreground">Inactive employees should be archived.</p>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel className="flex items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5" /> Internal Notes
                  </FormLabel>
                  <FormControl><Textarea placeholder="Any other relevant details..." className="min-h-[80px]" {...field} value={field.value || ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end pt-4 pb-6">
          <Button type="submit" size="lg" disabled={form.formState.isSubmitting || loadingData} className="min-w-[160px] shadow-lg">
            {form.formState.isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
            {form.formState.isSubmitting ? 'Saving...' : 'Save Employee'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
