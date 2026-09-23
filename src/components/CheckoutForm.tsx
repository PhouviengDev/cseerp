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
  PlusCircle,
  Image as ImageIcon,
  Package,
  ArrowUpRight,
  X,
  CalendarCheck,
  ChevronDown,
  Plus
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState, useRef } from 'react';
import type { SparePart, Location, Department, Employee, PartType, Floor, Project } from '@/types';
import { TransactionType } from '@/types';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { EmployeeForm } from './EmployeeForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { useLanguage } from '@/contexts/LanguageContext';

const formSchema = z.object({
  checkout_to: z.enum(['employee', 'project']).default('employee'),
  employee: z.string().optional(),
  project_id: z.string().optional(),
  checkout_date: z.date({ required_error: 'Checkout date is required.' }),
  expected_return_date: z.date().optional(),
  condition: z.string().optional(),
  notes: z.string().optional(),
  asset_location_id: z.string().optional(),
  location_details: z.string().optional(),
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
  onClose?: () => void;
}

export function CheckoutForm({ part, onCheckout, tableName, onClose }: CheckoutFormProps) {
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const [employees, setEmployees] = useState<{
    label: string;
    value: string;
    id?: string | number;
    department?: string | null;
    position?: string | null;
    name_en?: string | null;
    searchKey?: string;
  }[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [locations, setLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isNewEmployeeDialogOpen, setNewEmployeeDialogOpen] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [employeeOpen, setEmployeeOpen] = useState(false);
  const [checkoutDateOpen, setCheckoutDateOpen] = useState(false);
  const [returnDateOpen, setReturnDateOpen] = useState(false);
  const [conditionPopoverOpen, setConditionPopoverOpen] = useState(false);

  // New Location Dialog & Combobox States
  const [isNewLocationDialogOpen, setIsNewLocationDialogOpen] = useState(false);
  const [locationPopoverOpen, setLocationPopoverOpen] = useState(false);
  const [locationSearch, setLocationSearch] = useState('');
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationCode, setNewLocationCode] = useState('');
  const [isSavingLocation, setIsSavingLocation] = useState(false);

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      checkout_to: 'employee',
      checkout_date: new Date(),
      condition: 'Good',
      asset_location_id: part.location_id || '',
      location_details: part.location_details || '',
      asset_department_id: part.department_id || '',
      floor_id: part.floor_id || '',
    },
  });
  
  const checkoutTo = form.watch('checkout_to');

  useEffect(() => {
    async function fetchData() {
        setLoadingEmployees(true);
        try {
          const res = await fetch('/api/employees');
          if (res.ok) {
            const data = await res.json();
            if (data.employees && data.employees.length > 0) {
              setEmployees(data.employees);
            } else {
              const { data: employeesData } = await supabase.from('employees').select('name');
              setEmployees(employeesData?.map(e => ({ label: e.name, value: e.name })) || []);
            }
          } else {
            const { data: employeesData } = await supabase.from('employees').select('name');
            setEmployees(employeesData?.map(e => ({ label: e.name, value: e.name })) || []);
          }
        } catch {
          const { data: employeesData } = await supabase.from('employees').select('name');
          setEmployees(employeesData?.map(e => ({ label: e.name, value: e.name })) || []);
        } finally {
          setLoadingEmployees(false);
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
  }, [toast]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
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
        title: language === 'lo' ? "ຂໍ້ຜິດພາດ" : "Checkout Error",
        description: language === 'lo' ? "ກະລຸນາເລືອກພະນັກງານ ຫຼື ໂຄງການທີ່ຖືກຕ້ອງ." : "A valid employee or project must be selected.",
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
        location_details: values.location_details || part.location_details,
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

      toast({ 
        title: language === 'lo' ? "ມອບໝາຍສຳເລັດແລ້ວ!" : "Checkout Successful", 
        description: `${part.item_name} ${language === 'lo' ? 'ຖືກມອບໝາຍໃຫ້ແລ້ວ' : 'has been deployed.'}` 
      });
      onCheckout();
      if (onClose) onClose();
    } catch (error) {
      toast({ title: "Database Error", description: (error as Error).message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleEmployeeCreated = (newEmployee: Employee) => {
    setEmployees(currentEmployees => [...currentEmployees, { label: newEmployee.name, value: newEmployee.name }]);
    form.setValue('employee', newEmployee.name, { shouldValidate: true });
    setNewEmployeeDialogOpen(false);
  };

  const getNextLocationCode = (currentLocations: Location[]) => {
    const numericCodes = currentLocations
      .map(l => parseInt(l.code?.trim() || '', 10))
      .filter(n => !isNaN(n) && n > 0);
    const next = numericCodes.length > 0 ? Math.max(...numericCodes) + 1 : (currentLocations.length + 1);
    return String(next).padStart(2, '0');
  };

  const openNewLocationDialog = (initialName: string = '') => {
    setNewLocationName(initialName);
    setNewLocationCode(getNextLocationCode(locations));
    setIsNewLocationDialogOpen(true);
  };

  const handleCreateLocation = async () => {
    const trimmedName = newLocationName.trim();
    if (!trimmedName) {
      toast({
        title: language === 'lo' ? 'ກະລຸນາໃສ່ຊື່ສະຖານທີ່' : 'Location name is required',
        variant: 'destructive',
      });
      return;
    }

    setIsSavingLocation(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const code = (newLocationCode.trim() || getNextLocationCode(locations)).slice(0, 20);

      const { data: newLoc, error } = await supabase
        .from('locations')
        .insert({
          name: trimmedName,
          code,
          user_id: user?.id,
        })
        .select()
        .single();

      if (error) throw error;

      if (newLoc) {
        setLocations(prev => [...prev, newLoc].sort((a, b) => a.name.localeCompare(b.name)));
        form.setValue('asset_location_id', newLoc.id, { shouldValidate: true });
        setIsNewLocationDialogOpen(false);
        setNewLocationName('');
        setNewLocationCode('');
        toast({
          title: language === 'lo' ? 'ສ້າງສະຖານທີ່ສຳເລັດແລ້ວ' : 'Location created successfully',
          description: `${newLoc.name} (${newLoc.code})`,
        });
      }
    } catch (err: any) {
      toast({
        title: language === 'lo' ? 'ເກີດຂໍ້ຜິດພາດໃນການສ້າງສະຖານທີ່' : 'Error creating location',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setIsSavingLocation(false);
    }
  };

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col min-h-0">
          
          {/* Top Header Bar matching All Assets styling */}
          <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 bg-white/80 backdrop-blur-md border-b border-white/80 shrink-0 sticky top-0 z-30 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)]">
            <div className="flex items-center gap-3.5">
              <div className="size-10 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-inner shrink-0">
                <ArrowUpRight className="size-5 stroke-[2.5]" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900 tracking-tight leading-tight">
                  {language === 'lo' ? 'ມອບໝາຍຊັບສິນ' : t('Deploy Asset')}
                </h2>
                <p className="text-[11px] text-slate-400 font-medium">
                  {language === 'lo' ? 'ກຳນົດຜູ້ຮັບຜິດຊອບ, ໂຄງການ, ວັນທີ ແລະ ສະຖານທີ່ມອບໝາຍ' : t('Assign asset to an employee or allocate to a project')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-semibold shadow-2xs">
                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>{language === 'lo' ? 'ພ້ອມໃຊ້ງານ' : 'Ready to Deploy'}</span>
              </div>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="size-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-white/80 border border-transparent hover:border-slate-200/60 transition-colors shadow-2xs"
                  title={language === 'lo' ? 'ປິດ' : 'Close'}
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Form Content */}
          <div className="px-3 sm:px-4 pt-2.5 pb-4 space-y-2 bg-[#F5F2ED] overflow-y-auto flex-1">
            
            {/* ASSET SUMMARY CARD */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-3.5 py-2 sm:px-4 sm:py-2.5 flex items-center justify-between gap-3.5">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white border border-slate-200/80 shadow-2xs flex items-center justify-center p-1 overflow-hidden shrink-0">
                  {part.image_url ? (
                    <img src={part.image_url} alt="" className="w-full h-full object-contain" />
                  ) : (
                    <Package className="size-6 text-slate-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-mono text-xs font-semibold tracking-tight text-slate-700 bg-slate-100/90 px-2 py-0.5 rounded-md border border-slate-200/60 shadow-2xs">
                      {part.item_code}
                    </span>
                    {part.groups?.name && (
                      <span className="text-xs font-medium text-slate-500 truncate">
                        {part.groups.name}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base tracking-tight truncate">
                    {part.item_name}
                  </h3>
                </div>
              </div>
              {part.locations?.name && (
                <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-50 border border-slate-200/60 text-xs font-semibold text-slate-600 shrink-0 shadow-2xs">
                  <MapPin className="size-3.5 text-primary" />
                  <span>{part.locations.name}</span>
                </div>
              )}
            </div>

            {/* SECTION 1: DEPLOYMENT DESTINATION */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 sm:p-3.5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="size-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                    {checkoutTo === 'employee' ? <User className="size-4 stroke-[2]" /> : <Briefcase className="size-4 stroke-[2]" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                      {language === 'lo' ? 'ເປົ້າໝາຍການມອບໝາຍ' : 'Deployment Destination'}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-normal mt-0.5">
                      {checkoutTo === 'employee' 
                        ? (language === 'lo' ? 'ມອບໝາຍໃຫ້ບຸກຄົນ / ພະນັກງານ' : 'Assign to individual employee') 
                        : (language === 'lo' ? 'ຈັດສັນໃຫ້ໂຄງການ' : 'Allocate to active project')}
                    </p>
                  </div>
                </div>

                {/* Segmented Switcher */}
                <div className="inline-flex p-0.5 bg-slate-100/80 rounded-xl border border-slate-200/50 shrink-0">
                  <button
                    type="button"
                    onClick={() => form.setValue('checkout_to', 'employee', { shouldValidate: true })}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all",
                      checkoutTo === 'employee'
                        ? "bg-white text-primary shadow-xs font-bold"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <User className="size-3.5" />
                    <span>{language === 'lo' ? 'ພະນັກງານ' : 'Employee'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => form.setValue('checkout_to', 'project', { shouldValidate: true })}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all",
                      checkoutTo === 'project'
                        ? "bg-white text-primary shadow-xs font-bold"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <Briefcase className="size-3.5" />
                    <span>{language === 'lo' ? 'ໂຄງການ' : 'Project'}</span>
                  </button>
                </div>
              </div>

              {/* Entity Selector Field */}
              {checkoutTo === 'employee' ? (
                <FormField
                  control={form.control}
                  name="employee"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        <span>{language === 'lo' ? 'ຄົ້ນຫາພະນັກງານ' : 'Search Employee'}</span> <span className="text-red-500 font-bold ml-0.5">*</span>
                      </FormLabel>
                      <Popover open={employeeOpen} onOpenChange={setEmployeeOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              type="button"
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between bg-white border border-slate-200/80 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-medium px-3.5 text-xs h-10 shadow-2xs transition-all",
                                !field.value && "text-slate-400 font-normal"
                              )}
                            >
                              <span className="truncate">{field.value || (language === 'lo' ? 'ເລືອກພະນັກງານ...' : 'Select an employee...')}</span>
                              <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                          <Command>
                            <CommandInput placeholder={language === 'lo' ? 'ພິມເພື່ອຄົ້ນຫາພະນັກງານ...' : 'Type to search staff...'} className="h-10 text-xs" />
                            <CommandList>
                              {loadingEmployees ? (
                                <div className="py-6 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                  <span>{language === 'lo' ? 'ກຳລັງໂຫລດ...' : 'Loading employees...'}</span>
                                </div>
                              ) : (
                                <>
                                  <CommandEmpty className="py-4 text-xs text-center text-slate-400">
                                    {language === 'lo' ? 'ບໍ່ພົບລາຍຊື່ພະນັກງານ' : 'No employee found.'}
                                  </CommandEmpty>
                                  <CommandGroup>
                                    {employees.map((emp) => (
                                      <CommandItem
                                        key={emp.id || emp.value}
                                        value={`${emp.label} ${emp.searchKey || ''} ${emp.value}`}
                                        onSelect={() => {
                                          form.setValue("employee", emp.value, { shouldValidate: true });
                                          setEmployeeOpen(false);
                                        }}
                                        className="py-2.5 px-3 text-xs font-medium cursor-pointer flex items-center justify-between hover:bg-slate-50"
                                      >
                                        <div className="flex items-center gap-2 truncate flex-1 min-w-0">
                                          <Check className={cn("h-3.5 w-3.5 text-primary shrink-0", emp.value === field.value ? "opacity-100" : "opacity-0")} />
                                          <div className="flex flex-col min-w-0 truncate">
                                            <span className="truncate font-semibold text-slate-800">{emp.label}</span>
                                            {emp.name_en && (
                                              <span className="text-[10px] text-slate-400 font-normal truncate">{emp.name_en}</span>
                                            )}
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0 ml-2">
                                          {emp.position && (
                                            <span className="text-[10px] font-medium text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded-md">
                                              {emp.position}
                                            </span>
                                          )}
                                          {emp.department && (
                                            <span className="text-[10px] text-slate-500 font-normal bg-slate-100 px-1.5 py-0.5 rounded-md hidden sm:inline truncate max-w-[120px]">
                                              {emp.department}
                                            </span>
                                          )}
                                        </div>
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                </>
                              )}
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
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
                      <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                        <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                        <span>{language === 'lo' ? 'ເລືອກໂຄງການ' : 'Target Project'}</span> <span className="text-red-500 font-bold ml-0.5">*</span>
                      </FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-10 bg-white border border-slate-200/80 rounded-xl font-medium px-3.5 text-xs shadow-2xs">
                            <SelectValue placeholder={language === 'lo' ? 'ເລືອກໂຄງການ...' : 'Select active project...'} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-2xl border border-slate-100 shadow-2xl">
                          {projects.map((proj) => (
                            <SelectItem key={proj.id} value={proj.id} className="text-xs py-2">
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
            </div>

            {/* SECTION 2: SCHEDULE & CONDITION */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 sm:p-3.5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
                <div className="size-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                  <CalendarCheck className="size-4 stroke-[2]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                    {language === 'lo' ? 'ກຳນົດເວລາ & ສະພາບຊັບສິນ' : 'Schedule & Condition'}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-normal mt-0.5">
                    {language === 'lo' ? 'ກຳນົດວັນທີມອບ, ວັນທີສົ່ງຄືນ ແລະ ສະພາບເລີ່ມຕົ້ນ' : 'Deployment dates and handover physical state'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="checkout_date"
                  render={({ field }) => (
                    <FormItem className="flex flex-col space-y-1.5">
                      <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                        <CalendarIcon className="h-3.5 w-3.5 text-slate-400" />
                        <span>{language === 'lo' ? 'ວັນທີມອບ' : 'Deployment Date'}</span> <span className="text-red-500 font-bold ml-0.5">*</span>
                      </FormLabel>
                      <Popover open={checkoutDateOpen} onOpenChange={setCheckoutDateOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              type="button"
                              variant={"outline"}
                              className={cn(
                                "w-full justify-between h-10 px-3.5 text-left font-medium bg-white border border-slate-200/80 rounded-xl shadow-2xs text-xs",
                                !field.value && "text-slate-400 font-normal"
                              )}
                            >
                              <span>{field.value ? format(field.value, "dd/MM/yyyy") : (language === 'lo' ? 'ເລືອກວັນທີ' : 'Select date')}</span>
                              <CalendarIcon className="ml-2 h-3.5 w-3.5 text-primary opacity-70" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false}>
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={(date) => {
                              if (date) field.onChange(date);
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
                    <FormItem className="flex flex-col space-y-1.5">
                      <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span>{language === 'lo' ? 'ວັນທີສົ່ງຄືນໂດຍປະມານ' : 'Expected Return'}</span>
                      </FormLabel>
                      <Popover open={returnDateOpen} onOpenChange={setReturnDateOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              type="button"
                              variant={"outline"}
                              className={cn(
                                "w-full justify-between h-10 px-3.5 text-left font-medium bg-white border border-slate-200/80 rounded-xl shadow-2xs text-xs",
                                !field.value && "text-slate-400 font-normal"
                              )}
                            >
                              <span>{field.value ? format(field.value, "dd/MM/yyyy") : (language === 'lo' ? 'ບໍ່ມີກຳນົດ (Indefinite)' : 'Indefinite')}</span>
                              <Clock className="ml-2 h-3.5 w-3.5 text-slate-400 opacity-70" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" align="start" portal={false}>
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

              {/* Handover Condition with the 3 Standardized Statuses */}
              <FormField
                control={form.control}
                name="condition"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-slate-400" />
                      <span>{language === 'lo' ? 'ສະພາບຕອນມອບ' : 'Handover Condition'}</span>
                    </FormLabel>
                    <Popover open={conditionPopoverOpen} onOpenChange={setConditionPopoverOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button 
                            type="button"
                            variant="outline" 
                            role="combobox" 
                            className={cn(
                              "w-full justify-between bg-white border border-slate-200/80 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-medium px-3.5 text-xs h-10 shadow-2xs transition-all",
                              !field.value && "text-slate-400 font-normal"
                            )}
                          >
                            <span className="truncate">
                              {field.value ? (
                                <span className="flex items-center gap-2">
                                  <span className={cn(
                                    "size-2 rounded-full inline-block",
                                    field.value === 'Good' ? "bg-emerald-500" : field.value === 'Old' ? "bg-amber-500" : "bg-rose-500"
                                  )} />
                                  <span>{field.value}</span>
                                  {language === 'lo' && (
                                    <span className="text-[11px] font-normal text-slate-400">
                                      ({field.value === 'Good' ? 'ດີ' : field.value === 'Old' ? 'ເກົ່າ' : 'ເພ'})
                                    </span>
                                  )}
                                </span>
                              ) : (
                                language === 'lo' ? 'ເລືອກສະພາບຊັບສິນ' : 'Assess asset state'
                              )}
                            </span>
                            <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-1.5 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                        <div className="space-y-1">
                          {[
                            { name: 'Good', lo: 'ດີ', desc: 'ສະພາບດີ / ພ້ອມໃຊ້ງານ', color: 'bg-emerald-500' },
                            { name: 'Old', lo: 'ເກົ່າ', desc: 'ສະພາບເກົ່າ / ຜ່ານການນໍາໃຊ້', color: 'bg-amber-500' },
                            { name: 'Broken', lo: 'ເພ', desc: 'ຊໍາລຸດ / ເພເສຍຫາຍ', color: 'bg-rose-500' },
                          ].map(c => (
                            <div
                              key={c.name}
                              onClick={() => {
                                field.onChange(c.name);
                                setConditionPopoverOpen(false);
                              }}
                              className={cn(
                                "flex items-center justify-between py-2 px-3 rounded-xl cursor-pointer transition-colors hover:bg-slate-50",
                                field.value === c.name ? "bg-primary/10 text-primary font-bold" : "text-slate-700"
                              )}
                            >
                              <div className="flex items-center gap-2.5">
                                <span className={cn("size-2.5 rounded-full shrink-0", c.color)} />
                                <div className="flex flex-col">
                                  <span className="text-xs font-semibold leading-tight">
                                    {c.name} {language === 'lo' && <span className="font-normal text-slate-500">({c.lo})</span>}
                                  </span>
                                  {language === 'lo' && (
                                    <span className="text-[10px] text-slate-400 font-normal leading-tight mt-0.5">{c.desc}</span>
                                  )}
                                </div>
                              </div>
                              {field.value === c.name && (
                                <Check className="h-4 w-4 text-primary shrink-0" />
                              )}
                            </div>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </FormItem>
                )}
              />
            </div>

            {/* SECTION 3: LOCATION & LOGISTICS */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 sm:p-3.5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
                <div className="size-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                  <Building className="size-4 stroke-[2]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                    {language === 'lo' ? 'ສະຖານທີ່ & ພາກສ່ວນຮັບຜິດຊອບ' : 'Location & Logistics'}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-normal mt-0.5">
                    {language === 'lo' ? 'ກຳນົດສະຖານທີ່ສາຂາ, ພະແນກ ແລະ ຊັ້ນທີ່ຈັດວາງ' : 'Destination site, business unit and floor details'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="asset_location_id"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="flex items-center justify-between mb-1">
                        <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          <span>{language === 'lo' ? 'ສະຖານທີ່/ສາຂາ' : 'Destination Location'}</span>
                        </FormLabel>
                        <button
                          type="button"
                          onClick={() => openNewLocationDialog('')}
                          className="text-xs font-bold text-primary hover:text-primary/80 flex items-center gap-1 transition-colors hover:underline cursor-pointer"
                        >
                          <Plus className="size-3 stroke-[2.5]" />
                          <span>{language === 'lo' ? '+ ສ້າງໃໝ່' : '+ Create New'}</span>
                        </button>
                      </div>

                      <Popover open={locationPopoverOpen} onOpenChange={(open) => {
                        setLocationPopoverOpen(open);
                        if (!open) setLocationSearch('');
                      }}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              type="button"
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between bg-white border border-slate-200/80 hover:border-slate-300 hover:bg-slate-50 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl font-medium px-3.5 text-xs h-10 shadow-2xs transition-all",
                                !field.value && "text-slate-400 font-normal"
                              )}
                            >
                              <span className="truncate">
                                {field.value
                                  ? locations.find(l => l.id === field.value)?.name
                                  : (language === 'lo' ? 'ເລືອກສະຖານທີ່...' : 'Select site')}
                              </span>
                              <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" portal={false}>
                          <Command>
                            <CommandInput
                              placeholder={language === 'lo' ? 'ຄົ້ນຫາສະຖານທີ່...' : 'Search location...'}
                              className="h-10 text-xs"
                              value={locationSearch}
                              onValueChange={setLocationSearch}
                            />
                            <CommandList>
                              <div className="p-1.5 border-b border-slate-100 bg-slate-50/50">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLocationPopoverOpen(false);
                                    openNewLocationDialog(locationSearch.trim());
                                  }}
                                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold text-white bg-primary hover:bg-primary/90 rounded-xl shadow-xs transition-all cursor-pointer"
                                >
                                  <Plus className="size-3 stroke-[2.5]" />
                                  <span>{language === 'lo' ? '+ ສ້າງສະຖານທີ່ໃໝ່' : '+ Create New Location'}</span>
                                </button>
                              </div>
                              <CommandEmpty className="py-4 px-4 text-xs text-muted-foreground flex flex-col items-center gap-2">
                                <span>{language === 'lo' ? 'ບໍ່ພົບສະຖານທີ່' : 'No location found.'}</span>
                                {locationSearch.trim() && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="text-xs font-bold text-primary border-primary/20 hover:bg-primary/5 rounded-xl h-8"
                                    onClick={() => {
                                      setLocationPopoverOpen(false);
                                      openNewLocationDialog(locationSearch.trim());
                                    }}
                                  >
                                    <Plus className="size-3 mr-1" />
                                    {language === 'lo' ? `ສ້າງ "${locationSearch.trim()}"` : `Create "${locationSearch.trim()}"`}
                                  </Button>
                                )}
                              </CommandEmpty>
                              <CommandGroup>
                                {locations.map(l => (
                                  <CommandItem
                                    key={l.id}
                                    value={l.name}
                                    onSelect={() => {
                                      field.onChange(l.id);
                                      setLocationPopoverOpen(false);
                                    }}
                                    className="py-2.5 px-3.5 text-xs font-medium cursor-pointer"
                                  >
                                    <Check className={cn("mr-2 h-3.5 w-3.5 text-primary", l.id === field.value ? "opacity-100" : "opacity-0")} />
                                    <span>{l.name}</span>
                                    {l.code && <span className="ml-2 text-[10px] text-slate-400 font-mono">({l.code})</span>}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="asset_department_id"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                        <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                        <span>{language === 'lo' ? 'ພະແນກ' : 'Assigned Department'}</span>
                      </FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-10 bg-white border border-slate-200/80 rounded-xl font-medium px-3.5 text-xs shadow-2xs">
                            <SelectValue placeholder={language === 'lo' ? 'ເລືອກພະແນກ...' : 'Select business unit'} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="rounded-2xl border border-slate-100 shadow-2xl">
                          {departments.map(d => <SelectItem key={d.id} value={d.id} className="text-xs py-2">{d.name}</SelectItem>)}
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
                    <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-slate-400" />
                      <span>{language === 'lo' ? 'ຊັ້ນ' : 'Floor Level'}</span>
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ''}>
                      <FormControl>
                        <SelectTrigger className="h-10 bg-white border border-slate-200/80 rounded-xl font-medium px-3.5 text-xs shadow-2xs">
                          <SelectValue placeholder={language === 'lo' ? 'ເລືອກຊັ້ນ...' : 'Select floor'} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-2xl border border-slate-100 shadow-2xl">
                        {floors.map(f => <SelectItem key={f.id} value={f.id} className="text-xs py-2">{f.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="location_details"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span>{language === 'lo' ? 'ລາຍລະອຽດສະຖານທີ່' : 'Location Details'}</span>
                    </FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder={language === 'lo' ? 'ຕົວຢ່າງ: ຫ້ອງ 402, ໂຕະ B-12, ຕູ້ Rack 4...' : 'e.g. Room 402, Desk B-12, Server Rack 4'} 
                        className="min-h-[70px] bg-white border border-slate-200/80 rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary/20 transition-colors py-2 px-3.5 text-xs shadow-2xs" 
                        {...field} 
                        value={field.value ?? ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* SECTION 4: OBSERVATIONS & EVIDENCE */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 sm:p-3.5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
                <div className="size-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                  <MessageSquare className="size-4 stroke-[2]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight leading-tight">
                    {language === 'lo' ? 'ຮູບພາບຫຼັກຖານ & ໝາຍເຫດ' : 'Observations & Evidence'}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-normal mt-0.5">
                    {language === 'lo' ? 'ອັບໂຫລດຮູບສະພາບຕອນມອບ ແລະ ບັນທຶກຂໍ້ຄວາມ' : 'Attach condition photos and handover remarks'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-slate-400" />
                    <span>{language === 'lo' ? 'ຮູບພາບສະພາບຊັບສິນ' : 'Condition Proof'}</span>
                  </FormLabel>
                  <FormControl>
                    <div>
                      <input
                        type="file"
                        className="hidden"
                        ref={fileInputRef}
                        accept="image/*"
                        onChange={handlePhotoSelect}
                        disabled={isSubmitting}
                      />
                      {photoPreview ? (
                        <div className="w-full h-10 px-2.5 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between gap-2 overflow-hidden shadow-2xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="relative size-7 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-slate-100 shadow-2xs">
                              <img src={photoPreview} alt="" className="size-full object-cover" />
                            </div>
                            <div className="min-w-0 text-left">
                              <span className="text-xs font-bold text-slate-800 truncate block max-w-[120px] sm:max-w-[170px]">
                                {photoFile?.name || (language === 'lo' ? 'ຮູບສະພາບຊັບສິນ' : 'Condition Photo')}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button 
                              type="button" 
                              size="sm" 
                              variant="outline" 
                              onClick={() => fileInputRef.current?.click()} 
                              className="h-7 px-2 rounded-lg text-[10px] font-bold text-slate-700 bg-white border-slate-200 hover:bg-slate-50 shadow-none"
                            >
                              {language === 'lo' ? 'ປ່ຽນ' : 'Change'}
                            </Button>
                            <Button 
                              type="button" 
                              size="sm" 
                              variant="ghost" 
                              onClick={() => { setPhotoFile(null); setPhotoPreview(null); }} 
                              className="size-7 p-0 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                              title={language === 'lo' ? 'ລຶບຮູບ' : 'Remove'}
                            >
                              <X className="size-3" />
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isSubmitting}
                          className="w-full h-10 border border-dashed border-primary/30 hover:border-primary bg-primary/5 hover:bg-primary/10 rounded-xl flex items-center justify-between px-3 text-slate-500 transition-all cursor-pointer group shadow-2xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="size-6 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0 group-hover:scale-105 transition-transform">
                              <ImageIcon className="size-3" />
                            </div>
                            <div className="text-left truncate">
                              <span className="text-xs font-medium text-slate-700 block truncate group-hover:text-primary transition-colors">
                                {language === 'lo' ? 'ກົດເພື່ອອັບໂຫລດຮູບພາບ' : 'Click to attach photo'}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] text-slate-400 hidden sm:inline">JPG, PNG &le; 10MB</span>
                            <span className="text-[10px] font-bold text-primary bg-white border border-primary/20 px-2 py-0.5 rounded-lg shadow-2xs group-hover:bg-primary group-hover:text-white transition-all">
                              {language === 'lo' ? 'ເລືອກຟາຍ' : 'Browse'}
                            </span>
                          </div>
                        </button>
                      )}
                    </div>
                  </FormControl>
                </FormItem>

                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
                      <span>{language === 'lo' ? 'ໝາຍເຫດການມອບໝາຍ' : 'Handover Notes'}</span>
                    </FormLabel>
                    <FormControl>
                      <Input 
                        placeholder={language === 'lo' ? 'ເພີ່ມຂໍ້ຄວາມ ຫຼື ຄໍາແນະນໍາ...' : 'Add any context or remarks...'} 
                        className="h-10 bg-white border border-slate-200/80 rounded-xl font-medium px-3.5 text-xs shadow-2xs focus-visible:ring-2 focus-visible:ring-primary/20" 
                        {...field} 
                        value={field.value ?? ''}
                      />
                    </FormControl>
                  </FormItem>
                )} />
              </div>
            </div>

            {/* FOOTER ACTIONS */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 pb-3">
              {onClose ? (
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={onClose} 
                  className="w-full sm:w-auto h-10 px-5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 font-semibold text-sm text-slate-700 shadow-2xs transition-all active:scale-95"
                >
                  {language === 'lo' ? 'ຍົກເລີກ' : 'Cancel'}
                </Button>
              ) : <div />}

              <Button 
                type="submit" 
                disabled={isSubmitting} 
                className="w-full sm:w-auto h-10 px-6 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold text-sm shadow-sm shadow-primary/25 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{language === 'lo' ? 'ກຳລັງບັນທຶກ...' : 'Deploying...'}</span>
                  </>
                ) : (
                  <>
                    <ArrowUpRight className="h-4 w-4 stroke-[2.5]" />
                    <span>{language === 'lo' ? 'ຢືນຢັນການມອບຊັບສິນ' : 'Complete Checkout'}</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </Form>
      
      {/* REGISTER NEW EMPLOYEE DIALOG */}
      <Dialog open={isNewEmployeeDialogOpen} onOpenChange={setNewEmployeeDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] rounded-[2rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
          <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-xl font-black text-slate-900">
                {language === 'lo' ? 'ລົງທະບຽນພະນັກງານໃໝ່' : 'Register New Employee'}
              </DialogTitle>
            </DialogHeader>
          </div>
          <div className="p-8 overflow-y-auto flex-1">
            <EmployeeForm onFormSubmitted={handleEmployeeCreated} />
          </div>
        </DialogContent>
      </Dialog>

      {/* CREATE NEW LOCATION DIALOG */}
      <Dialog open={isNewLocationDialogOpen} onOpenChange={setIsNewLocationDialogOpen}>
        <DialogContent className="max-w-md rounded-3xl border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-5 text-white flex items-center gap-3">
            <div className="size-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-white shrink-0 shadow-inner">
              <MapPin className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-white leading-tight">
                {language === 'lo' ? 'ສ້າງສະຖານທີ່ / ສາຂາໃໝ່' : 'Create New Location'}
              </DialogTitle>
              <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                {language === 'lo' ? 'ເພີ່ມສະຖານທີ່ປາຍທາງສຳລັບການມອບໝາຍຊັບສິນ' : 'Add a destination site for asset deployment'}
              </p>
            </div>
          </div>

          <div className="p-6 space-y-4 bg-white">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <span>{language === 'lo' ? 'ຊື່ສະຖານທີ່ / ສາຂາ' : 'Location Name'}</span>
                <span className="text-red-500">*</span>
              </label>
              <Input
                value={newLocationName}
                onChange={(e) => setNewLocationName(e.target.value)}
                placeholder={language === 'lo' ? 'ຕົວຢ່າງ: ສຳນັກງານໃຫຍ່, ສາຂາ ເຊກອງ...' : 'e.g. Headquarters, Branch Sekong...'}
                className="h-11 rounded-xl bg-white border-slate-200 font-semibold px-4 text-xs shadow-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <span>{language === 'lo' ? 'ລະຫັດສະຖານທີ່' : 'Location Code'}</span>
                  <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                    {language === 'lo' ? 'ເລກອັດຕະໂນມັດ' : 'Auto Number'}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setNewLocationCode(getNextLocationCode(locations))}
                  className="text-[10px] font-bold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  {language === 'lo' ? 'ສ້າງເລກໃໝ່' : 'Regenerate'}
                </button>
              </div>
              <Input
                value={newLocationCode}
                onChange={(e) => setNewLocationCode(e.target.value)}
                placeholder="01"
                className="h-11 rounded-xl bg-slate-50/70 border-slate-200 font-mono font-bold px-4 text-xs text-blue-700 shadow-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsNewLocationDialogOpen(false)}
                disabled={isSavingLocation}
                className="h-10 px-4 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 border-slate-200"
              >
                {language === 'lo' ? 'ຍົກເລີກ' : 'Cancel'}
              </Button>
              <Button
                type="button"
                onClick={handleCreateLocation}
                disabled={isSavingLocation || !newLocationName.trim()}
                className="h-10 px-5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm"
              >
                {isSavingLocation ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin mr-1.5" />
                    <span>{language === 'lo' ? 'ກຳລັງບັນທຶກ...' : 'Saving...'}</span>
                  </>
                ) : (
                  <>
                    <Plus className="size-3.5 mr-1.5 stroke-[2.5]" />
                    <span>{language === 'lo' ? 'ບັນທຶກສະຖານທີ່' : 'Save Location'}</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
