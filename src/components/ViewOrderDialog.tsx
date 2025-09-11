
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PurchaseOrder, PurchaseOrderItem } from '@/types';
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
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from './ui/skeleton';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from './ui/card';
import { CheckCircle, Loader2 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';

interface ViewOrderDialogProps {
  orderId: string;
}

type OrderItemWithDetails = PurchaseOrderItem & {
  spare_parts: {
    item_code: string;
    item_name: string;
    image_url?: string;
    unit_of_measure?: string;
  }
};

type FullOrder = PurchaseOrder & {
    purchase_order_items: OrderItemWithDetails[];
}


export function ViewOrderDialog({ orderId }: ViewOrderDialogProps) {
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<FullOrder | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const { toast } = useToast();

  const fetchOrderDetails = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('purchase_orders')
          .select(`
            *,
            locations (name),
            purchase_order_items (
                *,
                spare_parts (
                    item_code,
                    item_name,
                    image_url,
                    unit_of_measure
                )
            )
          `)
          .eq('id', orderId)
          .single();

        if (error) throw error;
        
        if (data) {
          setOrder(data as any);
        }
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

  useEffect(() => {
    if (orderId) {
      fetchOrderDetails();
    }
  }, [orderId, toast]);
  
  const handleConfirm = async () => {
    if (!order) return;
    setIsConfirming(true);
    try {
       const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({ title: 'Not authenticated', variant: 'destructive' });
        setIsConfirming(false);
        return;
      }
      
      const { error } = await supabase
        .from('purchase_orders')
        .update({ 
            confirmed_date: new Date().toISOString(), 
            status: OrderStatus.Confirmed,
            confirmed_by: user.email
         })
        .eq('id', order.id);

      if (error) throw error;

      toast({
        title: 'Order Confirmed!',
        description: 'You have successfully confirmed this purchase order.',
      });
      // Refetch data to show confirmation status
      fetchOrderDetails();
    } catch (error) {
      toast({
        title: 'Confirmation Error',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setIsConfirming(false);
    }
  };


  if (loading) {
    return (
        <div className="space-y-4 p-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
        </div>
    )
  }

  if (!order) {
    return <p className="p-4">Order not found.</p>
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
      case OrderStatus.Updated:
        return 'warning';
      default:
        return 'secondary';
    }
  }
  
  const totalCost = order.purchase_order_items.reduce((acc, item) => acc + Number(item.total_price || 0), 0);
  const canConfirm = order.purchase_order_items.every(item => item.unit_price && Number(item.unit_price) > 0);

  return (
    <div className="space-y-6 max-h-[75vh] overflow-y-auto p-1">
        <Card>
            <CardHeader>
                <CardTitle>Order Summary</CardTitle>
                <CardDescription>
                    Order #{order.id.substring(0,8)} created on {format(new Date(order.created_at), 'PPP')}
                </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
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
                    <p className="text-muted-foreground">Total Cost</p>
                    <p className="font-medium">${Number(totalCost).toFixed(2)}</p>
                </div>
                {order.confirmed_date && (
                    <div className="col-span-2 md:col-span-4">
                        <p className="text-muted-foreground">Requester Confirmation</p>
                        <p className="font-medium text-green-600 flex items-center gap-2">
                           <CheckCircle className="h-4 w-4" />
                           Confirmed by {order.confirmed_by} on {format(new Date(order.confirmed_date), 'PPP p')}
                        </p>
                    </div>
                )}
            </CardContent>
            {!order.confirmed_date && (order.status === OrderStatus.Submitted || order.status === OrderStatus.Updated) && (
              <CardFooter>
                  <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span tabIndex={0}>
                                <Button onClick={handleConfirm} disabled={isConfirming || !canConfirm}>
                                    {isConfirming ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <CheckCircle className="mr-2"/>}
                                    {isConfirming ? 'Confirming...' : 'Confirm Order Details'}
                                </Button>
                            </span>
                        </TooltipTrigger>
                        {!canConfirm && (
                            <TooltipContent>
                                <p>All items must have a unit price before confirming.</p>
                            </TooltipContent>
                        )}
                    </Tooltip>
                  </TooltipProvider>
              </CardFooter>
            )}
        </Card>

      <div className="rounded-md border">
        <div className="relative w-full overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">Image</TableHead>
                <TableHead>Item Name</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Received</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead>Total Price</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.purchase_order_items.length > 0 ? (
                order.purchase_order_items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                         <img 
                          src={item.image_url || 'https://placehold.co/60'} 
                          alt={item.item_name || 'Part image'} 
                          className="w-12 h-12 object-cover rounded-md" 
                        />
                    </TableCell>
                    <TableCell className="font-medium">
                       {item.item_name || item.spare_parts.item_name}
                    </TableCell>
                    <TableCell>
                      {item.quantity}
                    </TableCell>
                    <TableCell>
                      {item.quantity_received || 0}
                    </TableCell>
                    <TableCell>
                      {item.unit_price ? `$${Number(item.unit_price).toFixed(2)}` : <span className="text-muted-foreground">N/A</span>}
                    </TableCell>
                     <TableCell>
                      {item.total_price ? `$${Number(item.total_price).toFixed(2)}` : <span className="text-muted-foreground">N/A</span>}
                    </TableCell>
                     <TableCell>
                      {item.currency || 'N/A'}
                    </TableCell>
                    <TableCell>
                       {item.notes || 'N/A'}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center">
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
