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
  Loader2, 
  Upload, 
  CheckCircle2, 
  Package, 
  MessageSquare, 
  Save, 
  ImageIcon, 
  ArrowDownLeft, 
  Building, 
  Layers, 
  CalendarCheck, 
  ShieldCheck, 
  X,
  Check
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState, useRef } from 'react';
import type { SparePart, Location, Department, PartType, Floor } from '@/types';
import { TransactionType } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';

const formSchema = z.object({
  checkin_date: z.date({ required_error: 'Checkin date is required.' }),
  status: z.string().min(1, 'Status is required.'),
  condition: z.string().optional(),
  notes: z.string().optional(),
  asset_location_id: z.string().min(1, 'Asset location is required'),
  asset_department_id: z.string().optional(),
  floor_id: z.string().optional(),
});

type CheckinFormValues = z.infer<typeof formSchema>;

interface CheckinFormProps {
  part: SparePart;
  onCheckin: () => void;
  tableName: PartType;
  onClose?: () => void;
}

export function CheckinForm({ part, onCheckin, tableName, onClose }: CheckinFormProps) {
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const [locations, setLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<CheckinFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      checkin_date: new Date(),
      status: 'Ready to Deploy',
      condition: part.condition || 'Good',
      asset_location_id: part.location_id || '',
      asset_department_id: part.department_id || '',
      floor_id: part.floor_id || '',
      notes: '',
    },
  });

  useEffect(() => {
    async function fetchData() {
      const { data: locationsData, error: locError } = await supabase.from('locations').select('*');
      if (locError) toast({ title: 'Error fetching locations', description: locError.message, variant: 'destructive'});
      else setLocations(locationsData || []);
      
      const { data: departmentsData, error: deptError } = await supabase.from('departments').select('*');
      if (deptError) toast({ title: 'Error fetching departments', description: deptError.message, variant: 'destructive'});
      else setDepartments(departmentsData || []);

      const { data: floorsData, error: floorError } = await supabase.from('floors').select('*');
      if (floorError) toast({ title: 'Error fetching floors', description: floorError.message, variant: 'destructive' });
      else setFloors(floorsData || []);
    }
    fetchData();
  }, [toast]);

  async function onSubmit(values: CheckinFormValues) {
    setIsSubmitting(true);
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
      
      const { error } = await (supabase
        .from(tableName) as any)
        .update({
          owner: null,
          status: values.status,
          location_id: values.asset_location_id,
          department_id: values.asset_department_id || null,
          floor_id: values.floor_id || null,
          notes: values.notes,
          condition: values.condition || null,
        })
        .eq('id', part.id);

      if (error) throw error;
      
      const departmentName = departments.find(d => d.id === values.asset_department_id)?.name;
      const floorName = floors.find(f => f.id === values.floor_id)?.name;

      const { error: transactionError } = await (supabase.from('transactions') as any).insert({
        transaction_type: TransactionType.Receive,
        part_type: tableName,
        item_code: part.item_code,
        item_name: part.item_name,
        image_url: part.image_url,
        received_quantity: 1,
        received_by: user.email,
        requested_by: part.owner,
        receiving_datetime: values.checkin_date.toISOString(),
        remarks: values.notes,
        condition: values.condition,
        location_id: values.asset_location_id,
        location_name: locations.find(l => l.id === values.asset_location_id)?.name,
        department_name: departmentName,
        floor_name: floorName,
        photo_url: photoUrl,
      });

      if (transactionError) throw transactionError;

      toast({
        title: language === 'lo' ? "ຮັບຊັບສິນຄືນສຳເລັດແລ້ວ" : "Check-in Successful",
        description: language === 'lo' 
          ? `${part.item_name} ໄດ້ຮັບການບັນທຶກຄືນເຂົ້າສາງແລ້ວ.` 
          : `${part.item_name} has been checked in and is now "${values.status}".`,
      });
      onCheckin();
      if (onClose) onClose();

    } catch (error) {
      toast({
        title: language === 'lo' ? "ເກີດຂໍ້ຜິດພາດ" : "Database Error",
        description: (error as Error).message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col min-h-0">
        
        {/* Top Header Bar matching Modern ERP Aesthetic */}
        <div className="flex items-center justify-between px-6 sm:px-7 py-4 sm:py-5 bg-white border-b border-slate-100 shrink-0 sticky top-0 z-30 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div className="flex items-center gap-3.5">
            <div className="size-11 rounded-2xl bg-blue-50/90 border border-blue-100 flex items-center justify-center text-blue-600 shadow-sm shrink-0">
              <ArrowDownLeft className="size-6 stroke-[1.8]" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                {language === 'lo' ? 'ຮັບຊັບສິນຄືນ' : t('Return Asset')}
              </h2>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                {language === 'lo' ? 'ດຳເນີນການຮັບຊັບສິນຄືນເຂົ້າສາງ ແລະ ບັນທຶກສະພາບ' : t('Process asset return to inventory and log condition')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/70 text-xs font-semibold">
              <span className="size-2 rounded-full bg-amber-500 animate-pulse" />
              <span>{language === 'lo' ? 'ກຳລັງຖືກນຳໃຊ້' : 'Currently Deployed'}</span>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="size-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                title={language === 'lo' ? 'ປິດ' : 'Close'}
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Form Content */}
        <div className="p-3 sm:p-3.5 space-y-2.5 sm:space-y-3 bg-[#F8FAFC] overflow-y-auto flex-1">
          
          {/* ASSET & DEPLOYMENT SUMMARY CARD */}
          <div className="bg-gradient-to-r from-blue-50/80 via-indigo-50/40 to-slate-50 border border-blue-100/90 rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-2xs">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="size-14 rounded-xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-center overflow-hidden shrink-0">
                {part.image_url ? (
                  <img src={part.image_url} alt="" className="size-full object-cover" />
                ) : (
                  <Package className="size-6 text-slate-300" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 shadow-2xs">
                    {part.item_code}
                  </span>
                  {part.groups?.name && (
                    <span className="text-[11px] font-semibold text-slate-500 truncate">
                      {part.groups.name}
                    </span>
                  )}
                </div>
                <h3 className="font-black text-slate-900 text-sm truncate">
                  {part.item_name}
                </h3>
              </div>
            </div>

            {/* Current Deploy status / custodian badge */}
            <div className="flex items-center gap-2.5 shrink-0 bg-white/90 border border-slate-200/80 rounded-xl px-3.5 py-2 shadow-2xs">
              {part.owner ? (
                <>
                  <div className="size-7 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                    {part.owner.includes('@') ? <User className="size-3.5" /> : <MapPin className="size-3.5" />}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10px] text-slate-400 font-medium leading-none">
                      {language === 'lo' ? 'ຜູ້ຖືຄອງປັດຈຸບັນ' : 'Current Custodian'}
                    </span>
                    <span className="text-xs font-bold text-slate-800 leading-tight mt-0.5 truncate max-w-[190px]">
                      {part.owner}
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-xs font-semibold text-slate-500">
                  {language === 'lo' ? 'ບໍ່ມີຜູ້ຖືຄອງ' : 'No current owner'}
                </span>
              )}
            </div>
          </div>

          {/* SECTION 1: CHECK-IN LOGIC */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-2xs p-4 sm:p-4.5 space-y-3.5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="size-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <CalendarCheck className="size-4.5 stroke-[1.8]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 tracking-tight">
                  {language === 'lo' ? 'ຂໍ້ມູນການຮັບຄືນ' : t('Check-in Logic')}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">
                  {language === 'lo' ? 'ກຳນົດວັນທີຮັບຄືນ, ສະຖານະຊັບສິນ ແລະ ສະພາບຕົວຈິງ' : t('Specify return date, target inventory status, and condition')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Return Date */}
              <FormField
                control={form.control}
                name="checkin_date"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                      <CalendarIcon className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ວັນທີຮັບຄືນ' : t('Return Date')} <span className="text-red-500 font-bold">*</span>
                    </FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-between h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl px-4 text-xs font-semibold shadow-none transition-all",
                              !field.value && "text-slate-400 font-normal"
                            )}
                          >
                            <span>{field.value ? format(field.value, "dd/MM/yyyy") : <span>{language === 'lo' ? 'ເລືອກວັນທີ' : 'dd/mm/yyyy'}</span>}</span>
                            <CalendarIcon className="size-4 text-slate-400 opacity-70" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" align="start">
                        <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Inventory Status */}
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                      <CheckCircle2 className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ສະຖານະຫຼັງຮັບຄືນ' : t('Inventory Status')} <span className="text-red-500 font-bold">*</span>
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl border border-slate-100 shadow-2xl p-1">
                        <SelectItem value="Ready to Deploy" className="text-xs py-2.5 rounded-lg font-medium">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-emerald-500" />
                            <span>{language === 'lo' ? 'ພ້ອມໃຊ້ງານ (Ready to Deploy)' : 'Ready to Deploy'}</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="Being Repaired" className="text-xs py-2.5 rounded-lg font-medium">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-amber-500" />
                            <span>{language === 'lo' ? 'ກຳລັງສ້ອມແປງ (Being Repaired)' : 'Being Repaired'}</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="Broken" className="text-xs py-2.5 rounded-lg font-medium">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-rose-500" />
                            <span>{language === 'lo' ? 'ຊຳລຸດ / ເພ (Broken)' : 'Broken'}</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="Lost or Stolen" className="text-xs py-2.5 rounded-lg font-medium">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-slate-500" />
                            <span>{language === 'lo' ? 'ສູນຫາຍ / ຖືກລັກ (Lost or Stolen)' : 'Lost or Stolen'}</span>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Current Condition */}
            <FormField
              control={form.control}
              name="condition"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                    <ShieldCheck className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ສະພາບຊັບສິນຕົວຈິງ' : t('Current Condition')}
                  </FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || ''}>
                    <FormControl>
                      <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all">
                        <SelectValue placeholder={language === 'lo' ? 'ເລືອກສະພາບຊັບສິນຕອນຮັບຄືນ' : 'Assess return condition'} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="rounded-xl border border-slate-100 shadow-2xl p-1">
                      <SelectItem value="Good" className="text-xs py-2.5 rounded-lg font-medium">
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full bg-emerald-500" />
                          <span>Good {language === 'lo' ? '(ສະພາບດີ / ພ້ອມໃຊ້ງານ)' : '(Good working condition)'}</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="Old" className="text-xs py-2.5 rounded-lg font-medium">
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full bg-amber-500" />
                          <span>Old {language === 'lo' ? '(ເກົ່າ / ຜ່ານການນຳໃຊ້)' : '(Used / Normal wear)'}</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="Broken" className="text-xs py-2.5 rounded-lg font-medium">
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full bg-rose-500" />
                          <span>Broken {language === 'lo' ? '(ຊຳລຸດ / ເພເສຍຫາຍ)' : '(Damaged / Broken)'}</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* SECTION 2: STORAGE DESTINATION */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="size-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <MapPin className="size-4.5 stroke-[1.8]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 tracking-tight">
                  {language === 'lo' ? 'ສະຖານທີ່ຈັດເກັບ' : t('Storage Destination')}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">
                  {language === 'lo' ? 'ກຳນົດສາງ ຫຼື ຫ້ອງເກັບຮັກສາຊັບສິນ, ພະແນກ ແລະ ຊັ້ນ' : t('Select target vault, owning department, and floor level')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Location / Vault */}
              <FormField
                control={form.control}
                name="asset_location_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                      <MapPin className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ສາງ ຫຼື ຫ້ອງເກັບຮັກສາ' : t('Vault / Location')} <span className="text-red-500 font-bold">*</span>
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all">
                          <SelectValue placeholder={language === 'lo' ? 'ເລືອກສະຖານທີ່ຈັດເກັບ' : 'Select location'} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl border border-slate-100 shadow-2xl p-1 max-h-60">
                        {locations.map(l => (
                          <SelectItem key={l.id} value={l.id} className="text-xs py-2 rounded-lg font-medium">
                            {l.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Owning Department */}
              <FormField
                control={form.control}
                name="asset_department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                      <Building className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ພະແນກທີ່ກ່ຽວຂ້ອງ' : t('Owning Department')}
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl>
                        <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all">
                          <SelectValue placeholder={language === 'lo' ? 'ເລືອກພະແນກ (ຖ້າມີ)' : 'Select department (optional)'} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl border border-slate-100 shadow-2xl p-1 max-h-60">
                        {departments.map(d => (
                          <SelectItem key={d.id} value={d.id} className="text-xs py-2 rounded-lg font-medium">
                            {d.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Floor Level */}
            <FormField
              control={form.control}
              name="floor_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                    <Layers className="size-3.5 text-slate-400" />
                    {language === 'lo' ? 'ຊັ້ນ / ລະດັບຊັ້ນ' : t('Floor Level')}
                  </FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || ''}>
                    <FormControl>
                      <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl font-semibold px-4 text-xs shadow-none transition-all">
                        <SelectValue placeholder={language === 'lo' ? 'ເລືອກຊັ້ນ (ຖ້າມີ)' : 'Select floor level (optional)'} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="rounded-xl border border-slate-100 shadow-2xl p-1 max-h-60">
                      {floors.map(f => (
                        <SelectItem key={f.id} value={f.id} className="text-xs py-2 rounded-lg font-medium">
                          {f.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* SECTION 3: OBSERVATIONS & RETURN EVIDENCE */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="size-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <MessageSquare className="size-4.5 stroke-[1.8]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 tracking-tight">
                  {language === 'lo' ? 'ຫຼັກຖານ & ບັນທຶກເພີ່ມເຕີມ' : t('Observations & Evidence')}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">
                  {language === 'lo' ? 'ອັບໂຫລດຮູບພາບຫຼັກຖານສະພາບຕອນຮັບຄືນ ແລະ ບັນທຶກຂໍ້ສັງເກດ' : t('Upload condition photo and add return observations')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Return Evidence Photo Upload */}
              <FormItem>
                <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                  <ImageIcon className="size-3.5 text-slate-400" />
                  {language === 'lo' ? 'ຮູບພາບຫຼັກຖານຕອນຮັບຄືນ' : t('Return Evidence Photo')}
                </FormLabel>
                <input
                  type="file"
                  className="hidden"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={(e) => setPhotoFile(e.target.files ? e.target.files[0] : null)}
                  disabled={isSubmitting}
                />
                {photoFile ? (
                  <div className="w-full h-11 px-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2 overflow-hidden shadow-2xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                        <ImageIcon className="size-4" />
                      </div>
                      <div className="min-w-0 text-left">
                        <span className="text-xs font-bold text-slate-800 truncate block max-w-[120px] sm:max-w-[170px]">{photoFile.name}</span>
                        <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                          <Check className="size-2.5 stroke-[3]" />
                          {language === 'lo' ? 'ເລືອກຮູບແລ້ວ' : 'Photo Attached'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                        className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-slate-700 bg-white border-slate-200 hover:bg-slate-50 hover:text-blue-600 shadow-none"
                      >
                        {language === 'lo' ? 'ປ່ຽນ' : 'Change'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setPhotoFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="size-7 p-0 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        title={language === 'lo' ? 'ລຶບຮູບ' : 'Remove'}
                      >
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-11 border border-dashed border-slate-300 hover:border-blue-400 bg-slate-50/70 hover:bg-blue-50/20 rounded-xl flex items-center justify-between px-3 text-slate-500 transition-all cursor-pointer group shadow-2xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-7 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0 group-hover:scale-105 transition-transform">
                        <Upload className="size-3.5" />
                      </div>
                      <div className="text-left truncate">
                        <span className="text-xs font-bold text-slate-700 block truncate group-hover:text-blue-600 transition-colors">
                          {language === 'lo' ? 'ອັບໂຫລດຮູບສະພາບ' : 'Upload Condition Photo'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-slate-400 hidden sm:inline">JPG, PNG &le; 5MB</span>
                      <span className="text-[11px] font-bold text-blue-600 bg-white border border-blue-200/80 px-2 py-0.5 rounded-lg shadow-2xs group-hover:bg-blue-600 group-hover:text-white transition-all">
                        {language === 'lo' ? 'ເລືອກຟາຍ' : 'Browse'}
                      </span>
                    </div>
                  </div>
                )}
              </FormItem>

              {/* Archival Remarks */}
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                      <MessageSquare className="size-3.5 text-slate-400" />
                      {language === 'lo' ? 'ບັນທຶກຂໍ້ສັງເກດ' : t('Return Remarks')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder={language === 'lo' ? 'ເພີ່ມຂໍ້ສັງເກດ, ອຸປະກອນທີ່ມາພ້ອມ ຫຼື ສະພາບ...' : 'Add return observations, accessories, or condition notes...'}
                        className="h-11 bg-white border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-xl text-xs font-medium px-3.5 shadow-none transition-all"
                        {...field}
                        value={field.value ?? ''}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </div>
        </div>

        {/* Sticky Modern Action Footer */}
        <div className="flex items-center justify-between px-6 sm:px-7 py-4 bg-white border-t border-slate-100 shrink-0 sticky bottom-0 z-30 shadow-[0_-1px_3px_rgba(0,0,0,0.02)]">
          {onClose ? (
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-11 px-5 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs shadow-none"
            >
              {language === 'lo' ? 'ຍົກເລີກ' : t('Cancel')}
            </Button>
          ) : <div />}
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-11 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/25 active:scale-95 transition-all inline-flex items-center"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 mr-2 animate-spin text-white" />
                {language === 'lo' ? 'ກຳລັງປະມວນຜົນ...' : 'Processing...'}
              </>
            ) : (
              <>
                <Save className="size-4 mr-2" />
                {language === 'lo' ? 'ຢືນຢັນການຮັບຄືນ' : t('Confirm Return')}
              </>
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
