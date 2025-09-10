
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart } from '@/types';
import { OrderStatus } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Send, Search, PlusCircle, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { cn } from '@/lib/utils';


type OrderItem = {
  part: SparePart;
  quantity: number;
  notes: string;
};

function OrderSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <div className="flex justify-between items-center mb-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(7)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(3)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(7)].map((_, j) => (
                  <TableCell key={j}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default function OrderPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [orderItems, setOrderItems] = useState<Map<string, OrderItem>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPartSelectorOpen, setPartSelectorOpen] = useState(false);

  const router = useRouter();
  const { toast } = useToast();
  
  useEffect(() => {
    const getSessionAndParts = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      
      if (!session) {
        router.push('/login');
        return;
      }

      try {
        const { data, error } = await supabase
          .from('spare_parts')
          .select('*')
          .order('item_code', { ascending: true });

        if (error) throw error;
        if (data) setParts(data);
      } catch (error) {
        toast({
          title: 'Error fetching parts',
          description: (error as Error).message,
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };

    getSessionAndParts();
  }, [router, toast]);
  
  const addPartToOrder = (part: SparePart) => {
     setOrderItems(prev => {
      if (prev.has(part.id)) {
        toast({ title: 'Item already in order', description: `${part.item_name} is already in the purchase order.` });
        return prev;
      }
      const newItems = new Map(prev);
      newItems.set(part.id, { part, quantity: 1, notes: '' });
      return newItems;
    });
    setPartSelectorOpen(false);
  }

  const removePartFromOrder = (partId: string) => {
    setOrderItems(prev => {
      const newItems = new Map(prev);
      newItems.delete(partId);
      return newItems;
    });
  }


  const handleOrderItemChange = (partId: string, field: 'quantity' | 'notes', value: string | number) => {
    setOrderItems(prev => {
      const newItems = new Map(prev);
      const item = newItems.get(partId);
      if (!item) return prev;

      if (field === 'quantity') {
        const quantity = Number(value);
        item.quantity = isNaN(quantity) || quantity < 0 ? 0 : quantity;
      } else {
        item.notes = String(value);
      }

      newItems.set(partId, item);
      return newItems;
    });
  };

  const handleCreateOrder = async () => {
    setIsSubmitting(true);
    const orderData = Array.from(orderItems.values()).filter(item => item.quantity > 0);

    if (orderData.length === 0) {
        toast({
            title: 'Order is empty',
            description: 'Please add items with a quantity greater than zero to your order.',
            variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
    }
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
         toast({ title: 'Not authenticated', description: 'You must be logged in to create an order.', variant: 'destructive' });
         setIsSubmitting(false);
         return;
    }

    try {
        // 1. Create the main purchase order record
        const { data: order, error: orderError } = await supabase
            .from('purchase_orders')
            .insert({
                user_id: user.id,
                order_date: new Date().toISOString(),
                status: OrderStatus.Submitted,
                total_items: orderData.length,
            })
            .select()
            .single();

        if (orderError) throw orderError;

        // 2. Create the items for that order
        const itemsToInsert = orderData.map(item => ({
            purchase_order_id: order.id,
            spare_part_id: item.part.id,
            quantity: item.quantity,
            unit_price: item.part.unit_price_usd || 0,
            notes: item.notes,
        }));
        
        const { error: itemsError } = await supabase
            .from('purchase_order_items')
            .insert(itemsToInsert);
        
        if (itemsError) throw itemsError;


        toast({
            title: 'Order Submitted!',
            description: `Your order with ${orderData.length} item(s) has been created.`,
        });
        setOrderItems(new Map());
    } catch(error) {
         toast({
            title: 'Error Creating Order',
            description: (error as Error).message,
            variant: 'destructive',
        });
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const currentOrderItems = useMemo(() => Array.from(orderItems.values()), [orderItems]);


  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <OrderSkeleton />
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="flex justify-between items-center mb-4 gap-4">
          <h1 className="text-2xl font-bold">Create Purchase Order</h1>
          <Button onClick={handleCreateOrder} disabled={isSubmitting || orderItems.size === 0}>
            <Send className="mr-2" />
            {isSubmitting ? 'Submitting...' : 'Create Order'}
          </Button>
        </div>

        <div className="mb-6 p-4 border rounded-lg bg-card">
            <h2 className="text-lg font-semibold mb-2">Add Items to Order</h2>
            <Popover open={isPartSelectorOpen} onOpenChange={setPartSelectorOpen}>
                <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full max-w-sm">
                        <PlusCircle className="mr-2" />
                        Search and add a part...
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                    <Command>
                        <CommandInput placeholder="Search by item code or name..." />
                        <CommandList>
                            <CommandEmpty>No part found.</CommandEmpty>
                            <CommandGroup>
                                {parts.map((part) => (
                                    <CommandItem
                                        value={`${part.item_code} ${part.item_name}`}
                                        key={part.id}
                                        onSelect={() => addPartToOrder(part)}
                                        disabled={orderItems.has(part.id)}
                                    >
                                       {part.item_code} - {part.item_name}
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
        </div>

        <div className="rounded-md border">
          <div className="relative w-full overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">Item Code</TableHead>
                  <TableHead>Item Name</TableHead>
                  <TableHead className="w-[80px]">Image</TableHead>
                  <TableHead className="w-[100px]">Rem. Qty</TableHead>
                  <TableHead className="w-[80px]">UoM</TableHead>
                  <TableHead className="w-[120px]">Order Qty</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead className="w-[50px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentOrderItems.length > 0 ? (
                  currentOrderItems.map(({ part, quantity, notes }) => (
                    <TableRow key={part.id}>
                      <TableCell className="font-medium">{part.item_code || 'N/A'}</TableCell>
                      <TableCell className="font-medium">{part.item_name || 'N/A'}</TableCell>
                      <TableCell>
                        <img 
                            src={part.image_url || 'https://placehold.co/60'} 
                            alt={part.item_name || 'Part image'} 
                            className="w-12 h-12 object-cover rounded-md" 
                        />
                      </TableCell>
                      <TableCell>{part.remaining_quantity ?? 0}</TableCell>
                      <TableCell>{part.unit_of_measure || 'N/A'}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min="0"
                          value={quantity}
                          onChange={(e) => handleOrderItemChange(part.id, 'quantity', e.target.value)}
                          className="w-full"
                          placeholder="0"
                        />
                      </TableCell>
                      <TableCell>
                        <Textarea
                          value={notes}
                          onChange={(e) => handleOrderItemChange(part.id, 'notes', e.target.value)}
                          placeholder="Add a note..."
                          className="w-full"
                          rows={1}
                        />
                      </TableCell>
                       <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => removePartFromOrder(part.id)}>
                            <X className="h-4 w-4 text-red-500" />
                            <span className="sr-only">Remove</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center">
                      No items added to the order yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

    
