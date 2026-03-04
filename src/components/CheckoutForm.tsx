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
  MapPin, 
  ChevronsUpDown, 
  Check, 
  Loader2, 
  Upload, 
  Briefcase,
  Building,
  Layers,
  CheckCircle2,
  MessageSquare,
  Clock,
  Save,
  PlusCircle,
  Image as ImageIcon
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState, useRef } from 'react';
import type { SparePart, Location, Department, Employee, PartType, Floor, Project } from '@/types';
import { TransactionType } from '@/types';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { EmployeeForm } from './EmployeeForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

const formSchema = z.object({
  checkout_to: z.enum(['employee', 'project']).default('employee'),
  employee: z.string().optional(),
  project_id: z.string().optional(),
  checkout_date: z.date({ required_error: 'Checkout date is required.' }),
  expected_return_date: z.date().optional(),
  condition: z.string().optional(),
  notes: z.string().optional(),
  asset_location_id: z.string().optional(),
  asset_department_id: z.string().optional(),
  floor_id: z.string().optional(),
}).superRefine((data, ctx) => {
    if (data.checkout_to === 'employee' && !data.employee) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['employee'],
            message: 'An employee must be selected.',
        });
    }
    if (data.checkout_to === 'project' && !data.project_id) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['project_id'],
            message: 'A project must be selected.',
        });
    }
});


type CheckoutFormValues = z.infer<typeof formSchema>;

interface CheckoutFormProps {
  part: SparePart;
  onCheckout: () => void;
  tableName: PartType;
}

