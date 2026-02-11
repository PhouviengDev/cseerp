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
import { useToast } from '@/hooks/use-toast';
import { Checkbox } from './ui/checkbox';
import { timezones } from '@/lib/timezones';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

const formSchema = z.object({
  report_name: z.string().min(1, 'Report Name is required.'),
  schedule_enabled: z.boolean().default(false),
  frequency: z.string().optional(),
  time: z.string().optional(),
  timezone: z.string().optional(),
  email_subject: z.string().optional(),
  email_recipients: z.string().optional(),
}).refine(data => {
    if (data.schedule_enabled) {
        return !!data.frequency && !!data.time && !!data.timezone && !!data.email_subject && !!data.email_recipients;
    }
    return true;
}, {
    message: "All schedule fields are required when scheduling is enabled.",
    path: ["schedule_enabled"],
});


type ScheduleFormValues = z.infer<typeof formSchema>;

interface ScheduleReportDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (values: ScheduleFormValues) => void;
}

export function ScheduleReportDialog({ isOpen, onOpenChange, onSave }: ScheduleReportDialogProps) {
  const { toast } = useToast();

  const form = useForm<ScheduleFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      report_name: '',
      schedule_enabled: false,
      frequency: 'daily',
      time: '00:00',
      timezone: 'GMT-05:00',
      email_subject: '',
      email_recipients: '',
    },
  });

  const scheduleEnabled = form.watch('schedule_enabled');

  function onSubmit(values: ScheduleFormValues) {
    onSave(values);
    toast({
        title: "Report Saved!",
        description: "Your report configuration has been saved."
    });
    onOpenChange(false);
  }
  
  const timeOptions = Array.from({ length: 24 }, (_, i) => {
    const hour = i.toString().padStart(2, '0');
    return `${hour}:00`;
  });

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Save and Schedule Report</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
             <FormField
              control={form.control}
              name="report_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Report Name *</FormLabel>
                  <FormControl>
                    <Input placeholder="Report Name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="schedule_enabled"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-3 space-y-0 pt-2">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      id="schedule-checkbox"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel htmlFor='schedule-checkbox'>
                      Schedule Report
                    </FormLabel>
                  </div>
                </FormItem>
              )}
            />

            {scheduleEnabled && (
                 <div className="space-y-4 pl-7">
                    <FormField control={form.control} name="frequency" render={({ field }) => (<FormItem><FormLabel>Frequency</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="daily">Daily</SelectItem><SelectItem value="weekly">Weekly</SelectItem><SelectItem value="monthly">Monthly</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="time" render={({ field }) => (<FormItem><FormLabel>Time</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>{timeOptions.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="timezone" render={({ field }) => (<FormItem><FormLabel>Time Zone</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent className="max-h-60">{timezones.map(tz => <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="email_subject" render={({ field }) => (<FormItem><FormLabel>Email Subject *</FormLabel><FormControl><Input placeholder="Email Subject" {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={form.control} name="email_recipients" render={({ field }) => (<FormItem><FormLabel>Email Recipients *</FormLabel><FormControl><Input placeholder="Comma-separated emails" {...field} /></FormControl><FormMessage /></FormItem>)} />
                </div>
            )}
            
            <DialogFooter className='pt-4'>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
