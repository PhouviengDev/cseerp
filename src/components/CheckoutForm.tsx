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
  Briefcase,
  Building,
  Layers,
  CheckCircle2,
  MessageSquare,
  Clock,
  Save,
  PlusCircle,
  Image as ImageIcon,
  Tag,
  CalendarCheck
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
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { EmployeeForm } from './EmployeeForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';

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
        if (!empError) {
          setEmployees(employeesData?.map(e => ({ label: e.name, value: e.name })) || []);
        }
        
        const { data: locationsData } = await supabase.from('locations').select('*').order('name');
        setLocations(locationsData || []);
        
        const { data: departmentsData } = await supabase.from('departments').select('*').order('name');
        setDepartments(departmentsData || []);

        const { data: floorsData } = await supabase.from('floors').select('*').order('name');
        setFloors(floorsData || []);
        
        const { data: projectsData } = await supabase.from('projects').select('*').order('name');
        setProjects(projectsData || []);
    }
    fetchData();
  }, []);
  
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
        toast({title: "Validation Error", description: "Enter code and name.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newLocation, error} = await supabase.from('locations').insert({code: newLocationCode, name: newLocationName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error", description: error.message, variant: "destructive"});
        return;
    }
    setLocations(prev => [...prev, newLocation]);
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
        toast({title: "Validation Error", description: "Enter code and name.", variant: "destructive"});
        return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const {data: newDepartment, error} = await supabase.from('departments').insert({code: newDepartmentCode, name: newDepartmentName, user_id: user.id}).select().single();
    if (error) {
        toast({title: "Error", description: error.message, variant: "destructive"});
        return;
    }
    setDepartments(prev => [...prev, newDepartment]);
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
        if (uploadError) throw new Error(`Photo upload failed: ${uploadError.message}`);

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
      
      const { error: updateError } = await supabase.from(tableName).update(updateData).eq('id', part.id);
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

      toast({ title: "Checkout Successful", description: `${part.item_name} has been deployed.` });
      onCheckout();
    } catch (error) {
      toast({ title: "Database Error", description: (error as Error).message, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  }

  const handleEmployeeCreated = (newEmployee: Employee) => {
    setEmployees(currentEmployees => [...currentEmployees, { label: newEmployee.name, value: newEmployee.name }]);
    form.setValue('employee', newEmployee.name);
    setNewEmployeeDialogOpen(false);
  }

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-xl overflow-hidden";

  return (
    <>
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3 pb-4">
        
        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 px-4 py-2 border-b border-slate-100/50">
            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <User className="h-3.5 w-3.5 text-primary" />
              Deployment Destination
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-3 space-y-2.5">
            <FormField
              control={form.control}
              name="checkout_to"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Target Entity</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="flex items-center space-x-6"
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="employee" id="target-employee" />
                        <Label htmlFor="target-employee" className="font-bold text-[11px] flex items-center gap-2 text-slate-700 cursor-pointer"><User className="h-3.5 w-3.5 opacity-60" /> Employee</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="project" id="target-project" />
                        <Label htmlFor="target-project" className="font-bold text-[11px] flex items-center gap-2 text-slate-700 cursor-pointer"><Briefcase className="h-3.5 w-3.5 opacity-60" /> Project</Label>
                      </div>
                    </RadioGroup>
                  </FormControl>
                </FormItem>
              )}
            />
            
            {checkoutTo === 'employee' ? (
              <FormField
                control={form.control}
                name="employee"
                render={({ field }) => (
                    <FormItem className="space-y-1.5">
                        <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Search Employee</FormLabel>
                        <div className="flex gap-2">
                            <Popover open={employeeOpen} onOpenChange={setEmployeeOpen}>
                                <PopoverTrigger asChild>
                                    <FormControl>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        role="combobox"
                                        className={cn(
                                        "flex-1 justify-between font-bold h-9 bg-slate-50/50 border-slate-200 rounded-xl px-4 text-[11px] shadow-sm",
                                        !field.value && "text-muted-foreground"
                                        )}
                                    >
                                        <span className="truncate">{field.value || "Select an employee..."}</span>
                                        <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                                    </Button>
                                    </FormControl>
                                </PopoverTrigger>
                                <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                                  <Command>
                                    <CommandInput placeholder="Type to filter..." className="h-10" />
                                    <CommandList>
                                      <CommandEmpty className="py-4 text-xs text-muted-foreground text-center">No staff member found.</CommandEmpty>
                                      <CommandGroup>
                                        {employees.map((emp) => (
                                          <CommandItem 
                                            value={emp.label} 
                                            key={emp.value} 
                                            onSelect={() => {
                                              form.setValue("employee", emp.value, { shouldValidate: true });
                                              setEmployeeOpen(false);
                                            }}
                                            className="py-2.5 px-4 text-xs font-medium"
                                          >
                                            <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", emp.value === field.value ? "opacity-100" : "opacity-0")} />
                                            {emp.label}
                                          </CommandItem>
                                        ))}
                                      </CommandGroup>
                                    </CommandList>
                                  </Command>
                                </PopoverContent>
                            </Popover>
                            <Button type="button" variant="outline" size="icon" onClick={() => setNewEmployeeDialogOpen(true)} className="h-9 w-9 rounded-xl border-slate-200 bg-white hover:bg-slate-50 shadow-sm" title="Add New Employee">
                              <PlusCircle className="h-4 w-4 text-primary" />
                            </Button>
                        </div>
                        <FormMessage />
                    </FormItem>
                )}
                />
            ) : (
                <FormField
                    control={form.control}
                    name="project_id"
                    render={({ field }) => (
                    <FormItem className="space-y-1.5">
                        <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Project Allocation</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                            <SelectTrigger className="h-9 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                            <SelectValue placeholder="Select active project" />
                            </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                            {projects.map((proj) => (
                                <SelectItem key={proj.id} value={proj.id} className="text-xs py-2.5">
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
          <CardHeader className="bg-slate-50/50 px-4 py-2 border-b border-slate-100/50">
            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-primary" />
              Schedule & Condition
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-3 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="checkout_date"
                render={({ field }) => (
                  <FormItem className="flex flex-col space-y-1.5">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Deployment Date</FormLabel>
                    <Popover open={checkoutDateOpen} onOpenChange={setCheckoutDateOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            type="button"
                            variant={"outline"}
                            className={cn("w-full pl-4 h-9 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl shadow-sm text-[11px]", !field.value && "text-muted-foreground")}
                          >
                            {field.value ? format(field.value, "MMM do, yyyy") : <span>Select date</span>}
                            <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false}>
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
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="expected_return_date"
                render={({ field }) => (
                  <FormItem className="flex flex-col space-y-1.5">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Expected Return</FormLabel>
                    <Popover open={returnDateOpen} onOpenChange={setReturnDateOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            type="button"
                            variant={"outline"}
                            className={cn("w-full pl-4 h-9 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl shadow-sm text-[11px]", !field.value && "text-muted-foreground")}
                          >
                            {field.value ? format(field.value, "MMM do, yyyy") : <span>Indefinite</span>}
                            <Clock className="ml-auto h-3.5 w-3.5 opacity-50 text-primary" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false}>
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
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="condition"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Handover Condition</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="h-9 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                        <SelectValue placeholder="Assess asset state" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      <SelectItem value="new" className="text-xs py-2.5">New — Mint condition</SelectItem>
                      <SelectItem value="good" className="text-xs py-2.5">Good — Normal usage</SelectItem>
                      <SelectItem value="fair" className="text-xs py-2.5">Fair — Functional wear</SelectItem>
                      <SelectItem value="damaged" className="text-xs py-2.5">Damaged — Warning</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 px-4 py-2 border-b border-slate-100/50">
            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Building className="h-3.5 w-3.5 text-primary" />
              Location & Logistics
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-3 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="asset_location_id"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Destination Location</FormLabel>
                    <Select onValueChange={handleLocationChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-9 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                            <SelectValue placeholder="Select site" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                          {locations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs py-2.5">{l.name}</SelectItem>)}
                          <SelectItem value="new" className="text-xs py-2.5 text-primary font-bold">+ New Location</SelectItem>
                        </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
               <FormField
                control={form.control}
                name="asset_department_id"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Assigned Department</FormLabel>
                    <Select onValueChange={handleDepartmentChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-9 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                            <SelectValue placeholder="Select business unit" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                            {departments.map(d => <SelectItem key={d.id} value={d.id} className="text-xs py-2.5">{d.name}</SelectItem>)}
                            <SelectItem value="new" className="text-xs py-2.5 text-primary font-bold">+ New Department</SelectItem>
                        </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="floor_id"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Floor Level</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                      <FormControl>
                        <SelectTrigger className="h-9 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                          <SelectValue placeholder="Select floor" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl border-none shadow-2xl">
                        {floors.map(f => <SelectItem key={f.id} value={f.id} className="text-xs py-2.5">{f.name}</SelectItem>)}
                      </SelectContent>
                  </Select>
                </FormItem>
              )}
            />

            {(isNewLocation || isNewDepartment) && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                {isNewLocation && (
                  <div className='p-3 bg-primary/5 border border-primary/10 rounded-xl space-y-2 animate-in slide-in-from-top-2'>
                      <h3 className='font-bold text-[9px] flex items-center gap-2 text-primary uppercase tracking-widest'><MapPin className="h-3.5 w-3.5" /> Register New Site</h3>
                      <div className="grid grid-cols-2 gap-2">
                          <Input placeholder='Code' value={newLocationCode} onChange={e => setNewLocationCode(e.target.value)} className="bg-white rounded-lg h-8 border-slate-200 text-[11px] font-bold" />
                          <Input placeholder='Site Name' value={newLocationName} onChange={e => setNewLocationName(e.target.value)} className="bg-white rounded-lg h-8 border-slate-200 text-[11px] font-bold" />
                      </div>
                      <div className="flex justify-end gap-2">
                          <Button type='button' variant="ghost" size="sm" onClick={() => {setIsNewLocation(false); form.setValue('asset_location_id', '')}} className="rounded-lg h-7 text-[9px] uppercase font-bold">Cancel</Button>
                          <Button type='button' size="sm" onClick={handleAddNewLocation} className="rounded-lg h-7 px-4 text-[9px] shadow-sm uppercase font-bold">Register</Button>
                      </div>
                  </div>
                )}
                {isNewDepartment && (
                  <div className='p-3 bg-primary/5 border border-primary/10 rounded-xl space-y-2 animate-in slide-in-from-top-2'>
                      <h3 className='font-bold text-[9px] flex items-center gap-2 text-primary uppercase tracking-widest'><Building className="h-3.5 w-3.5" /> Register New Department</h3>
                      <div className="grid grid-cols-2 gap-2">
                          <Input placeholder='Code' value={newDepartmentCode} onChange={e => setNewDepartmentCode(e.target.value)} className="bg-white rounded-lg h-8 border-slate-200 text-[11px] font-bold" />
                          <Input placeholder='Dept Name' value={newDepartmentName} onChange={e => setNewDepartmentName(e.target.value)} className="bg-white rounded-lg h-8 border-slate-200 text-[11px] font-bold" />
                      </div>
                      <div className="flex justify-end gap-2">
                          <Button type='button' variant="ghost" size="sm" onClick={() => {setIsNewDepartment(false); form.setValue('asset_department_id', '')}} className="rounded-lg h-7 text-[9px] uppercase font-bold">Cancel</Button>
                          <Button type='button' size="sm" onClick={handleAddNewDepartment} className="rounded-lg h-7 px-4 text-[9px] shadow-sm uppercase font-bold">Register</Button>
                      </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 px-4 py-2 border-b border-slate-100/50">
            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <MessageSquare className="h-3.5 w-3.5 text-primary" />
              Observations & Evidence
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 py-3 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <FormItem className="space-y-1.5">
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Condition Proof</FormLabel>
                <FormControl>
                  <div className="relative group">
                    <Input
                      type="file"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={(e) => setPhotoFile(e.target.files ? e.target.files[0] : null)}
                      disabled={isSubmitting}
                    />
                    <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isSubmitting} className="w-full justify-start font-bold h-9 bg-slate-50/50 border-slate-200 rounded-xl px-4 border-dashed hover:border-solid hover:bg-slate-100 transition-all text-[11px] shadow-sm">
                      <ImageIcon className="mr-2 h-3.5 w-3.5 text-primary" />
                      <span className="truncate">{photoFile ? photoFile.name : 'Log condition photo'}</span>
                    </Button>
                  </div>
                </FormControl>
              </FormItem>

              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Handover Notes</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Add any context..." 
                      className="h-9 min-h-[36px] bg-slate-50/50 border-slate-200 rounded-xl font-medium focus:bg-white transition-colors py-2 text-[11px] shadow-sm" 
                      {...field} 
                      value={field.value ?? ''}
                    />
                  </FormControl>
                </FormItem>
              )} />
            </div>
          </CardContent>
        </Card>
        
        <div className="flex justify-end pt-2">
            <Button type="submit" size="lg" disabled={isSubmitting} className="min-w-[200px] h-11 rounded-xl shadow-xl font-bold text-[11px] uppercase tracking-[0.2em] bg-slate-900 hover:bg-slate-800 transition-all active:scale-95">
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isSubmitting ? 'Archiving...' : 'Complete Checkout'}
            </Button>
        </div>
      </form>
    </Form>
    
    <Dialog open={isNewEmployeeDialogOpen} onOpenChange={setNewEmployeeDialogOpen}>
      <DialogContent className="max-w-3xl max-h-[90vh] rounded-[2rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
        <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Register New Employee</DialogTitle>
          </DialogHeader>
        </div>
        <div className="p-8 overflow-y-auto flex-1">
          <EmployeeForm onFormSubmitted={handleEmployeeCreated} />
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
