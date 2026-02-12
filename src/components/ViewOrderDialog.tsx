'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PurchaseOrder } from '@/types';
import { OrderStatus } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from './ui/skeleton';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';

interface ViewOrderDialogProps {
  order: PurchaseOrder;
}

export function ViewOrderDialog({ order: initialOrder }: ViewOrderDialogProps) {
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<PurchaseOrder | null>(initialOrder);
  const { toast } = useToast();

  useEffect(() => {
    const fetchOrderDetails = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('purchase_orders')
          .select(`
            *,
            locations ( name, code ),
            purchase_order_items ( * )
          `)
          .eq('id', initialOrder.id)
          .single();

        if (error) throw error;
        setOrder(data as any);
      } catch (error) {
        toast({
          title: 'Error fetching order details',
          description: (error as Error).message,
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };

    fetchOrderDetails();
  }, [initialOrder.id, toast]);

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!order) {
    return <p className="p-4">Order not found.</p>;
  }
  
  const getStatusBadgeVariant = (status: OrderStatus): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' => {
    switch (status) {
      case OrderStatus.Completed:
        return 'success';
      case OrderStatus.Confirmed:
      case OrderStatus.Approved:
        return 'default';
      case OrderStatus.Cancelled:
        return 'destructive';
      case OrderStatus.Submitted:
      case OrderStatus.Updated:
        return 'warning';
      default:
        return 'secondary';
    }
  };


  return (
    <div className="space-y-6 max-h-[75vh] overflow-y-auto p-1">
      <Card>
        <CardHeader>
          <CardTitle>Order Summary</CardTitle>
          <CardDescription>
            Order #{order.id.substring(0, 8)} created on {format(new Date(order.created_at), 'PPP')}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Order Date</p>
            <p className="font-medium">{format(new Date(order.order_date), 'PPP')}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Total Items</p>
            <p className="font-medium">{order.total_items}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Status</p>
            <Badge variant={getStatusBadgeVariant(order.status)}>{order.status}</Badge>
          </div>
          <div>
            <p className="text-muted-foreground">Location</p>
            <p className="font-medium">{order.locations?.name || 'N/A'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Supplier</p>
            <p className="font-medium">{order.supplier_info || 'N/A'}</p>
          </div>
           <div>
            <p className="text-muted-foreground">Total Cost</p>
            <p className="font-medium">${Number(order.total_cost || 0).toFixed(2)}</p>
          </div>
        </CardContent>
      </Card>

      <div className="rounded-md border bg-card">
        <div className="relative w-full overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Qty Ordered</TableHead>
                <TableHead>Qty Received</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead>Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.purchase_order_items.length > 0 ? (
                order.purchase_order_items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium flex items-center gap-2">
                       <img 
                          src={item.image_url || 'https://placehold.co/60'} 
                          alt={item.item_name || ''}
                          className="w-10 h-10 object-cover rounded-md" 
                        />
                        <span>{item.item_name}</span>
                    </TableCell>
                    <TableCell>{item.quantity}</TableCell>
                    <TableCell>{item.quantity_received || 0}</TableCell>
                    <TableCell>
                      {item.currency === 'LAK'
                        ? `${(item.unit_price || 0).toLocaleString()} ₭`
                        : item.currency === 'THB'
                        ? `${(item.unit_price || 0).toLocaleString()} ฿`
                        : `$${(item.unit_price || 0).toFixed(2)}`}
                    </TableCell>
                    <TableCell>
                      {item.currency === 'LAK'
                        ? `${(item.total_price || 0).toLocaleString()} ₭`
                        : item.currency === 'THB'
                        ? `${(item.total_price || 0).toLocaleString()} ฿`
                        : `$${(item.total_price || 0).toFixed(2)}`}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    No items found in this order.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
