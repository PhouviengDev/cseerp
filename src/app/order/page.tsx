'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { PurchaseOrder } from '@/types';
import { OrderStatus, RequestStatus } from '@/types';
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
import { MoreHorizontal, PlusCircle, Search, Calendar as CalendarIcon, X, FilePlus } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { format } from 'date-fns';
import { CreateOrderDialog } from '@/components/CreateOrderDialog';
import { ReceiveOrderDialog } from '@/components/ReceiveOrderDialog';
import { ViewOrderDialog } from '@/components/ViewOrderDialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';

function OrderPageSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(8)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(8)].map((_, j) => (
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

const formatCurrency = (amount: number, currency?: string) => {
    if (amount == null) amount = 0;
    if (currency === 'LAK') {
        return `${amount.toLocaleString('en-US')} ₭`;
    }
    if (currency === 'THB') {
        return `${amount.toLocaleString('en-US')} ฿`;
    }
    return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function OrdersPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isReceiveDialogOpen, setReceiveDialogOpen] = useState(false);
  const [isViewDialogOpen, setViewDialogOpen] = useState(false);
  const [isCancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  
  // Search and Pagination state
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  const fetchOrders = async () => {
    setLoading(true);
    try {
        const { data, error } = await supabase
            .from('purchase_orders')
            .select(`
                *,
                locations ( name, code ),
                purchase_order_items ( * )
            `)
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        setOrders(data as any || []);
    } catch(error) {
        toast({ title: 'Error fetching orders', description: (error as Error).message, variant: 'destructive'});
    } finally {
        setLoading(false);
    }
  }

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      
      if (!session) {
        router.push('/login');
        return;
      }
      await fetchOrders();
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

  const handleOrderReceived = () => {
    fetchOrders();
    setReceiveDialogOpen(false);
  }
  
  const openReceiveDialog = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setReceiveDialogOpen(true);
  }
  
  const openViewDialog = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setViewDialogOpen(true);
  }
  
  const openCancelDialog = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setCancelDialogOpen(true);
  }

  const openDeleteDialog = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setDeleteDialogOpen(true);
  };
  
  const handleCancelConfirm = async () => {
      if (!selectedOrder) return;

      try {
          const { error: orderUpdateError } = await supabase
              .from('purchase_orders')
              .update({ status: OrderStatus.Cancelled })
              .eq('id', selectedOrder.id);
          
          if (orderUpdateError) throw orderUpdateError;

          // Also update related purchase request back to 'Confirmed'
          const relatedPR = await supabase
            .from('purchase_requests')
            .select('id')
            .eq('id', selectedOrder.purchase_order_items[0]?.purchase_request_id) // This is a bit of a hack
            .single();

          if (relatedPR.data) {
            await supabase.from('purchase_requests').update({ status: RequestStatus.Confirmed }).eq('id', relatedPR.data.id);
          }
          
          toast({
              title: 'Order Cancelled',
              description: `Purchase Order #${selectedOrder.id.substring(0,8)} has been cancelled.`,
          });
          fetchOrders();

      } catch (error) {
           toast({
              title: 'Error Cancelling Order',
              description: (error as Error).message,
              variant: 'destructive',
          });
      } finally {
          setCancelDialogOpen(false);
          setSelectedOrder(null);
      }
  }
  
  const handleDeleteConfirm = async () => {
    if (!selectedOrder) return;
    
    try {
        // First delete all items associated with the order
        const { error: itemsError } = await supabase
            .from('purchase_order_items')
            .delete()
            .eq('purchase_order_id', selectedOrder.id);
        
        if (itemsError) throw itemsError;

        // Then delete the order itself
        const { error: orderError } = await supabase
            .from('purchase_orders')
            .delete()
            .eq('id', selectedOrder.id);
            
        if (orderError) throw orderError;
        
        toast({
            title: 'Order Deleted',
            description: `Purchase Order #${selectedOrder.id.substring(0,8)} has been permanently deleted.`,
        });
        fetchOrders();

    } catch (error) {
        toast({
            title: 'Error Deleting Order',
            description: (error as Error).message,
            variant: 'destructive',
        });
    } finally {
        setDeleteDialogOpen(false);
        setSelectedOrder(null);
    }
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

  const filteredOrders = useMemo(() => {
    if (!searchQuery) return orders;
    return orders.filter(order => 
      order.id.substring(0, 8).toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [orders, searchQuery]);
  
    // Pagination logic
  const paginatedOrders = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredOrders.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredOrders, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredOrders.length / rowsPerPage);

  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <OrderPageSkeleton />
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
              <DialogContent className="max-w-6xl max-h-[90vh] flex flex-col">
                <DialogHeader>
                  <DialogTitle>Create New Purchase Order</DialogTitle>
                  <DialogDescription>
                    Select an approved Purchase Request to generate a Purchase Order from.
                  </DialogDescription>
                </DialogHeader>
                <div className="flex-grow overflow-hidden">
                   <CreateOrderDialog onOrderCreated={handleOrderCreated}/>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        
        <div className="mb-4">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search by Order ID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full max-w-sm"
                />
            </div>
        </div>

        <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Order Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Total Items</TableHead>
                  <TableHead>Total Cost</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedOrders.length > 0 ? (
                  paginatedOrders.map((order) => {
                    const currency = order.purchase_order_items?.[0]?.currency;
                    return (
                        <TableRow key={order.id}>
                        <TableCell className="font-mono">#{order.id.substring(0, 8)}</TableCell>
                        <TableCell>{format(new Date(order.order_date), 'PPP')}</TableCell>
                        <TableCell><Badge variant={getStatusBadgeVariant(order.status)}>{order.status}</Badge></TableCell>
                        <TableCell>{order.total_items}</TableCell>
                        <TableCell>{formatCurrency(Number(order.total_cost || 0), currency)}</TableCell>
                        <TableCell>{order.locations?.name || 'N/A'}</TableCell>
                        <TableCell>{order.supplier_info || 'N/A'}</TableCell>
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
                                <DropdownMenuItem 
                                onClick={() => openReceiveDialog(order)}
                                disabled={order.status === OrderStatus.Completed || order.status === OrderStatus.Cancelled}
                                >
                                Receive Items
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => openViewDialog(order)}>View Details</DropdownMenuItem>
                                <DropdownMenuItem 
                                onClick={() => openCancelDialog(order)}
                                disabled={order.status === OrderStatus.Completed || order.status === OrderStatus.Cancelled}
                                >
                                Cancel Order
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                onClick={() => openDeleteDialog(order)}
                                className="text-red-600"
                                >
                                Delete
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                            </DropdownMenu>
                        </TableCell>
                        </TableRow>
                    )
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center">
                      No purchase orders found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
        </div>
         <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
                <p className="text-sm text-muted-foreground">Rows per page:</p>
                <Select
                    value={String(rowsPerPage)}
                    onValueChange={(value) => {
                        setRowsPerPage(Number(value));
                        setPage(1);
                    }}
                >
                    <SelectTrigger className="w-20">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="25">25</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                        <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                >
                  Next
                </Button>
            </div>
          </div>
        </div>
      </div>
      
       {/* Receive Order Dialog */}
      {selectedOrder && (
        <Dialog open={isReceiveDialogOpen} onOpenChange={setReceiveDialogOpen}>
          <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle>Receive Items for Order #{selectedOrder.id.substring(0, 8)}</DialogTitle>
              <DialogDescription>
                Record the quantity of items received for this purchase order.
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

      {/* View Order Dialog */}
      {selectedOrder && (
        <Dialog open={isViewDialogOpen} onOpenChange={setViewDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle>View Order #{selectedOrder.id.substring(0, 8)}</DialogTitle>
              <DialogDescription>
                Review the details of this purchase order.
              </DialogDescription>
            </DialogHeader>
            <div className="flex-grow overflow-hidden">
                <ViewOrderDialog order={selectedOrder} />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Cancel Confirmation Dialog */}
      <AlertDialog open={isCancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action will cancel Purchase Order #{selectedOrder?.id.substring(0, 8)}. 
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancelConfirm}>
              Confirm Cancellation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action will permanently delete Purchase Order #{selectedOrder?.id.substring(0, 8)} and all of its associated items. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </AppLayout>
  );
}