export function CheckoutForm({ part, onCheckout, tableName }: CheckoutFormProps) {
  const { toast } = useToast();
  const [employees, setEmployees] = useState<{label: string, value: string}[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isNewEmployeeDialogOpen, setNewEmployeeDialogOpen] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isNewLocation, setIsNewLocation] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationCode, setNewLocationCode] = useState('');
  const [isNewDepartment, setIsNewDepartment] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [newDepartmentCode, setNewDepartmentCode] = useState('');
  const [employeeOpen, setEmployeeOpen] = useState(false);
  const [checkoutDateOpen, setCheckoutDateOpen] = useState(false);
  const [returnDateOpen, setReturnDateOpen] = useState(false);

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      checkout_to: 'employee',
      checkout_date: new Date(),
      asset_location_id: part.location_id || '',
      asset_department_id: part.department_id || '',
      floor_id: part.floor_id || '',
    },
  });
  
  const checkoutTo = form.watch('checkout_to');

  useEffect(() => {
    async function fetchData() {
        const { data: employeesData, error: empError } = await supabase.from('employees').select('name');
        if (empError) {
          console.warn('Could not fetch employees.');
        } else {
          setEmployees(employeesData?.map(e => ({ label: e.name, value: e.name })) || []);
        }
        
        const { data: locationsData, error: locError } = await supabase.from('locations').select('*');
        if (locError) toast({ title: 'Error fetching locations', description: locError.message, variant: 'destructive'});
        else setLocations(locationsData || []);
        
        const { data: departmentsData, error: deptError } = await supabase.from('departments').select('*');
        if (deptError) toast({ title: 'Error fetching departments', description: deptError.message, variant: 'destructive'});
        else setDepartments(departmentsData || []);

        const { data: floorsData, error: floorError } = await supabase.from('floors').select('*');
        if (floorError) toast({ title: 'Error fetching floors', description: floorError.message, variant: 'destructive' });
        else setFloors(floorsData || []);
        
        const { data: projectsData, error: projError } = await supabase.from('projects').select('*');
        if (projError) toast({ title: 'Error fetching projects', description: projError.message, variant: 'destructive'});
        else setProjects(projectsData || []);
    }
    fetchData();
  }, [toast]);
  
  const handleLocationChange = (locationId: string) => {
    if (locationId === 'new') {
      setIsNewLocation(true);
      form.setValue('asset_location_id', 'new');
    } else {
      setIsNewLocation(false);
      form.setValue('asset_location_id', locationId);
    }
  };

  const handleAddNewLocation = async () => {
    if (!newLocationCode || !newLocationName) {
        toast({title: "Validation Error", description: "Please enter both a code and name for the new location.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newLocation, error} = await supabase.from('locations').insert({code: newLocationCode, name: newLocationName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error creating new location", description: error.message, variant: "destructive"});
        return;
    }
    setLocations(prev => [...prev, newLocation]);
    toast({title: "Success", description: "New location created."});
    setIsNewLocation(false);
    setNewLocationCode('');
    setNewLocationName('');
    form.setValue('asset_location_id', newLocation.id);
  };

  const handleDepartmentChange = (departmentId: string) => {
    if (departmentId === 'new') {
      setIsNewDepartment(true);
      form.setValue('asset_department_id', 'new');
    } else {
      setIsNewDepartment(false);
      form.setValue('asset_department_id', departmentId);
    }
  };

  const handleAddNewDepartment = async () => {
    if (!newDepartmentCode || !newDepartmentName) {
        toast({title: "Validation Error", description: "Please enter both a code and name for the new department.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newDepartment, error} = await supabase.from('departments').insert({code: newDepartmentCode, name: newDepartmentName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error creating new department", description: error.message, variant: "destructive"});
        return;
    }
    setDepartments(prev => [...prev, newDepartment]);
    toast({title: "Success", description: "New department created."});
    setIsNewDepartment(false);
    setNewDepartmentCode('');
    setNewDepartmentName('');
    form.setValue('asset_department_id', newDepartment.id);
  };

  async function onSubmit(values: CheckoutFormValues) {
    setIsSubmitting(true);
    let ownerName: string | undefined;
    let projectIdToSet: string | null = part.project_id || null;

    if (values.checkout_to === 'employee') {
      ownerName = values.employee;
    } else {
      const project = projects.find(p => p.id === values.project_id);
      ownerName = project?.name;
      projectIdToSet = project?.id || null;
    }

    if (!ownerName) {
      toast({
        title: "Checkout Error",
        description: "A valid employee or project must be selected.",
        variant: "destructive",
      });
      setIsSubmitting(false);
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User is not authenticated.");
      
      let photoUrl: string | undefined = undefined;
      if (photoFile) {
        const sanitizedFileName = photoFile.name.replace(/[^\w.-]/g, '_');
        const fileName = `${user.id}-${Date.now()}-${sanitizedFileName}`;
        const filePath = `transaction-attachments/${fileName}`;

        const { error: uploadError } = await supabase.storage.from('images').upload(filePath, photoFile);
        if (uploadError) {
            throw new Error(`Failed to upload photo: ${uploadError.message}`);
        }

        const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
        photoUrl = publicUrl;
      }

      const departmentName = departments.find(d => d.id === (values.asset_department_id || part.department_id))?.name;
      const floorName = floors.find(f => f.id === (values.floor_id || part.floor_id))?.name;
      
      const updateData: any = {
        owner: ownerName,
        status: null,
        location_id: values.asset_location_id || part.location_id,
        department_id: values.asset_department_id || part.department_id,
        floor_id: values.floor_id || part.floor_id,
        condition: values.condition || null,
        project_id: projectIdToSet,
      };
  
      if (tableName === 'asset_parts' && values.expected_return_date) {
        updateData.expected_return_date = values.expected_return_date.toISOString();
      }
      
      const { error: updateError } = await supabase
        .from(tableName)
        .update(updateData)
        .eq('id', part.id);

      if (updateError) throw updateError;
      
      const { error: transactionError } = await supabase.from('transactions').insert({
        transaction_type: TransactionType.Issue,
        part_type: tableName,
        item_code: part.item_code,
        item_name: part.item_name,
        image_url: part.image_url,
        issued_quantity: 1,
        issued_by: user.email,
        requested_by: ownerName,
        issue_date: new Date().toISOString(),
        remarks: values.notes,
        condition: values.condition,
        location_id: values.asset_location_id || part.location_id,
        location_name: locations.find(l => l.id === (values.asset_location_id || part.location_id))?.name,
        department_name: departmentName,
        floor_name: floorName,
        photo_url: photoUrl,
      });
      
      if (transactionError) throw transactionError;


      toast({
        title: "Checkout Successful",
        description: `${part.item_name} has been deployed to ${ownerName}.`,
      });
      onCheckout();

    } catch (error) {
      toast({
        title: "Database Error",
        description: (error as Error).message,
        variant: "destructive",
      });
    } finally {
        setIsSubmitting(false);
    }
  }

  const handleEmployeeCreated = (newEmployee: Employee) => {
    setEmployees(currentEmployees => [...currentEmployees, { label: newEmployee.name, value: newEmployee.name }]);
    form.setValue('employee', newEmployee.name);
    setNewEmployeeDialogOpen(false);
  }

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md";

  return (
    <>
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pb-10">
        
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Deployment Destination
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
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="flex items-center space-x-4"
                    >
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="employee" />
                        </FormControl>
                        <FormLabel className="font-normal flex items-center gap-2"><User className="h-4 w-4" /> Employee</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="project" />
                        </FormControl>
                        <FormLabel className="font-normal flex items-center gap-2"><Briefcase className="h-4 w-4" /> Project</FormLabel>
                      </FormItem>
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
                        <div className="flex gap-2 items-center">
                            <Popover open={employeeOpen} onOpenChange={setEmployeeOpen}>
                                <PopoverTrigger asChild>
                                    <FormControl>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        role="combobox"
                                        className={cn(
                                        "flex-1 justify-between font-normal",
                                        !field.value && "text-muted-foreground"
                                        )}
                                    >
                                        {field.value
                                        ? employees.find(
                                            (employee) => employee.value === field.value
                                            )?.label
                                        : "Search for Employee"}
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
                                        {employees.map((employee) => (
                                          <CommandItem 
                                            value={employee.label} 
                                            key={employee.value} 
                                            onPointerDown={(e) => e.preventDefault()}
                                            onSelect={() => {
                                              form.setValue("employee", employee.value, { shouldValidate: true, shouldDirty: true });
                                              setEmployeeOpen(false);
                                            }}
                                          >
                                            <Check className={cn("mr-2 h-4 w-4", employee.value === field.value ? "opacity-100" : "opacity-0")} />
                                            {employee.label}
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
            )}
            {checkoutTo === 'project' && (
                <FormField
                    control={form.control}
                    name="project_id"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Briefcase className="h-3.5 w-3.5" />
                          Project *
                        </FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                            <SelectTrigger className="font-normal">
                            <SelectValue placeholder="Select project" />
                            </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            {projects.map((proj) => (
                                <SelectItem key={proj.id} value={proj.id}>
                                {proj.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                    )}
                />
            )}
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Schedule & Condition
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="checkout_date"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="flex items-center gap-2">
                      <CalendarIcon className="h-3.5 w-3.5" />
                      Checkout Date *
                    </FormLabel>
                    <Popover open={checkoutDateOpen} onOpenChange={setCheckoutDateOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            type="button"
                            variant={"outline"}
                            className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                          >
                            {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={(date) => {
                            field.onChange(date);
                            setCheckoutDateOpen(false);
                          }}
                          defaultMonth={field.value || new Date()}
                          initialFocus
                        />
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
                    <Popover open={returnDateOpen} onOpenChange={setReturnDateOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            type="button"
                            variant={"outline"}
                            className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                          >
                            {field.value ? format(field.value, "PPP") : <span>mm/dd/yyyy</span>}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start" portal={false} onOpenAutoFocus={(e) => e.preventDefault()}>
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={(date) => {
                            field.onChange(date);
                            setReturnDateOpen(false);
                          }}
                          defaultMonth={field.value || new Date()}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="condition"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Condition
                  </FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="font-normal">
                        <SelectValue placeholder="Select Condition" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="good">Good</SelectItem>
                      <SelectItem value="fair">Fair</SelectItem>
                      <SelectItem value="damaged">Damaged</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-muted/50 pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <Building className="h-5 w-5 text-primary" />
              Location & Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="asset_location_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5" />
                      Current Asset Location
                    </FormLabel>
                    <div className="flex gap-2 items-end">
                        <Select onValueChange={handleLocationChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="font-normal">
                                <SelectValue placeholder="Select location" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                              <SelectItem value="new">+ New Location</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField
                control={form.control}
                name="asset_department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Building className="h-3.5 w-3.5" />
                      Asset Department
                    </FormLabel>
                    <div className="flex gap-2 items-end">
                        <Select onValueChange={handleDepartmentChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="font-normal">
                                <SelectValue placeholder="Search for Department" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                                <SelectItem value="new">+ New Department</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="floor_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Layers className="h-3.5 w-3.5" />
                    Floor
                  </FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                      <FormControl>
                        <SelectTrigger className="font-normal">
                          <SelectValue placeholder="Select floor" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>{floors.map(f => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {(isNewLocation || isNewDepartment) && (
              <div className="space-y-4 pt-4 border-t">
                {isNewLocation && (
                  <div className='p-4 bg-muted/20 border rounded-md space-y-4'>
                      <h3 className='font-medium flex items-center gap-2 text-sm'><MapPin className="h-4 w-4" /> New Location</h3>
                      <div className="grid grid-cols-2 gap-4">
                          <Input placeholder='Code' value={newLocationCode} onChange={e => setNewLocationCode(e.target.value)} className="bg-background" />
                          <Input placeholder='Name' value={newLocationName} onChange={e => setNewLocationName(e.target.value)} className="bg-background" />
                      </div>
                      <div className="flex justify-end gap-2 text-xs">
                          <Button type='button' variant="ghost" size="sm" onClick={() => {setIsNewLocation(false); form.setValue('asset_location_id', '')}}>Cancel</Button>
                          <Button type='button' size="sm" onClick={handleAddNewLocation}>Add Location</Button>
                      </div>
                  </div>
                )}
                {isNewDepartment && (
                  <div className='p-4 bg-muted/20 border rounded-md space-y-4'>
                      <h3 className='font-medium flex items-center gap-2 text-sm'><Building className="h-4 w-4" /> New Department</h3>
                      <div className="grid grid-cols-2 gap-4">
                          <Input placeholder='Code' value={newDepartmentCode} onChange={e => setNewDepartmentCode(e.target.value)} className="bg-background" />
                          <Input placeholder='Name' value={newDepartmentName} onChange={e => setNewDepartmentName(e.target.value)} className="bg-background" />
                      </div>
                      <div className="flex justify-end gap-2 text-xs">
                          <Button type='button' variant="ghost" size="sm" onClick={() => {setIsNewDepartment(false); form.setValue('asset_department_id', '')}}>Cancel</Button>
                          <Button type='button' size="sm" onClick={handleAddNewDepartment}>Add Department</Button>
                      </div>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <ImageIcon className="h-3.5 w-3.5" />
                  Documentation Photo
                </FormLabel>
                <FormControl>
                  <div className="flex items-center gap-2">
                    <Input
                      type="file"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={(e) => setPhotoFile(e.target.files ? e.target.files[0] : null)}
                      disabled={isSubmitting}
                    />
                    <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isSubmitting} className="w-full justify-start font-normal bg-muted/10">
                      <Upload className="mr-2 h-4 w-4" />
                      <span className="truncate">{photoFile ? photoFile.name : 'Upload File'}</span>
                    </Button>
                  </div>
                </FormControl>
              </FormItem>

              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Additional Notes
                  </FormLabel>
                  <FormControl><Textarea placeholder="Any other relevant details..." className="min-h-[40px] resize-none" {...field} value={field.value ?? ''}/></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </CardContent>
        </Card>
        
        <div className="flex justify-end pt-4 pb-10">
            <Button type="submit" size="lg" disabled={isSubmitting} className="min-w-[160px] shadow-lg">
              {isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin"/> : <Save className="mr-2 h-5 w-5" />}
              {isSubmitting ? 'Saving...' : 'Deploy Asset'}
            </Button>
        </div>
      </form>
    </Form>
    
    <Dialog open={isNewEmployeeDialogOpen} onOpenChange={setNewEmployeeDialogOpen}>
      <DialogContent className="max-w-3xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Create New Employee</DialogTitle>
        </DialogHeader>
        <div className="overflow-y-auto pr-6 -mr-6">
          <EmployeeForm onFormSubmitted={handleEmployeeCreated} />
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
