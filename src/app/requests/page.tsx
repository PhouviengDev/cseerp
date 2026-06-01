'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { PurchaseRequest, Location } from '@/types';
import { RequestStatus } from '@/types';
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
  PlusCircle, Search, Calendar as CalendarIcon, X, FilePlus, Eye, Edit, Trash2,
  ClipboardList, ChevronRight, Clock, CheckCircle2, FolderKanban, ChevronLeft
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import { CreateRequestDialog } from '@/components/CreateRequestDialog';
import { EditRequestDialog } from '@/components/EditRequestDialog';
import { ViewRequestDialog } from '@/components/ViewRequestDialog';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { CreateOrderDialog } from '@/components/CreateOrderDialog';
import Link from 'next/link';
import type { DateRange } from 'react-day-picker';
import { useLanguage } from '@/contexts/LanguageContext';


function RequestSkeleton() {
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

export default function RequestsPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isCreateOrderDialogOpen, setCreateOrderDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isViewDialogOpen, setViewDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<PurchaseRequest | null>(null);
  const router = useRouter();
  const { toast } = useToast();
  const { t } = useLanguage();
  const [allProjects, setAllProjects] = useState<any[]>([]);
  
  const [projectFilter, setProjectFilter] = useState('all');
  const [requestIdFilter, setRequestIdFilter] = useState('');
  const [dateFilter, setDateFilter] = useState<DateRange | undefined>();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);


  const fetchRequests = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('purchase_requests')
        .select(`
            *,
            locations ( name, code ),
            purchase_request_items ( * )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setRequests(data as any);
    } catch (error) {
      toast({
        title: 'Error fetching requests',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };
  
  const fetchProjects = async () => {
    try {
      const { data, error } = await supabase.from('projects').select('*').order('name', { ascending: true });
      if (error) throw error;
      setAllProjects(data || []);
    } catch (error) {
      toast({ title: 'Error fetching projects', description: (error as Error).message, variant: 'destructive' });
    }
  }


  useEffect(() => {
    const getSessionAndData = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      
      if (!session) {
        router.push('/login');
        return;
      }

      await Promise.all([
        fetchRequests(),
        fetchProjects()
      ]);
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
  
  const handleRequestCreated = () => {
    fetchRequests();
    setCreateDialogOpen(false);
  }
  
  const handleRequestUpdated = () => {
    fetchRequests();
    setEditDialogOpen(false);
    setSelectedRequest(null);
  }

  const handleRequestConfirmed = () => {
    fetchRequests();
    setViewDialogOpen(false);
    setSelectedRequest(null);
  }
  
  const handleOrderCreated = () => {
    fetchRequests();
    setCreateOrderDialogOpen(false);
    setSelectedRequest(null);
  }

  const openEditDialog = (request: PurchaseRequest) => {
    setSelectedRequest(request);
    setEditDialogOpen(true);
  }
  
  const openViewDialog = (request: PurchaseRequest) => {
    setSelectedRequest(request);
    setViewDialogOpen(true);
  }

  const openDeleteDialog = (request: PurchaseRequest) => {
    setSelectedRequest(request);
    setDeleteDialogOpen(true);
  };
  
  const openCreateOrderDialog = (request: PurchaseRequest) => {
    setSelectedRequest(request);
    setCreateOrderDialogOpen(true);
  }

  const handleDeleteConfirm = async () => {
    if (!selectedRequest) return;

    try {
      const { error: itemsError } = await supabase
        .from('purchase_request_items')
        .delete()
        .eq('purchase_request_id', selectedRequest.id);

      if (itemsError) throw itemsError;

      const { error: requestError } = await supabase
        .from('purchase_requests')
        .delete()
        .eq('id', selectedRequest.id);

      if (requestError) throw requestError;

      toast({
        title: 'Success!',
        description: `Request #${selectedRequest.id.substring(0,8)} and its items have been deleted.`,
      });
      fetchRequests();
    } catch (error) {
      toast({
        title: 'Error deleting request',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedRequest(null);
    }
  };

  const getStatusBadgeClasses = (status: RequestStatus) => {
    switch (status) {
      case RequestStatus.Completed:
        return 'bg-success/5 text-success border-success/20';
      case RequestStatus.Confirmed:
        return 'bg-primary/5 text-primary border-primary/20';
      case RequestStatus.Cancelled:
      case RequestStatus.Rejected:
        return 'bg-destructive/5 text-destructive border-destructive/20';
      case RequestStatus.Processing:
      case RequestStatus.Updated:
        return 'bg-warning/5 text-warning border-warning/20';
      default:
        return 'bg-slate-50 text-slate-500 border-slate-200';
    }
  };
  
  const filteredRequests = useMemo(() => {
    const selectedProjectName = projectFilter === 'all' ? null : allProjects.find(p => p.id === projectFilter)?.name;

    return requests.filter(req => {
      const reqIdMatch = req.id.substring(0, 8).toLowerCase().includes(requestIdFilter.toLowerCase());
      const projectMatch = projectFilter === 'all' || 
                           (selectedProjectName && (req as any).remarks?.includes(selectedProjectName)) || 
                           req.location_id === projectFilter;
      const reqDate = new Date(req.request_date);
      const reqDateStr = format(reqDate, 'yyyy-MM-dd');

      let dateMatch = true;
      if (dateFilter?.from) {
        if (dateFilter.to) {
           dateMatch = reqDateStr >= format(dateFilter.from, 'yyyy-MM-dd') && reqDateStr <= format(dateFilter.to, 'yyyy-MM-dd');
        } else {
           dateMatch = reqDateStr === format(dateFilter.from, 'yyyy-MM-dd');
        }
      }
      return reqIdMatch && projectMatch && dateMatch;
    });
  }, [requests, requestIdFilter, projectFilter, dateFilter, allProjects]);
  
  const paginatedRequests = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredRequests.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredRequests, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredRequests.length / rowsPerPage);

  const stats = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter(r => r.status === RequestStatus.Processing || r.status === RequestStatus.Updated || r.status === (RequestStatus as any).Pending || r.status === (RequestStatus as any).Draft).length;
    const completed = requests.filter(r => r.status === RequestStatus.Completed).length;
    return { total, pending, completed };
  }, [requests]);

  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <RequestSkeleton />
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
          <span className="text-primary opacity-60">{t('Purchase Requests')}</span>
        </div>

        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <ClipboardList className="h-8 w-8 text-primary" />
            {t('Purchase Requests')}
          </h1>
          <Button 
            onClick={() => setCreateDialogOpen(true)}
            className="h-10 px-5 rounded-xl font-bold text-[10px] uppercase tracking-widest shadow-lg shadow-primary/20 bg-primary hover:bg-primary/90 text-white transition-all active:scale-95"
          >
            <PlusCircle className="mr-2 h-4 w-4" />
            {t('Create Request')}
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4">
            <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary"><ClipboardList className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Total Requests')}</p><h3 className="text-xl font-bold">{stats.total}</h3></div>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4">
            <div className="size-10 rounded-xl bg-warning/5 flex items-center justify-center text-warning"><Clock className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Pending Review')}</p><h3 className="text-xl font-bold">{stats.pending}</h3></div>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4">
            <div className="size-10 rounded-xl bg-success/5 flex items-center justify-center text-success"><CheckCircle2 className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Completed')}</p><h3 className="text-xl font-bold">{stats.completed}</h3></div>
          </Card>
        </div>

        {/* Unified Search & Utility Bar */}
        <div className="flex flex-col xl:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="relative flex-1 w-full flex items-center px-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              placeholder={t('Filter by Request ID...')}
              value={requestIdFilter}
              onChange={(e) => setRequestIdFilter(e.target.value)}
              className="pl-10 h-10 bg-white border-none shadow-sm rounded-2xl text-xs font-medium w-full"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 px-1">
            <Select value={projectFilter} onValueChange={setProjectFilter}>
              <SelectTrigger className="h-10 w-44 bg-white border-none shadow-sm rounded-xl text-[10px] font-bold uppercase tracking-wider">
                <SelectValue placeholder="Project" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                <SelectItem value="all" className="text-xs">{t('All Projects')}</SelectItem>
                {allProjects.map(proj => (
                  <SelectItem key={proj.id} value={proj.id} className="text-xs">{proj.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={'outline'}
                  className={cn(
                    'h-10 w-[200px] justify-start text-left font-normal bg-white border-none shadow-sm rounded-xl text-[10px] font-bold uppercase tracking-wider',
                    !dateFilter && 'text-muted-foreground'
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {dateFilter?.from ? (
                    dateFilter.to ? (
                      <>
                        {format(dateFilter.from, 'LLL dd, y')} -{' '}
                        {format(dateFilter.to, 'LLL dd, y')}
                      </>
                    ) : (
                      format(dateFilter.from, 'LLL dd, y')
                    )
                  ) : (
                    <span>{t('Filter by date')}</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 rounded-[2rem] border-none shadow-2xl overflow-hidden" align="end">
                <Calendar
                  mode="range"
                  defaultMonth={dateFilter?.from}
                  selected={dateFilter}
                  onSelect={setDateFilter}
                  numberOfMonths={2}
                  initialFocus
                  className="bg-white"
                />
              </PopoverContent>
            </Popover>
            {dateFilter?.from && (
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-8 w-8 rounded-full hover:bg-destructive/10 text-slate-400 hover:text-destructive"
                onClick={() => setDateFilter(undefined)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Main Table Card */}
        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <Table className="font-body w-full">
              <TableHeader className="bg-slate-50/50">
                <TableRow className="h-12 border-b border-slate-100 bg-slate-50/50">
                  <TableHead className="px-6 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[110px]">{t('Request ID')}</TableHead>
                  <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[130px]">{t('Date')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[80px]">{t('Items')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[120px]">{t('Status')}</TableHead>
                  <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50">{t('Submitted By')}</TableHead>
                  <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50">{t('Confirmed By')}</TableHead>
                  <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50">{t('Project')}</TableHead>
                  <TableHead className="text-right pr-6 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[160px]">{t('Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRequests.length > 0 ? (
                  paginatedRequests.map((request) => (
                    <TableRow key={request.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-16">
                      <TableCell className="px-6 py-3 align-middle border-none">
                        <span className="font-bold text-foreground font-mono text-[10px]">#{request.id.substring(0, 8)}</span>
                      </TableCell>
                      <TableCell className="py-3 align-middle border-none">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-slate-700">{format(new Date(request.request_date), 'dd/MM/yyyy')}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 align-middle border-none text-center">
                        <span className="text-[10px] font-bold text-slate-600">{request.total_items}</span>
                      </TableCell>
                      <TableCell className="py-3 align-middle border-none">
                        <div className="flex justify-center">
                          <Badge variant="outline" className={cn("text-[9px] font-bold uppercase rounded-md py-0.5 whitespace-nowrap", getStatusBadgeClasses(request.status))}>
                            {request.status}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 align-middle border-none">
                        <span className="text-[10px] font-medium text-slate-600">{request.submitted_by || '—'}</span>
                      </TableCell>
                      <TableCell className="py-3 align-middle border-none">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-medium text-slate-600">{request.approved_by || '—'}</span>
                          {request.approved_date && (
                            <span className="text-[9px] text-slate-400">{format(new Date(request.approved_date), 'dd/MM/yy')}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 align-middle border-none">
                        <span className="text-[10px] font-medium flex items-center gap-1 text-slate-600">
                          <FolderKanban className="h-3 w-3 text-muted-foreground opacity-60" />
                          {((request as any).remarks && String((request as any).remarks).startsWith('Destination Project: ')) 
                            ? String((request as any).remarks).replace('Destination Project: ', '') 
                            : request.locations?.name || '—'}
                        </span>
                      </TableCell>
                      <TableCell className="py-3 align-middle border-none text-right pr-6">
                        <div className="flex items-center justify-end gap-0.5 opacity-50 group-hover:opacity-100 transition-opacity">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => openViewDialog(request)} 
                            title="View & Confirm"
                            className="h-8 w-8 rounded-lg hover:bg-primary/10 text-primary"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => openEditDialog(request)}
                            disabled={[RequestStatus.Confirmed, RequestStatus.Completed, RequestStatus.Cancelled].includes(request.status)}
                            title="Edit"
                            className="h-8 w-8 rounded-lg hover:bg-slate-100"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => openCreateOrderDialog(request)}
                            disabled={request.status !== RequestStatus.Confirmed && request.status !== RequestStatus.Processing}
                            title="Create Purchase Order"
                            className="h-8 w-8 rounded-lg hover:bg-success/10 text-success"
                          >
                            <FilePlus className="h-3.5 w-3.5" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => openDeleteDialog(request)} 
                            className="h-8 w-8 rounded-lg text-destructive hover:text-destructive hover:bg-destructive/10" 
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="h-64 text-center text-slate-300 font-bold uppercase tracking-widest italic border-none">
                      {t('No requests found matching your criteria.')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between px-6 py-4 border-t border-slate-50">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              {t('Page')} {page} {t('of')} {totalPages || 1} · {filteredRequests.length} {t('results')}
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
      
      {/* Create Request Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold text-slate-900 tracking-tight">{t('Create New Purchase Request')}</DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              {t('Add items to your purchase request below.')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-grow overflow-hidden">
              <CreateRequestDialog onRequestCreated={handleRequestCreated}/>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Request Dialog */}
      {selectedRequest && (
        <Dialog open={isViewDialogOpen} onOpenChange={setViewDialogOpen}>
          <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900 tracking-tight">{t('View Purchase Request')} #{selectedRequest.id.substring(0, 8)}</DialogTitle>
              <DialogDescription className="text-xs text-slate-400">
                {t('Details of the purchase request. Approve or reject below.')}
              </DialogDescription>
            </DialogHeader>
            <div className="flex-grow overflow-hidden">
              <ViewRequestDialog
                requestId={selectedRequest.id}
                onRequestConfirmed={handleRequestConfirmed}
              />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Request Dialog */}
      {selectedRequest && (
        <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900 tracking-tight">{t('Update Purchase Request')} #{selectedRequest.id.substring(0, 8)}</DialogTitle>
              <DialogDescription className="text-xs text-slate-400">
                {t('Update item quantities and prices below.')}
              </DialogDescription>
            </DialogHeader>
            <div className="flex-grow overflow-hidden">
              <EditRequestDialog 
                request={selectedRequest} 
                onRequestUpdated={handleRequestUpdated} 
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
      
      {/* Create Order Dialog */}
      {selectedRequest && (
        <Dialog open={isCreateOrderDialogOpen} onOpenChange={setCreateOrderDialogOpen}>
          <DialogContent className="max-w-6xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900 tracking-tight">{t('Create New Purchase Order')}</DialogTitle>
              <DialogDescription className="text-xs text-slate-400">
                Select items from confirmed Purchase Request #{selectedRequest.id.substring(0, 8)} to generate a Purchase Order.
              </DialogDescription>
            </DialogHeader>
            <div className="flex-grow overflow-hidden">
                <CreateOrderDialog 
                    requests={[selectedRequest]}
                    onOrderCreated={handleOrderCreated}
                />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-serif font-bold text-slate-900">{t('Are you absolutely sure?')}</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500">
              {t('This action cannot be undone. This will permanently delete request')}
              #{selectedRequest?.id.substring(0, 8)} {t('and all its items.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0 mt-4">
            <AlertDialogCancel className="rounded-xl font-bold h-10 hover:bg-slate-100">{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-xl font-bold h-10 bg-destructive hover:bg-destructive/90 text-white shadow-lg">
              {t('Delete Request')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </AppLayout>
  );
}
