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
import { CalendarIcon, User, MapPin, Loader2, Upload, CheckCircle2, Package, Clock, MessageSquare, Save, ImageIcon } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState, useRef } from 'react';
import type { SparePart, Location, Department, PartType, Floor } from '@/types';
import { TransactionType } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';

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
}

export function CheckinForm({ part, onCheckin, tableName }: CheckinFormProps) {
  const { toast } = useToast();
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
      asset_location_id: part.location_id || '',
      asset_department_id: '',
      floor_id: '',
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
      
      const { error } = await supabase
        .from(tableName)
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

      const { error: transactionError } = await supabase.from('transactions').insert({
        transaction_type: TransactionType.Receive,
        part_type: tableName,
        item_code: part.item_code,
        item_name: part.item_name,
        image_url: part.image_url,
        received_quantity: 1,
        received_by: user.email,
        requested_by: part.owner,
        receiving_datetime: new Date().toISOString(),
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
        title: "Check-in Successful",
        description: `${part.item_name} has been checked in and is now "${values.status}".`,
      });
      onCheckin();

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

  const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-2xl";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 pb-6">
        <Card className="bg-muted/30 border-none shadow-inner rounded-2xl overflow-hidden">
          <CardHeader className="py-3 px-5 border-b border-muted-foreground/10">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <Clock className="h-3.5 w-3.5" /> Currently Deployed
            </CardTitle>
          </CardHeader>
          <CardContent className="py-4 px-5">
            <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-white border-slate-200 text-xs py-1 px-3">
                    {part.owner?.includes('@') ? <User className="h-3.5 w-3.5 mr-2 opacity-60" /> : <MapPin className="h-3.5 w-3.5 mr-2 opacity-60" />}
                    {part.owner}
                </Badge>
                <span className="text-[10px] text-muted-foreground font-medium uppercase italic">Returning to inventory</span>
            </div>
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 px-5 py-3 border-b border-slate-100/50">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Package className="h-3.5 w-3.5 text-primary" />
              Check-in Logic
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 py-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="checkin_date"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Return Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant={"outline"}
                            className={cn("w-full pl-3 h-10 text-left font-bold bg-slate-50/50 border-slate-200 rounded-xl text-xs", !field.value && "text-muted-foreground")}
                          >
                            {field.value ? format(field.value, "MMM do, yyyy") : <span>Pick a date</span>}
                            <CalendarIcon className="ml-auto h-3.5 w-3.5 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
                        <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Inventory Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                            <SelectItem value="Ready to Deploy" className="text-xs py-2.5">Ready to Deploy</SelectItem>
                            <SelectItem value="Being Repaired" className="text-xs py-2.5">Being Repaired</SelectItem>
                            <SelectItem value="Lost or Stolen" className="text-xs py-2.5">Lost or Stolen</SelectItem>
                            <SelectItem value="Broken" className="text-xs py-2.5">Broken</SelectItem>
                        </SelectContent>
                    </Select>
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
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Current Condition</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"><SelectValue placeholder="Assess return condition" /></SelectTrigger>
                    </FormControl>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      <SelectItem value="new" className="text-xs py-2.5">New — Mint</SelectItem>
                      <SelectItem value="good" className="text-xs py-2.5">Good — Normal Wear</SelectItem>
                      <SelectItem value="fair" className="text-xs py-2.5">Fair — Functional Wear</SelectItem>
                      <SelectItem value="damaged" className="text-xs py-2.5">Damaged — Needs Attention</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 px-5 py-3 border-b border-slate-100/50">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              Storage Destination
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 py-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="asset_location_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Vault/Location *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent className="rounded-xl border-none shadow-2xl">{locations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs py-2.5">{l.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField
                control={form.control}
                name="asset_department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Owning Department</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                            <FormControl><SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"><SelectValue /></SelectTrigger></FormControl>
                            <SelectContent className="rounded-xl border-none shadow-2xl">{departments.map(d => <SelectItem key={d.id} value={d.id} className="text-xs py-2.5">{d.name}</SelectItem>)}</SelectContent>
                        </Select>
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
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Floor Level</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl><SelectTrigger className="h-10 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent className="rounded-xl border-none shadow-2xl">{floors.map(f => <SelectItem key={f.id} value={f.id} className="text-xs py-2.5">{f.name}</SelectItem>)}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card className={cn("border shadow-sm", cardStyle)}>
          <CardHeader className="bg-slate-50/50 px-5 py-3 border-b border-slate-100/50">
            <CardTitle className="text-[11px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <MessageSquare className="h-3.5 w-3.5 text-primary" />
              Observations
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 py-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormItem>
                <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Return Evidence</FormLabel>
                <FormControl>
                  <div className="flex items-center gap-3">
                    <Input
                      type="file"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={(e) => setPhotoFile(e.target.files ? e.target.files[0] : null)}
                      disabled={isSubmitting}
                    />
                    <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isSubmitting} className="w-full justify-start font-bold h-10 bg-slate-50/50 border-slate-200 rounded-xl px-4 border-dashed hover:border-solid hover:bg-slate-100 transition-all text-xs">
                      <ImageIcon className="mr-2 h-3.5 w-3.5 text-primary" />
                      <span className="truncate">{photoFile ? photoFile.name : 'Upload Condition Photo'}</span>
                    </Button>
                  </div>
                </FormControl>
              </FormItem>

              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Archival Remarks</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Add return observations..." 
                      className="h-10 min-h-[40px] bg-slate-50/50 border-slate-200 rounded-xl font-medium focus:bg-white transition-colors py-2 text-xs" 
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
            <Button type="submit" size="lg" disabled={isSubmitting} className="min-w-[180px] h-12 rounded-xl shadow-lg font-bold text-sm bg-slate-900 hover:bg-slate-800 transition-all active:scale-95">
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isSubmitting ? 'Processing...' : 'Confirm Return'}
            </Button>
        </div>
      </form>
    </Form>
  );
}
