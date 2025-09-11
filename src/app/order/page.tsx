
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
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
import { Button } from '@/components/ui/button';
import { MoreHorizontal, PlusCircle } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { CreateOrderDialog } from '@/components/CreateOrderDialog';
import { EditOrderDialog } from '@/components/EditOrderDialog';
import { ViewOrderDialog } from '@/components/ViewOrderDialog';
import { ReceiveOrderDialog } from '@/components/ReceiveOrderDialog';
import { format } from 'date-fns';


function OrderSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(10)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(10)].map((_, j) => (
                  <TableCell key={j}>
                    <Skeleton className="h-5 w-full" />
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
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isViewDialogOpen, setViewDialogOpen] = useState(false);
  const [isReceiveDialogOpen, setReceiveDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  const router = useRouter();
  const { toast } = useToast();

  const fetchOrders = async () => {
    try {
      setLoading(true);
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
                    remaining_quantity,
                    unit_of_measure
                )
            )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setOrders(data as any);
    } catch (error) {
      toast({
        title: 'Error fetching orders',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const getSessionAndData = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      
      if (!session) {
        router.push('/login');
        return;
      }

      await fetchOrders();
      setLoading(false);
    };

    getSessionAndData();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        if (!session) {
          router.push('/login');
        }
      }
    );

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [router, toast]);
  
  const handleOrderCreated = () => {
    fetchOrders();
    setCreateDialogOpen(false);
  }
  
  const handleOrderUpdated = () => {
    fetchOrders();
    setEditDialogOpen(false);
    setSelectedOrder(null);
  }

  const handleOrderConfirmed = () => {
    fetchOrders();
    setViewDialogOpen(false);
    setSelectedOrder(null);
  }
  
  const handleOrderReceived = () => {
    fetchOrders();
    setReceiveDialogOpen(false);
    setSelectedOrder(null);
  }

  const openEditDialog = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setEditDialogOpen(true);
  }
  
  const openViewDialog = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setViewDialogOpen(true);
  }

  const openReceiveDialog = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setReceiveDialogOpen(true);
  };

  const openDeleteDialog = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedOrder) return;

    try {
      const { error } = await supabase
        .from('purchase_orders')
        .delete()
        .eq('id', selectedOrder.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Order #${selectedOrder.id.substring(0,8)} has been deleted.`,
      });
      fetchOrders();
    } catch (error) {
      toast({
        title: 'Error deleting order',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedOrder(null);
    }
  };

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
        <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
          <h1 className="text-2xl font-bold">Purchase Orders</h1>
          <div className="flex items-center gap-2 flex-wrap">
            <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <PlusCircle className="mr-2" />
                  Create Order
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
                <DialogHeader>
                  <DialogTitle>Create New Purchase Order</DialogTitle>
                  <DialogDescription>
                    Add items to your purchase order below.
                  </DialogDescription>
                </DialogHeader>
                <div className="flex-grow overflow-hidden">
                    <CreateOrderDialog onOrderCreated={handleOrderCreated}/>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        <div className="rounded-md border">
          <div className="relative w-full overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Order Date</TableHead>
                  <TableHead>Total Items</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted By</TableHead>
                  <TableHead>Updated By</TableHead>
                  <TableHead>Confirmed By</TableHead>
                  <TableHead>Confirmed Date</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={10} className="h-24 text-center">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : orders.length > 0 ? (
                  orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono">#{order.id.substring(0, 8)}</TableCell>
                      <TableCell>{format(new Date(order.order_date), 'PPP')}</TableCell>
                      <TableCell>{order.total_items}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(order.status)}>
                          {order.status}
                        </Badge>
                      </TableCell>
                       <TableCell>{order.submitted_by || 'N/A'}</TableCell>
                       <TableCell>{order.updated_by || 'N/A'}</TableCell>
                       <TableCell>{order.confirmed_by || 'N/A'}</TableCell>
                       <TableCell>{order.confirmed_date ? format(new Date(order.confirmed_date), 'Pp') : 'N/A'}</TableCell>
                       <TableCell>{order.locations?.name || 'N/A'}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button aria-haspopup="true" size="icon" variant="ghost">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Toggle menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => openViewDialog(order)}>View</DropdownMenuItem>
                            <DropdownMenuItem 
                                onClick={() => openEditDialog(order)}
                                disabled={[OrderStatus.Updated, OrderStatus.Approved, OrderStatus.Completed, OrderStatus.Cancelled, OrderStatus.Confirmed].includes(order.status)}
                            >
                                Update
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                             <DropdownMenuItem onClick={() => openReceiveDialog(order)} disabled={order.status === OrderStatus.Completed || order.status === OrderStatus.Cancelled}>
                                Receive Items
                             </DropdownMenuItem>
                             <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => openDeleteDialog(order)} className="text-red-600">Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={10} className="h-24 text-center">
                      No orders found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
      
      {/* View Order Dialog */}
      {selectedOrder && (
        <Dialog open={isViewDialogOpen} onOpenChange={setViewDialogOpen}>
          <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle>View Purchase Order #{selectedOrder.id.substring(0, 8)}</DialogTitle>
              <DialogDescription>
                Details of the purchase order.
              </DialogDescription>
            </DialogHeader>
            <div className="flex-grow overflow-hidden">
              <ViewOrderDialog
                orderId={selectedOrder.id}
                onOrderConfirmed={handleOrderConfirmed}
              />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Order Dialog */}
      {selectedOrder && (
        <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle>Update Purchase Order #{selectedOrder.id.substring(0, 8)}</DialogTitle>
              <DialogDescription>
                Update item quantities and prices below.
              </DialogDescription>
            </DialogHeader>
            <div className="flex-grow overflow-hidden">
              <EditOrderDialog 
                order={selectedOrder} 
                onOrderUpdated={handleOrderUpdated} 
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
      
       {/* Receive Order Dialog */}
      {selectedOrder && (
        <Dialog open={isReceiveDialogOpen} onOpenChange={setReceiveDialogOpen}>
          <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle>Receive Items for Order #{selectedOrder.id.substring(0, 8)}</DialogTitle>
              <DialogDescription>
                Enter the quantity of items you are receiving now.
              </DialogDescription>
            </DialogHeader>
            <div className="flex-grow overflow-hidden">
              <ReceiveOrderDialog
                order={selectedOrder}
                onOrderReceived={handleOrderReceived}
              />
            </div>
          </DialogContent>
        </Dialog>
      )}


      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete order
              #{selectedOrder?.id.substring(0, 8)} and all its items.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </AppLayout>
  );
}
