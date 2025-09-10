
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart } from '@/types';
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
import { Send } from 'lucide-react';

type OrderItem = {
  partId: string;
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
            {[...Array(10)].map((_, i) => (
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

  const handleOrderItemChange = (partId: string, field: 'quantity' | 'notes', value: string | number) => {
    setOrderItems(prev => {
      const newItems = new Map(prev);
      const item = newItems.get(partId) || { partId, quantity: 0, notes: '' };
      
      if (field === 'quantity') {
        const quantity = Number(value);
        item.quantity = isNaN(quantity) || quantity < 0 ? 0 : quantity;
      } else {
        item.notes = String(value);
      }

      if (item.quantity > 0 || item.notes.trim() !== '') {
        newItems.set(partId, item);
      } else {
        newItems.delete(partId);
      }

      return newItems;
    });
  };

  const handleCreateOrder = () => {
    setIsSubmitting(true);
    const orderData = Array.from(orderItems.values());

    if (orderData.length === 0) {
        toast({
            title: 'Order is empty',
            description: 'Please add items to your order before submitting.',
            variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
    }

    // In a real application, you would send this data to your backend/API
    console.log('Creating order with the following items:', orderData);

    setTimeout(() => {
        toast({
            title: 'Order Submitted!',
            description: `Your order with ${orderData.length} item(s) has been created.`,
        });
        setOrderItems(new Map());
        setIsSubmitting(false);
    }, 1000);
  };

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
                </TableRow>
              </TableHeader>
              <TableBody>
                {parts.length > 0 ? (
                  parts.map((part) => (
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
                          value={orderItems.get(part.id)?.quantity || ''}
                          onChange={(e) => handleOrderItemChange(part.id, 'quantity', e.target.value)}
                          className="w-full"
                          placeholder="0"
                        />
                      </TableCell>
                      <TableCell>
                        <Textarea
                          value={orderItems.get(part.id)?.notes || ''}
                          onChange={(e) => handleOrderItemChange(part.id, 'notes', e.target.value)}
                          placeholder="Add a note..."
                          className="w-full"
                          rows={1}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center">
                      No spare parts found in catalog.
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
