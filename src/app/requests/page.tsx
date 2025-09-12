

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
import { MoreHorizontal, PlusCircle, Search, Calendar as CalendarIcon, X, FilePlus } from 'lucide-react';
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


function RequestSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(11)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(11)].map((_, j) => (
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
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  
  // Filter states
  const [locationFilter, setLocationFilter] = useState('all');
  const [requestIdFilter, setRequestIdFilter] = useState('');
  const [dateFilter, setDateFilter] = useState<Date | null>(null);

  // Pagination state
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
            purchase_request_items (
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
  
  const fetchLocations = async () => {
    try {
      const { data, error } = await supabase.from('locations').select('*').order('name', { ascending: true });
      if (error) throw error;
      setAllLocations(data || []);
    } catch (error) {
      toast({ title: 'Error fetching locations', description: (error as Error).message, variant: 'destructive' });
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
        fetchLocations()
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
    fetchRequests(); // Refetch requests to update their status
    setCreateOrderDialogOpen(false);
    setSelectedRequest(null);
    // Do not navigate away, user might want to create another PO from the same PR
    // router.push('/order'); 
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
      // First, delete all items associated with the request
      const { error: itemsError } = await supabase
        .from('purchase_request_items')
        .delete()
        .eq('purchase_request_id', selectedRequest.id);

      if (itemsError) throw itemsError;

      // Then, delete the request itself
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

  const getStatusBadgeVariant = (status: RequestStatus): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' => {
    switch (status) {
      case RequestStatus.Completed:
        return 'success';
      case RequestStatus.Confirmed:
        return 'default';
      case RequestStatus.Cancelled:
      case RequestStatus.Rejected:
        return 'destructive';
      case RequestStatus.Processing:
      case RequestStatus.Updated:
        return 'warning';
      default:
        return 'secondary';
    }
  };
  
  const filteredRequests = useMemo(() => {
    return requests.filter(req => {
      const reqIdMatch = req.id.substring(0, 8).toLowerCase().includes(requestIdFilter.toLowerCase());
      
      const locationMatch = locationFilter === 'all' || req.location_id === locationFilter;

      const dateMatch = !dateFilter || format(new Date(req.request_date), 'yyyy-MM-dd') === format(dateFilter, 'yyyy-MM-dd');
      return reqIdMatch && locationMatch && dateMatch;
    });
  }, [requests, requestIdFilter, locationFilter, dateFilter]);
  
    // Pagination logic
  const paginatedRequests = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredRequests.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredRequests, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredRequests.length / rowsPerPage);

  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <RequestSkeleton />
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
          <h1 className="text-2xl font-bold">Purchase Requests</h1>
          <div className="flex items-center gap-2 flex-wrap">
            <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <PlusCircle className="mr-2" />
                  Create Request
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
                <DialogHeader>
                  <DialogTitle>Create New Purchase Request</DialogTitle>
                  <DialogDescription>
                    Add items to your purchase request below.
                  </DialogDescription>
                </DialogHeader>
                <div className="flex-grow overflow-hidden">
                    <CreateRequestDialog onRequestCreated={handleRequestCreated}/>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 mb-4 p-4 bg-muted/50 rounded-lg">
            <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Filter by Request ID..."
                    value={requestIdFilter}
                    onChange={(e) => setRequestIdFilter(e.target.value)}
                    className="pl-10"
                />
            </div>
            <div className="flex-1 min-w-[200px]">
                <Select value={locationFilter} onValueChange={setLocationFilter}>
                    <SelectTrigger>
                        <SelectValue placeholder="Filter by Location..." />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Locations</SelectItem>
                        {allLocations.map(loc => (
                            <SelectItem key={loc.id} value={loc.id}>
                                {loc.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
             <div className="relative flex-1 min-w-[200px]">
                 <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant={'outline'}
                        className={cn(
                          'w-full justify-start text-left font-normal',
                          !dateFilter && 'text-muted-foreground'
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {dateFilter ? format(dateFilter, 'PPP') : <span>Filter by date...</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={dateFilter}
                        onSelect={setDateFilter}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  {dateFilter && (
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6"
                        onClick={() => setDateFilter(null)}
                      >
                        <X className="h-4 w-4"/>
                      </Button>
                  )}
            </div>
        </div>
        <div className="rounded-md border">
          <div className="relative w-full overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request ID</TableHead>
                  <TableHead>Request Date</TableHead>
                  <TableHead>Total Items</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted By</TableHead>
                  <TableHead>Updated By</TableHead>
                  <TableHead>Updated Date</TableHead>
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
                    <TableCell colSpan={11} className="h-24 text-center">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : paginatedRequests.length > 0 ? (
                  paginatedRequests.map((request) => (
                    <TableRow key={request.id}>
                      <TableCell className="font-mono">#{request.id.substring(0, 8)}</TableCell>
                      <TableCell>{format(new Date(request.request_date), 'PPP')}</TableCell>
                      <TableCell>{request.total_items}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(request.status)}>
                          {request.status}
                        </Badge>
                      </TableCell>
                       <TableCell>{request.submitted_by || 'N/A'}</TableCell>
                       <TableCell>{request.updated_by || 'N/A'}</TableCell>
                       <TableCell>{request.updated_date ? format(new Date(request.updated_date), 'Pp') : 'N/A'}</TableCell>
                       <TableCell>{request.approved_by || 'N/A'}</TableCell>
                       <TableCell>{request.approved_date ? format(new Date(request.approved_date), 'Pp') : 'N/A'}</TableCell>
                       <TableCell>{request.locations?.name || 'N/A'}</TableCell>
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
                            <DropdownMenuItem onClick={() => openViewDialog(request)}>View & Confirm</DropdownMenuItem>
                            <DropdownMenuItem 
                                onClick={() => openEditDialog(request)}
                                disabled={[RequestStatus.Confirmed, RequestStatus.Completed, RequestStatus.Cancelled].includes(request.status)}
                            >
                                Edit
                            </DropdownMenuItem>
                             <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                onClick={() => openCreateOrderDialog(request)}
                                disabled={request.status !== RequestStatus.Confirmed && request.status !== RequestStatus.Processing}
                              >
                                <FilePlus className="mr-2 h-4 w-4" />
                                Create Purchase Order
                              </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openDeleteDialog(request)} className="text-red-600">Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={11} className="h-24 text-center">
                      No requests found matching your criteria.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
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
      
      {/* View Request Dialog */}
      {selectedRequest && (
        <Dialog open={isViewDialogOpen} onOpenChange={setViewDialogOpen}>
          <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle>View Purchase Request #{selectedRequest.id.substring(0, 8)}</DialogTitle>
              <DialogDescription>
                Details of the purchase request. Approve or reject below.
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
          <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle>Update Purchase Request #{selectedRequest.id.substring(0, 8)}</DialogTitle>
              <DialogDescription>
                Update item quantities and prices below.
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
          <DialogContent className="max-w-6xl max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle>Create New Purchase Order</DialogTitle>
              <DialogDescription>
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
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete request
              #{selectedRequest?.id.substring(0, 8)} and all its items.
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
