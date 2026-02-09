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
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Save, HelpCircle } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const formSchema = z.object({
  email_addresses: z.string().optional(),
  low_stock_notifications: z.boolean().default(false),
  license_expiry_notifications: z.boolean().default(false),
  warranty_expiry_notifications: z.boolean().default(false),
  asset_audit_notifications: z.boolean().default(false),
  asset_due_back_notifications: z.boolean().default(false),
  accessory_due_back_notifications: z.boolean().default(false),
  license_due_back_notifications: z.boolean().default(false),
  end_of_life_notifications: z.boolean().default(false),
});

type FormValues = z.infer<typeof formSchema>;

export function EmailNotificationsForm() {
  const { toast } = useToast();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email_addresses: '',
      low_stock_notifications: false,
      license_expiry_notifications: false,
      warranty_expiry_notifications: false,
      asset_audit_notifications: false,
      asset_due_back_notifications: false,
      accessory_due_back_notifications: false,
      license_due_back_notifications: false,
      end_of_life_notifications: false,
    },
  });

  async function onSubmit(values: FormValues) {
    console.log(values);
    toast({
      title: 'Settings Saved',
      description: 'Your notification preferences have been updated.',
    });
  }

  const notificationOptions: { name: keyof FormValues; label: string }[] = [
    { name: 'low_stock_notifications', label: 'Low Stock Notifications' },
    { name: 'license_expiry_notifications', label: 'License Expiry Notifications' },
    { name: 'warranty_expiry_notifications', label: 'Warranty Expiry Notifications' },
    { name: 'asset_audit_notifications', label: 'Asset Audit Notifications' },
    { name: 'asset_due_back_notifications', label: 'Asset Due Back Notifications' },
    { name: 'accessory_due_back_notifications', label: 'Accessory Due Back Notifications' },
    { name: 'license_due_back_notifications', label: 'License Due Back Notifications' },
    { name: 'end_of_life_notifications', label: 'End of Life Notifications' },
  ];

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <FormField
          control={form.control}
          name="email_addresses"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center gap-2">
                <FormLabel>Email Address(es)</FormLabel>
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent>
                            <p>Separate multiple email addresses with a comma.</p>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
              </div>
              <FormControl>
                <Input placeholder="Email Address(es)" {...field} />
              </FormControl>
            </FormItem>
          )}
        />

        <div className="space-y-6">
            {notificationOptions.map((option) => (
                <FormField
                    key={option.name}
                    control={form.control}
                    name={option.name as any}
                    render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between">
                        <FormLabel className="font-normal">{option.label}</FormLabel>
                        <FormControl>
                        <Switch
                            checked={field.value as boolean}
                            onCheckedChange={field.onChange}
                        />
                        </FormControl>
                    </FormItem>
                    )}
                />
            ))}
        </div>

        <div className="flex justify-start">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            <Save className="mr-2 h-4 w-4" />
            {form.formState.isSubmitting ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
