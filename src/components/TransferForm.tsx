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
import { ChevronsUpDown, Check, Replace } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { Textarea } from './ui/textarea';
import React, { useEffect, useState, useMemo } from 'react';
import type { SparePart, Location, PartType } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { TransactionType } from '@/types';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Skeleton } from './ui/skeleton';

const formSchema = z.object({
  part_type: z.enum(['spare_parts', 'inventory_parts', 'asset_parts'], {
    required_error: 'Part type is required.',
  }),
  part_id: z.string().min(1, 'You must select a part to transfer.'),
  destination_location_id: z.string().min(1, 'You must select a destination.'),
  quantity: z.coerce.number().min(1, 'Quantity must be at least 1.'),
  remarks: z.string().optional(),
});

type TransferFormValues = z.infer<typeof formSchema>;

export function TransferForm() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [allParts, setAllParts] = useState<SparePart[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [isItemSelectorOpen, setItemSelectorOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);

  const form = useForm<TransferFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      part_type: 'spare_parts',
      part_id: '',
      remarks: '',
      quantity: 1,
      destination_location_id: '',
    },
  });

  const partType = form.watch('part_type');

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [
        { data: sparePartsData, error: spError },
        { data: inventoryPartsData, error: cpError },
        { data: assetPartsData, error: apError },
        { data: locationsData, error: locError },
      ] = await Promise.all([
        supabase.from('spare_parts').select('*, locations(id, name)'),
        supabase.from('inventory_parts').select('*, locations(id, name)'),
        supabase.from('asset_parts').select('*, locations(id, name)'),
        supabase.from('locations').select('*').order('name'),
      ]);

      if (spError || cpError || apError || locError)
        throw spError || cpError || apError || locError;

      const combinedParts = [
        ...(sparePartsData || []).map((p) => ({
          ...p,
          part_type: 'spare_parts',
        })),
        ...(inventoryPartsData || []).map((p) => ({
          ...p,
          part_type: 'inventory_parts',
        })),
        ...(assetPartsData || []).map((p) => ({
          ...p,
          part_type: 'asset_parts',
        })),
      ];

      setAllParts(combinedParts as any);
      setLocations(locationsData || []);
    } catch (error) {
      toast({
        title: t('Error fetching data'),
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [toast]);

  const filteredParts = useMemo(() => {
    return allParts.filter((p: any) => p.part_type === partType);
  }, [allParts, partType]);

  const handlePartSelect = (partId: string) => {
    const part = allParts.find((p) => p.id === partId);
    if (part) {
      setSelectedPart(part);
      form.reset({
        part_type: partType,
        part_id: part.id,
        destination_location_id: '',
        quantity: 1,
        remarks: '',
      });
      form.setValue('quantity', 1);
      form.trigger('part_id');
    }
    setItemSelectorOpen(false);
  };

  const availableLocations = useMemo(() => {
    return locations.filter((loc) => loc.id !== selectedPart?.location_id);
  }, [locations, selectedPart]);

  async function onSubmit(values: TransferFormValues) {
    if (!selectedPart) {
      toast({
        title: 'Error',
        description: 'No part selected for transfer.',
        variant: 'destructive',
      });
      return;
    }

    const quantityToTransfer = values.quantity;
    if (quantityToTransfer > (selectedPart.remaining_quantity || 0)) {
      toast({
        title: t('Insufficient Quantity'),
        description: `${t('Cannot transfer')} ${quantityToTransfer} ${t('items')}. ${t('Only')} ${selectedPart.remaining_quantity} ${t('available at source.')}`,
        variant: 'destructive',
      });
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('You must be logged in to perform a transfer.');

    const sourceLocation = locations.find(
      (l) => l.id === selectedPart.location_id
    );
    const destLocation = locations.find(
      (l) => l.id === values.destination_location_id
    );
    if (!sourceLocation || !destLocation) {
      throw new Error('Source or destination location not found.');
    }

    try {
      // 1. Decrement source location quantity
      const newSourceQuantity =
        (selectedPart.remaining_quantity || 0) - quantityToTransfer;
      const { error: sourceUpdateError } = await supabase
        .from(values.part_type)
        .update({ remaining_quantity: newSourceQuantity })
        .eq('id', selectedPart.id);

      if (sourceUpdateError)
        throw new Error(
          `Failed to update source inventory: ${sourceUpdateError.message}`
        );

      // 2. Increment/Create destination location quantity
      const { data: destPart, error: destPartError } = await supabase
        .from(values.part_type)
        .select('*')
        .eq('item_code', selectedPart.item_code!)
        .eq('location_id', values.destination_location_id)
        .single();

      if (destPartError && destPartError.code !== 'PGRST116')
        throw destPartError; // Don't throw on "not found"

      if (destPart) {
        // Part exists at destination, update it
        const newDestQuantity =
          (destPart.remaining_quantity || 0) + quantityToTransfer;
        const { error: destUpdateError } = await supabase
          .from(values.part_type)
          .update({ remaining_quantity: newDestQuantity })
          .eq('id', destPart.id);

        if (destUpdateError)
          throw new Error(
            `Failed to update destination inventory: ${destUpdateError.message}`
          );
      } else {
        // Part does not exist at destination, create it
        const {
          id,
          created_at,
          locations,
          groups,
          stocks,
          types,
          ...newPartData
        } = selectedPart;
        const recordToInsert = {
          ...newPartData,
          location_id: values.destination_location_id,
          opening_balance_quantity: 0,
          received_quantity: 0,
          issued_quantity: 0,
          remaining_quantity: quantityToTransfer,
          total_quantity: quantityToTransfer,
          user_id: user.id,
        };
        const { error: destInsertError } = await supabase
          .from(values.part_type)
          .insert(recordToInsert);

        if (destInsertError)
          throw new Error(
            `Failed to create part at destination: ${destInsertError.message}`
          );
      }

      // 3. Log the transfer transactions
      const now = new Date().toISOString();
      const transferRemark = `Transfer from ${sourceLocation?.name} to ${destLocation?.name}. ${
        values.remarks || ''
      }`.trim();

      const transactionsToInsert = [
        {
          user_id: user.id,
          transaction_type: TransactionType.Issue,
          part_type: values.part_type,
          item_code: selectedPart.item_code,
          item_name: selectedPart.item_name,
          image_url: selectedPart.image_url,
          issued_quantity: quantityToTransfer,
          location_name: sourceLocation?.name,
          location_id: sourceLocation?.id,
          issue_date: now,
          issued_by: user.email,
          remarks: transferRemark,
          unit_price: selectedPart.unit_price_usd,
          total_price_usd:
            (selectedPart.unit_price_usd || 0) * quantityToTransfer,
        },
        {
          user_id: user.id,
          transaction_type: TransactionType.Receive,
          part_type: values.part_type,
          item_code: selectedPart.item_code,
          item_name: selectedPart.item_name,
          image_url: selectedPart.image_url,
          received_quantity: quantityToTransfer,
          location_name: destLocation?.name,
          location_id: destLocation?.id,
          receiving_datetime: now,
          received_by: user.email,
          remarks: transferRemark,
          unit_price: selectedPart.unit_price_usd,
          total_price:
            (selectedPart.unit_price_usd || 0) * quantityToTransfer,
        },
      ];

      const { error: transactionError } = await supabase
        .from('transactions')
        .insert(transactionsToInsert);
      if (transactionError)
        throw new Error(`Failed to log transfer: ${transactionError.message}`);

      toast({
        title: t('Transfer Successful!'),
        description: `${t('Moved')} ${quantityToTransfer} ${t('of')} ${selectedPart.item_name} ${t('to')} ${destLocation.name}.`,
      });

      form.reset();
      setSelectedPart(null);
      await fetchAllData();
    } catch (error) {
      toast({
        title: t('Error during transfer'),
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-10 w-32 self-end" />
      </div>
    );
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-8"
        key={selectedPart?.id || 'new'}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Part Type Selection */}
          <FormField
            control={form.control}
            name="part_type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Part Type')}</FormLabel>
                <Select
                  onValueChange={(value) => {
                    field.onChange(value);
                    setSelectedPart(null);
                    form.reset({
                      part_type: value as PartType,
                      part_id: '',
                      remarks: '',
                      quantity: 1,
                      destination_location_id: '',
                    });
                  }}
                  value={field.value}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="spare_parts">{t('Spare Part')}</SelectItem>
                    <SelectItem value="inventory_parts">{t('Inventory')}</SelectItem>
                    <SelectItem value="asset_parts">{t('Asset')}</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Part Selector */}
          <FormField
            control={form.control}
            name="part_id"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>{t('Select Part to Transfer')}</FormLabel>
                <Popover
                  open={isItemSelectorOpen}
                  onOpenChange={setItemSelectorOpen}
                >
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        role="combobox"
                        className={cn(
                          'w-full justify-between',
                          !field.value && 'text-muted-foreground'
                        )}
                      >
                        {selectedPart
                          ? `${selectedPart.item_name} (${selectedPart.item_code})`
                          : t('Select item')}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                    <Command>
                      <CommandInput placeholder={t('Search item...')} />
                      <CommandList>
                        <CommandEmpty>
                          {t('No parts found for this type.')}
                        </CommandEmpty>
                        <CommandGroup>
                          {filteredParts.map((part) => (
                            <CommandItem
                              value={`${part.item_code!} ${part.item_name!}`}
                              key={part.id}
                              onSelect={() => handlePartSelect(part.id)}
                            >
                              <Check
                                className={cn(
                                  'mr-2 h-4 w-4',
                                  part.id === field.value
                                    ? 'opacity-100'
                                    : 'opacity-0'
                                )}
                              />
                              {part.item_name} ({part.item_code}) -{' '}
                              {part.locations?.name}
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
        </div>

        {/* Selected Part Details */}
        {selectedPart && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormItem>
              <FormLabel>{t('From Location')}</FormLabel>
              <Input readOnly value={selectedPart.locations?.name || 'N/A'} />
            </FormItem>
            <FormItem>
              <FormLabel>{t('Available Quantity')}</FormLabel>
              <Input
                readOnly
                type="number"
                value={selectedPart.remaining_quantity || 0}
              />
            </FormItem>

            {/* Quantity */}
            <FormField
              control={form.control}
              name="quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Quantity to Transfer')}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="1"
                      max={selectedPart.remaining_quantity || 1}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Destination */}
            <FormField
              control={form.control}
              name="destination_location_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('To Location')}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t('Select a destination')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {availableLocations.map((loc) => (
                        <SelectItem key={loc.id} value={loc.id}>
                          {loc.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Remarks */}
            <FormField
              control={form.control}
              name="remarks"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>{t('Remarks')}</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={t('Reason for transfer...')}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {/* Submit */}
        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={
              form.formState.isSubmitting ||
              !selectedPart ||
              !form.getValues().destination_location_id
            }
          >
            <Replace className="mr-2 h-4 w-4" />
            {form.formState.isSubmitting
              ? t('Transferring...')
              : t('Confirm Transfer')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
