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
import { Card } from '@/components/ui/card';
import {
  PlusCircle, Search, Package, Eye, XCircle, Trash2,
  ShoppingCart, ChevronRight, ChevronLeft, Clock, CheckCircle2, DollarSign, MapPin
} from 'lucide-react';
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
} from '@/components/ui/dialog';
import { format } from 'date-fns';
import { CreateOrderDialog } from '@/components/CreateOrderDialog';
import { ReceiveOrderDialog } from '@/components/ReceiveOrderDialog';
import { ViewOrderDialog } from '@/components/ViewOrderDialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';

function OrderPageSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-5 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <Skeleton className="h-10 w-64 rounded-md" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-[1.25rem]" />)}
      </div>
      <Skeleton className="h-14 w-full rounded-[1.5rem]" />
      <Skeleton className="h-[500px] w-full rounded-[2.5rem]" />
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
  const { t } = useLanguage();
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

          const relatedPR = await supabase
            .from('purchase_requests')
            .select('id')
            .eq('id', selectedOrder.purchase_order_items[0]?.purchase_request_id)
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
        const { error: itemsError } = await supabase
            .from('purchase_order_items')
            .delete()
            .eq('purchase_order_id', selectedOrder.id);
        
        if (itemsError) throw itemsError;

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


  const getStatusBadgeClasses = (status: OrderStatus) => {
    switch (status) {
      case OrderStatus.Completed:
        return 'bg-success/5 text-success border-success/20';
      case OrderStatus.Confirmed:
      case OrderStatus.Approved:
        return 'bg-primary/5 text-primary border-primary/20';
      case OrderStatus.Cancelled:
        return 'bg-destructive/5 text-destructive border-destructive/20';
      case OrderStatus.Submitted:
      case OrderStatus.Updated:
        return 'bg-warning/5 text-warning border-warning/20';
      default:
        return 'bg-slate-50 text-slate-500 border-slate-200';
    }
  };

  const filteredOrders = useMemo(() => {
    if (!searchQuery) return orders;
    return orders.filter(order => 
      order.id.substring(0, 8).toLowerCase().includes(searchQuery.toLowerCase()) ||
      (order.supplier_info || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [orders, searchQuery]);
  
  const paginatedOrders = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredOrders.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredOrders, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredOrders.length / rowsPerPage);

  const stats = useMemo(() => {
    const total = orders.length;
    const active = orders.filter(o => o.status !== OrderStatus.Completed && o.status !== OrderStatus.Cancelled).length;
    const totalSpend = orders
      .filter(o => o.status !== OrderStatus.Cancelled)
      .reduce((sum, o) => sum + Number(o.total_cost || 0), 0);
    return { total, active, totalSpend };
  }, [orders]);

  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <OrderPageSkeleton />
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4 bg-[#F5F2ED] min-h-full font-body">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
          <Link href="/" className="hover:text-primary transition-colors">{t('Dashboard')}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">{t('Procurement')}</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary opacity-60">{t('Purchase Orders')}</span>
        </div>

        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <ShoppingCart className="h-8 w-8 text-primary" />
            {t('Purchase Orders')}
          </h1>
          <Button 
            onClick={() => setCreateDialogOpen(true)}
            className="h-10 px-5 rounded-xl font-bold text-[10px] uppercase tracking-widest shadow-lg shadow-primary/20 bg-primary hover:bg-primary/90 text-white transition-all active:scale-95"
          >
            <PlusCircle className="mr-2 h-4 w-4" />
            {t('Create Order')}
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4">
            <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary"><ShoppingCart className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Total Orders')}</p><h3 className="text-xl font-bold">{stats.total}</h3></div>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4">
            <div className="size-10 rounded-xl bg-warning/5 flex items-center justify-center text-warning"><Clock className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Active Orders')}</p><h3 className="text-xl font-bold">{stats.active}</h3></div>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4">
            <div className="size-10 rounded-xl bg-success/5 flex items-center justify-center text-success"><DollarSign className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Total Spend')}</p><h3 className="text-xl font-bold">${stats.totalSpend.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3></div>
          </Card>
        </div>
        
        {/* Unified Search */}
        <div className="flex flex-col xl:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="relative flex-1 w-full flex items-center px-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              placeholder={t('Search by Order ID or Supplier...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10 bg-white border-none shadow-sm rounded-2xl text-xs font-medium w-full"
            />
          </div>
        </div>

        {/* Main Table Card */}
        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <Table className="font-body w-full">
              <TableHeader className="bg-slate-50/50">
                <TableRow className="h-12 border-b border-slate-100 bg-slate-50/50">
                  <TableHead className="px-6 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[110px]">{t('Order ID')}</TableHead>
                  <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[130px]">{t('Date')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[120px]">{t('Status')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[80px]">{t('Items')}</TableHead>
                  <TableHead className="text-right text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[130px]">{t('Total Cost')}</TableHead>
                  <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50">{t('Location')}</TableHead>
                  <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50">{t('Supplier')}</TableHead>
                  <TableHead className="text-right pr-6 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[160px]">{t('Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedOrders.length > 0 ? (
                  paginatedOrders.map((order) => {
                    const currency = order.purchase_order_items?.[0]?.currency;
                    return (
                      <TableRow key={order.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-16">
                        <TableCell className="px-6 py-3 align-middle border-none">
                          <span className="font-bold text-foreground font-mono text-[10px]">#{order.id.substring(0, 8)}</span>
                        </TableCell>
                        <TableCell className="py-3 align-middle border-none">
                          <span className="text-[10px] font-bold text-slate-700">{format(new Date(order.order_date), 'dd/MM/yyyy')}</span>
                        </TableCell>
                        <TableCell className="py-3 align-middle border-none">
                          <div className="flex justify-center">
                            <Badge variant="outline" className={cn("text-[9px] font-bold uppercase rounded-md py-0.5 whitespace-nowrap", getStatusBadgeClasses(order.status))}>
                              {order.status}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="py-3 align-middle border-none text-center">
                          <span className="text-[10px] font-bold text-slate-600">{order.total_items}</span>
                        </TableCell>
                        <TableCell className="py-3 align-middle border-none text-right">
                          <span className="font-mono text-[10px] font-bold text-foreground">{formatCurrency(Number(order.total_cost || 0), currency)}</span>
                        </TableCell>
                        <TableCell className="py-3 align-middle border-none">
                          <span className="text-[10px] font-medium flex items-center gap-1 text-slate-600">
                            <MapPin className="h-3 w-3 text-muted-foreground opacity-60" />
                            {order.locations?.name || '—'}
                          </span>
                        </TableCell>
                        <TableCell className="py-3 align-middle border-none">
                          <span className="text-[10px] font-medium text-slate-600 truncate block max-w-[150px]">{order.supplier_info || '—'}</span>
                        </TableCell>
                        <TableCell className="py-3 align-middle border-none text-right pr-6">
                          <div className="flex items-center justify-end gap-0.5 opacity-50 group-hover:opacity-100 transition-opacity">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              onClick={() => openReceiveDialog(order)}
                              disabled={order.status === OrderStatus.Completed || order.status === OrderStatus.Cancelled}
                              title="Receive Items"
                              className="h-8 w-8 rounded-lg hover:bg-success/10 text-success"
                            >
                              <Package className="h-3.5 w-3.5" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              onClick={() => openViewDialog(order)} 
                              title="View Details"
                              className="h-8 w-8 rounded-lg hover:bg-primary/10 text-primary"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              onClick={() => openCancelDialog(order)}
                              disabled={order.status === OrderStatus.Completed || order.status === OrderStatus.Cancelled}
                              title="Cancel Order"
                              className="h-8 w-8 rounded-lg hover:bg-destructive/10 text-destructive"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              onClick={() => openDeleteDialog(order)}
                              className="h-8 w-8 rounded-lg text-destructive hover:text-destructive hover:bg-destructive/10"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="h-64 text-center text-slate-300 font-bold uppercase tracking-widest italic border-none">
                      {t('No purchase orders found.')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between px-6 py-4 border-t border-slate-50">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              {t('Page')} {page} {t('of')} {totalPages || 1} · {filteredOrders.length} {t('results')}
            </p>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Rows')}</span>
                <Select
                  value={String(rowsPerPage)}
                  onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}
                >
                  <SelectTrigger className="w-16 h-8 bg-slate-50 border-none shadow-sm rounded-lg text-[10px] font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-2xl">
                    <SelectItem value="10" className="text-xs">10</SelectItem>
                    <SelectItem value="25" className="text-xs">25</SelectItem>
                    <SelectItem value="50" className="text-xs">50</SelectItem>
                    <SelectItem value="100" className="text-xs">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="h-8 w-8 rounded-lg bg-white border-none shadow-sm"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="h-8 w-8 rounded-lg bg-white border-none shadow-sm"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
      
      {/* Create Order Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-6xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold text-slate-900 tracking-tight">{t('Create New Purchase Order')}</DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              {t('Select an approved Purchase Request to generate a Purchase Order from.')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-grow overflow-hidden">
             <CreateOrderDialog onOrderCreated={handleOrderCreated}/>
          </div>
        </DialogContent>
      </Dialog>

      {/* Receive Order Dialog */}
      {selectedOrder && (
        <Dialog open={isReceiveDialogOpen} onOpenChange={setReceiveDialogOpen}>
          <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900 tracking-tight">{t('Receive Items for Order')} #{selectedOrder.id.substring(0, 8)}</DialogTitle>
              <DialogDescription className="text-xs text-slate-400">
                {t('Record the quantity of items received for this purchase order.')}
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
          <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900 tracking-tight">{t('View Order')} #{selectedOrder.id.substring(0, 8)}</DialogTitle>
              <DialogDescription className="text-xs text-slate-400">
                {t('Review the details of this purchase order.')}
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
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-serif font-bold text-slate-900">{t('Are you absolutely sure?')}</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500">
              {t('This action will cancel Purchase Order')} #{selectedOrder?.id.substring(0, 8)}. 
              {t('This cannot be undone.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0 mt-4">
            <AlertDialogCancel className="rounded-xl font-bold h-10 hover:bg-slate-100">{t('Back')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancelConfirm} className="rounded-xl font-bold h-10 bg-destructive hover:bg-destructive/90 text-white shadow-lg">
              {t('Confirm Cancellation')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-serif font-bold text-slate-900">{t('Are you absolutely sure?')}</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500">
              {t('This action will permanently delete Purchase Order')} #{selectedOrder?.id.substring(0, 8)} {t('and all of its associated items. This action cannot be undone.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0 mt-4">
            <AlertDialogCancel className="rounded-xl font-bold h-10 hover:bg-slate-100">{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-xl font-bold h-10 bg-destructive hover:bg-destructive/90 text-white shadow-lg">
              {t('Delete Order')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </AppLayout>
  );
}
