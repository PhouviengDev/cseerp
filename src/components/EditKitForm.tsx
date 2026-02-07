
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
import { ChevronsUpDown, Check, PlusCircle, Trash2, Save, Package } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { useEffect, useState, useMemo } from 'react';
import type { Kit, KitItem, PartType, SparePart } from '@/types';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

const formSchema = z.object({
  name: z.string().min(1, 'Kit name is required.'),
});

type EditKitFormValues = z.infer<typeof formSchema>;

interface EditKitFormProps {
  kit: Kit;
  onKitUpdated: () => void;
}

type KitItemWithDetails = KitItem & {
    itemName?: string;
};

export function EditKitForm({ kit, onKitUpdated }: EditKitFormProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [allParts, setAllParts] = useState<SparePart[]>([]);
  const [kitItems, setKitItems] = useState<KitItemWithDetails[]>([]);
  const [partTypeToAdd, setPartTypeToAdd] = useState<PartType>('asset_parts');
  const [isItemSelectorOpen, setItemSelectorOpen] = useState(false);
  
  const form = useForm<EditKitFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: kit.name },
  });

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [
        { data: sparePartsData, error: spError },
        { data: inventoryPartsData, error: cpError },
        { data: assetPartsData, error: apError },
      ] = await Promise.all([
        supabase.from('spare_parts').select('*'),
        supabase.from('inventory_parts').select('*'),
        supabase.from('asset_parts').select('*'),
      ]);

      if (spError || cpError || apError) throw spError || cpError || apError;

      const combinedParts: SparePart[] = [
        ...(sparePartsData || []).map((p) => ({ ...p, part_type: 'spare_parts' })),
        ...(inventoryPartsData || []).map((p) => ({ ...p, part_type: 'inventory_parts' })),
        ...(assetPartsData || []).map((p) => ({ ...p, part_type: 'asset_parts' })),
      ];

      const uniqueParts = combinedParts.filter((part, index, self) =>
        part.item_code && self.findIndex(p => p.item_code === part.item_code) === index
      );

      setAllParts(uniqueParts as any);
      
      const detailedKitItems = kit.kit_items.map(item => {
          const partDetails = uniqueParts.find(p => p.item_code === item.item_code);
          return {
              ...item,
              itemName: partDetails?.item_name || item.item_code
          }
      });
      setKitItems(detailedKitItems);

    } catch (error) {
      toast({ title: 'Error fetching parts data', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [kit, toast]);

  const filteredPartsToAdd = useMemo(() => {
    const currentItemCodes = new Set(kitItems.map(item => item.item_code));
    return allParts.filter(part => (part as any).part_type === partTypeToAdd && !currentItemCodes.has(part.item_code!));
  }, [allParts, partTypeToAdd, kitItems]);


  const handleAddItemToKit = (part: SparePart) => {
    setKitItems(prev => [
      ...prev,
      {
        id: `new-${crypto.randomUUID()}`,
        kit_id: kit.id,
        item_code: part.item_code!,
        part_type: (part as any).part_type,
        quantity: 1,
        itemName: part.item_name,
        created_at: new Date().toISOString(),
      }
    ]);
    setItemSelectorOpen(false);
  }

  const handleUpdateItemQuantity = (itemCode: string, quantity: number) => {
    const newQuantity = Math.max(1, quantity);
    setKitItems(prev => prev.map(item => item.item_code === itemCode ? { ...item, quantity: newQuantity } : item));
  };
  
  const handleRemoveItem = (itemCode: string) => {
    setKitItems(prev => prev.filter(item => item.item_code !== itemCode));
  };

  async function onSubmit(values: EditKitFormValues) {
    try {
        const { error: kitUpdateError } = await supabase
            .from('kits')
            .update({ name: values.name })
            .eq('id', kit.id);
        
        if (kitUpdateError) throw kitUpdateError;
        
        const itemCodesInForm = new Set(kitItems.map(item => item.item_code));
        const itemsToDelete = kit.kit_items.filter(originalItem => !itemCodesInForm.has(originalItem.item_code));
        
        if (itemsToDelete.length > 0) {
            const { error: deleteError } = await supabase
                .from('kit_items')
                .delete()
                .in('id', itemsToDelete.map(i => i.id));
            if (deleteError) throw deleteError;
        }

        const itemsToUpsert = kitItems.map(item => ({
            id: item.id.startsWith('new-') ? undefined : item.id,
            kit_id: kit.id,
            item_code: item.item_code,
            part_type: item.part_type,
            quantity: item.quantity,
        }));

        if (itemsToUpsert.length > 0) {
            const { error: upsertError } = await supabase.from('kit_items').upsert(itemsToUpsert, { onConflict: 'id' });
            if (upsertError) throw upsertError;
        }
        
        onKitUpdated();
    } catch (error) {
        toast({ title: 'Error updating kit', description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
            <CardContent className="pt-6">
                <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Kit Name *</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g. New Employee Kit" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
            </CardContent>
        </Card>

         <Card>
            <CardHeader>
                <CardTitle>Kit Contents</CardTitle>
                <div className="flex items-end gap-2 pt-2">
                    <Select value={partTypeToAdd} onValueChange={v => setPartTypeToAdd(v as PartType)}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="asset_parts">Assets</SelectItem>
                            <SelectItem value="accessories">Accessories</SelectItem>
                            <SelectItem value="licenses">Licenses</SelectItem>
                            <SelectItem value="components">Components</SelectItem>
                            <SelectItem value="consumables">Consumables</SelectItem>
                        </SelectContent>
                    </Select>
                     <Popover open={isItemSelectorOpen} onOpenChange={setItemSelectorOpen}>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-between">
                            <PlusCircle className="mr-2 h-4 w-4"/>
                            Add to Kit
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                        <Command>
                          <CommandInput placeholder="Search item..." />
                          <CommandList>
                            <CommandEmpty>No items found.</CommandEmpty>
                            <CommandGroup>
                              {filteredPartsToAdd.map((part) => (
                                <CommandItem
                                  value={`${part.item_code!} ${part.item_name!}`}
                                  key={part.id}
                                  onSelect={() => handleAddItemToKit(part)}
                                >
                                  <Package className="mr-2 h-4 w-4" />
                                  {part.item_name} ({part.item_code})
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                </div>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>ITEM</TableHead>
                            <TableHead className="w-[120px]">QUANTITY</TableHead>
                            <TableHead className="w-[80px] text-right">DELETE</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {kitItems.length > 0 ? (
                            kitItems.map(item => (
                                <TableRow key={item.id}>
                                    <TableCell className="font-medium">{item.itemName}</TableCell>
                                    <TableCell>
                                        <Input
                                            type="number"
                                            value={item.quantity}
                                            onChange={(e) => handleUpdateItemQuantity(item.item_code, parseInt(e.target.value, 10))}
                                            min="1"
                                        />
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <Button variant="ghost" size="icon" onClick={() => handleRemoveItem(item.item_code)}>
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                                    No items in this kit yet.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            <Save className="mr-2 h-4 w-4" />
            {form.formState.isSubmitting ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
