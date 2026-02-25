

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
import { CalendarIcon, User, MapPin, Loader2, Upload } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from './ui/calendar';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState, useRef } from 'react';
import type { SparePart, Location, Department, PartType, Floor } from '@/types';
import { TransactionType } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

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
          owner: null, // Clear the owner to check it in
          status: values.status,
          location_id: values.asset_location_id,
          department_id: values.asset_department_id || null,
          floor_id: values.floor_id || null,
          notes: values.notes, // Assuming we update notes field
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
        requested_by: part.owner, // Person who had it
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

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className="bg-muted/50">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
                Checked out to {part.owner?.includes('@') ? <User className="h-4 w-4" /> : <MapPin className="h-4 w-4" />} {part.owner}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">This asset is currently deployed. Checking it in will make it available for others.</p>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="checkin_date"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Check-in Date *</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                      >
                        {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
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
                <FormLabel>New Status *</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select new status" /></SelectTrigger></FormControl>
                    <SelectContent>
                        <SelectItem value="Ready to Deploy">Ready to Deploy</SelectItem>
                        <SelectItem value="Being Repaired">Being Repaired</SelectItem>
                        <SelectItem value="Lost or Stolen">Lost or Stolen</SelectItem>
                        <SelectItem value="Broken">Broken</SelectItem>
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
              <FormLabel>Condition</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger><SelectValue placeholder="Select Condition" /></SelectTrigger>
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
        
        <FormItem>
          <FormLabel>Files/Images</FormLabel>
          <FormControl>
            <div className="flex items-center gap-2">
              <Input
                type="file"
                className="hidden"
                ref={fileInputRef}
                onChange={(e) => setPhotoFile(e.target.files ? e.target.files[0] : null)}
                disabled={isSubmitting}
              />
              <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isSubmitting}>
                <Upload className="mr-2 h-4 w-4" />
                <span>{photoFile ? 'Change File' : 'Upload File'}</span>
              </Button>
              {photoFile && <p className="text-sm text-muted-foreground">{photoFile.name}</p>}
            </div>
          </FormControl>
        </FormItem>

        <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Notes about the check-in..." {...field} /></FormControl></FormItem>)} />
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="asset_location_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New Asset Location *</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger></FormControl>
                    <SelectContent>{locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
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
                <FormLabel>New Asset Department</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Search for Department" /></SelectTrigger></FormControl>
                        <SelectContent>{departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
                    </Select>
                <FormMessage />
              </FormItem>
            )}
          />
           <FormField
            control={form.control}
            name="floor_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Floor</FormLabel>
                <Select onValueChange={field.onChange} value={field.value || ''}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select floor" /></SelectTrigger></FormControl>
                    <SelectContent>{floors.map(f => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}</SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        
        <div className="flex justify-end">
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save
            </Button>
        </div>
      </form>
    </Form>
  );
}
