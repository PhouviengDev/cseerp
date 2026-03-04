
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
import { PlusCircle, Search, Edit, Trash2, Columns, Filter, Download } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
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
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { format } from 'date-fns';
import { CreateAccessoryForm } from '@/components/CreateAccessoryForm';
import { EditAccessoryForm } from '@/components/EditAccessoryForm';
import { CheckoutForm } from '@/components/CheckoutForm';
import { CheckinForm } from '@/components/CheckinForm';
import Link from 'next/link';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const formatCurrency = (amount: number | null | undefined, currency?: string | null) => {
    if (amount == null) amount = 0;
    if (currency === 'LAK') {
        return `${amount.toLocaleString('en-US')} ₭`;
    }
    if (currency === 'THB') {
        return `${amount.toLocaleString('en-US')} ฿`;
    }
    return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

type Accessory = SparePart;

type AccessorySummary = Accessory & {
  total_count: number;
  available_count: number;
};

function AccessoriesSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="flex justify-between mb-4">
        <Skeleton className="h-10 w-64" />
        <div className="flex gap-2">
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(21)].map((_, i) => (
                <TableHead key={i}><Skeleton className="h-5 w-full" /></TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(21)].map((_, j) => (
                  <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default function AccessoriesPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [allAccessories, setAllAccessories] = useState<Accessory[]>([]);
  const [accessorySummaries, setAccessorySummaries] = useState<AccessorySummary[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedAccessory, setSelectedAccessory] = useState<Accessory | null>(null);
  const [isCheckoutDialogOpen, setCheckoutDialogOpen] = useState(false);
  const [isCheckinDialogOpen, setCheckinDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const router = useRouter();
  const { toast } = useToast();

  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedAccessorySummary, setSelectedAccessorySummary] = useState<AccessorySummary | null>(null);


  const fetchAccessories = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('accessories')
        .select('*, groups(categories(name)), locations(name), departments(name)');

      if (error) throw error;
      if (!data) {
        setAllAccessories([]);
        setAccessorySummaries([]);
        setLoading(false);
        return;
      }
      
      setAllAccessories(data as Accessory[]);

      const aggregated = new Map<string, { representative: Accessory, total_count: number, available_count: number }>();
      
      for (const item of data as Accessory[]) {
        if (!item.item_code) continue;

        if (aggregated.has(item.item_code)) {
          const entry = aggregated.get(item.item_code)!;
          entry.total_count += 1;
          if (!item.owner) {
            entry.available_count += 1;
          }
        } else {
          aggregated.set(item.item_code, {
            representative: item,
            total_count: 1,
            available_count: item.owner ? 0 : 1,
          });
        }
      }

      const summaries: AccessorySummary[] = Array.from(aggregated.values()).map(summary => ({
        ...summary.representative,
        total_count: summary.total_count,
        available_count: summary.available_count,
      }));
      
      setAccessorySummaries(summaries);

    } catch (error) {
      toast({
        title: 'Error fetching accessories',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
        return;
      }
      await fetchAccessories();
    };
    getSessionAndData();
  }, [router, toast]);

  const handleAccessoryCreated = () => {
    fetchAccessories();
    setCreateDialogOpen(false);
  }
  
  const handleAccessoryUpdated = () => {
    fetchAccessories();
    setEditDialogOpen(false);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedAccessorySummary || !selectedAccessorySummary.item_code) return;

    try {
      const { error } = await supabase
        .from('accessories')
        .delete()
        .eq('item_code', selectedAccessorySummary.item_code);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Accessory "${selectedAccessorySummary.item_name}" and all its items have been deleted.`,
      });
      fetchAccessories();
    } catch (error) {
      toast({
        title: 'Error deleting accessory',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedAccessorySummary(null);
    }
  };


  const handleActionComplete = () => {
    fetchAccessories();
    setCheckoutDialogOpen(false);
    setCheckinDialogOpen(false);
    setSelectedAccessory(null);
  };
  
  const openCheckoutDialog = (summaryItem: AccessorySummary) => {
    const itemToCheckOut = allAccessories.find(acc => acc.item_code === summaryItem.item_code && !acc.owner);
    if (itemToCheckOut) {
      setSelectedAccessory(itemToCheckOut);
      setCheckoutDialogOpen(true);
    } else {
      toast({ title: 'No available items', description: 'All items of this type are currently checked out.', variant: 'destructive' });
    }
  };

  const openCheckinDialog = (summaryItem: AccessorySummary) => {
    const itemToCheckIn = allAccessories.find(acc => acc.item_code === summaryItem.item_code && !!acc.owner);
     if (itemToCheckIn) {
      setSelectedAccessory(itemToCheckIn);
      setCheckinDialogOpen(true);
    } else {
      toast({ title: 'No items to check in', description: 'No items of this type are currently checked out.', variant: 'destructive' });
    }
  };
  
  const openEditDialog = (summary: AccessorySummary) => {
    setSelectedAccessorySummary(summary);
    setEditDialogOpen(true);
  };

  const openDeleteDialog = (summary: AccessorySummary) => {
    setSelectedAccessorySummary(summary);
    setDeleteDialogOpen(true);
  };


  const filteredSummaries = useMemo(() => {
    return accessorySummaries.filter(summary => 
      summary.item_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      summary.model_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      summary.manufacturer?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      summary.supplier?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [accessorySummaries, searchQuery]);

  const paginatedSummaries = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredSummaries.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredSummaries, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredSummaries.length / rowsPerPage);

  if (loading || !session) {
    return <AppLayout session={session}><AccessoriesSkeleton /></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
          <h1 className="text-2xl font-bold">Accessories ({filteredSummaries.length})</h1>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full sm:w-auto"
                />
            </div>
            <Button variant="outline" disabled><Edit className="mr-2 h-4 w-4"/>Bulk Edit</Button>
            <Button variant="outline" disabled><Columns className="mr-2 h-4 w-4"/>Columns</Button>
            <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4"/>Filter</Button>
            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
            <Button onClick={() => setCreateDialogOpen(true)}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
            <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Create Accessory</DialogTitle>
                    <DialogDescription>Fill out the form below to add a new accessory.</DialogDescription>
                </DialogHeader>
                <CreateAccessoryForm onAccessoryCreated={handleAccessoryCreated} />
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px] px-4"><Checkbox /></TableHead>
                <TableHead>Image</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Available</TableHead>
                <TableHead>Checkout</TableHead>
                <TableHead>Checkin</TableHead>
                <TableHead>Model Number</TableHead>
                <TableHead>Purchase Date</TableHead>
                <TableHead>Purchase Cost</TableHead>
                <TableHead>Order Number</TableHead>
                <TableHead>Min Qty</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Manufacturer</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>IMEI Number</TableHead>
                <TableHead>Operating System</TableHead>
                <TableHead>Storage Size</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead className="text-center">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedSummaries.length > 0 ? paginatedSummaries.map(summary => (
                <TableRow key={summary.id}>
                  <TableCell className="px-4"><Checkbox /></TableCell>
                  <TableCell>
                    <Link href={`/asset/accessories/${summary.item_code}`}>
                      <img src={summary.image_url || 'https://placehold.co/60'} alt={summary.item_name || 'Accessory'} className="w-10 h-10 object-cover rounded-md" />
                    </Link>
                  </TableCell>
                  <TableCell className="font-medium">
                    <Link href={`/asset/accessories/${summary.item_code}`} className="text-primary hover:underline">
                      {summary.item_name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span>{summary.available_count}/{summary.total_count}</span>
                      <Progress value={(summary.available_count / summary.total_count) * 100} className="w-20" />
                    </div>
                  </TableCell>
                  <TableCell>
                    <Button 
                      variant="outline" 
                      size="icon" 
                      className="h-8 w-8 rounded-full border-green-200 bg-green-50/50 text-green-600 hover:bg-green-100 hover:text-green-700 transition-all shadow-sm" 
                      onClick={() => openCheckoutDialog(summary)} 
                      disabled={summary.available_count === 0}
                    >
                      {'>'}
                    </Button>
                  </TableCell>
                  <TableCell>
                     <Button 
                       variant="outline" 
                       size="icon" 
                       className="h-8 w-8 rounded-full border-blue-200 bg-blue-50/50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 transition-all shadow-sm" 
                       onClick={() => openCheckinDialog(summary)} 
                       disabled={summary.available_count === summary.total_count}
                     >
                      {'<'}
                    </Button>
                  </TableCell>
                  <TableCell>{summary.model_number || '-'}</TableCell>
                  <TableCell>{summary.purchase_date ? format(new Date(summary.purchase_date), 'PP') : '-'}</TableCell>
                  <TableCell>{summary.purchase_value ? formatCurrency(summary.purchase_value, summary.original_currency) : '-'}</TableCell>
                  <TableCell>{summary.order_number || '-'}</TableCell>
                  <TableCell>{summary.minimum_quantity || '-'}</TableCell>
                  <TableCell><Link href="#" className="text-primary hover:underline">{summary.groups?.categories?.name || '-'}</Link></TableCell>
                  <TableCell>{summary.manufacturer || '-'}</TableCell>
                  <TableCell><Link href="#" className="text-primary hover:underline">{summary.supplier || '-'}</Link></TableCell>
                  <TableCell><Link href="#" className="text-primary hover:underline">{summary.locations?.name || '-'}</Link></TableCell>
                  <TableCell>{summary.departments?.name || '-'}</TableCell>
                  <TableCell>{summary.serial_number || '-'}</TableCell>
                  <TableCell>{summary.operating_system || '-'}</TableCell>
                  <TableCell>{summary.storage_size || '-'}</TableCell>
                  <TableCell>{summary.notes || '-'}</TableCell>
                   <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-2">
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(summary)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(summary)} className="text-destructive hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                </TableRow>
              )) : (
                <TableRow>
                  <TableCell colSpan={21} className="h-24 text-center">No accessories found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        
        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Show</span>
            <Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}>
              <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectContent>
            </Select>
            <span>items per page</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>{'< Prev'}</Button>
            <span>{page} of {totalPages || 1}</span>
            <Button variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>{'Next >'}</Button>
          </div>
        </div>
      </div>
      
      {selectedAccessory && (
        <>
            <Dialog open={isCheckoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader><DialogTitle>Checkout: {selectedAccessory.item_name}</DialogTitle><DialogDescription>Fill out the form to checkout this accessory.</DialogDescription></DialogHeader>
                    <CheckoutForm part={selectedAccessory} onCheckout={handleActionComplete} tableName="accessories" />
                </DialogContent>
            </Dialog>
            <Dialog open={isCheckinDialogOpen} onOpenChange={setCheckinDialogOpen}>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader><DialogTitle>Check-in: {selectedAccessory.item_name}</DialogTitle><DialogDescription>Check this accessory back into inventory.</DialogDescription></DialogHeader>
                    <CheckinForm part={selectedAccessory} onCheckin={handleActionComplete} tableName="accessories" />
                </DialogContent>
            </Dialog>
        </>
      )}

      {selectedAccessorySummary && (
        <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
                <DialogTitle>Edit Accessory: {selectedAccessorySummary.item_name}</DialogTitle>
                <DialogDescription>
                Update the definition for this accessory. Changes will apply to all items with this item code.
                </DialogDescription>
            </DialogHeader>
            <EditAccessoryForm accessory={selectedAccessorySummary} onAccessoryUpdated={handleAccessoryUpdated} />
            </DialogContent>
        </Dialog>
      )}

        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete all {selectedAccessorySummary?.total_count} items of "{selectedAccessorySummary?.item_name}".
                </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteConfirm}>Delete</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

    </AppLayout>
  );
}
