
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { AssetMaintenance } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Edit, Trash2, Download, ArrowUpDown } from 'lucide-react';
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
import { MaintenanceForm } from '@/components/MaintenanceForm';
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import Link from 'next/link';
import { format } from 'date-fns';

function MaintenancesSkeleton() {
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

export function MaintenanceManagement() {
  const [loading, setLoading] = useState(true);
  const [maintenances, setMaintenances] = useState<AssetMaintenance[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedMaintenance, setSelectedMaintenance] = useState<AssetMaintenance | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [sortColumn, setSortColumn] = useState<keyof AssetMaintenance>('start_date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');


  const fetchMaintenances = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('asset_maintenances')
        .select('*, asset_parts(id, asset_name, item_code), suppliers(id, supplier_company_name)')
        .order('start_date', { ascending: false });

      if (error) throw error;
      setMaintenances(data as any[] || []);
    } catch (error) {
      toast({
        title: 'Error fetching maintenances',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMaintenances();
  }, []);
  
  const handleFormSubmitted = () => {
    fetchMaintenances();
    setFormOpen(false);
    setSelectedMaintenance(null);
  }

  const openEditDialog = (maintenance: AssetMaintenance) => {
    setSelectedMaintenance(maintenance);
    setFormOpen(true);
  };

  const openDeleteDialog = (maintenance: AssetMaintenance) => {
    setSelectedMaintenance(maintenance);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedMaintenance) return;

    try {
      const { error } = await supabase
        .from('asset_maintenances')
        .delete()
        .eq('id', selectedMaintenance.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: 'Maintenance record has been deleted.',
      });
      fetchMaintenances();
    } catch (error) {
      toast({
        title: 'Error deleting maintenance',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedMaintenance(null);
    }
  };
  
  const handleSort = (column: keyof AssetMaintenance) => {
    if (sortColumn === column) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  }

  const sortedMaintenances = useMemo(() => {
    return [...maintenances]
      .filter(m => 
        m.asset_parts?.asset_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.title?.toLowerCase().includes(searchQuery.toLowerCase())
      )
      .sort((a, b) => {
        const aValue = a[sortColumn];
        const bValue = b[sortColumn];

        if (aValue === bValue) return 0;
        if (aValue === null || aValue === undefined) return 1;
        if (bValue === null || bValue === undefined) return -1;
        
        const order = sortDirection === 'asc' ? 1 : -1;
        
        if (typeof aValue === 'number' && typeof bValue === 'number') return (aValue - bValue) * order;
        if (typeof aValue === 'string' && typeof bValue === 'string') return aValue.localeCompare(bValue) * order;

        return 0;
      });
  }, [maintenances, searchQuery, sortColumn, sortDirection]);

  const paginatedMaintenances = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return sortedMaintenances.slice(startIndex, startIndex + rowsPerPage);
  }, [sortedMaintenances, page, rowsPerPage]);

  const totalPages = Math.ceil(sortedMaintenances.length / rowsPerPage);

  if (loading) {
    return <MaintenancesSkeleton />;
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
        <h1 className="text-2xl font-bold">Asset Maintenances ({sortedMaintenances.length})</h1>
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
            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
            <Button asChild>
              <Link href="/asset/maintenances/new">
                <PlusCircle className="mr-2 h-4 w-4"/>New
              </Link>
            </Button>
          </div>
      </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4 w-[50px]"><Checkbox /></TableHead>
                <TableHead>ASSET</TableHead>
                <TableHead>TYPE</TableHead>
                <TableHead>NAME</TableHead>
                <TableHead>START DATE</TableHead>
                <TableHead>END DATE</TableHead>
                <TableHead>COST</TableHead>
                <TableHead>SUPPLIER</TableHead>
                <TableHead>NOTES</TableHead>
                <TableHead>ATTACHMENTS</TableHead>
                <TableHead className="text-center">EDIT</TableHead>
                <TableHead className="text-center">DELETE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedMaintenances.length > 0 ? (
                paginatedMaintenances.map((maintenance) => (
                  <TableRow key={maintenance.id}>
                    <TableCell className="px-4"><Checkbox /></TableCell>
                    <TableCell>
                      <Link href={`/asset/${maintenance.asset_id}`} className="font-medium text-primary hover:underline">
                        {maintenance.asset_parts?.item_code} - {maintenance.asset_parts?.asset_name}
                      </Link>
                    </TableCell>
                    <TableCell>{maintenance.maintenance_type}</TableCell>
                    <TableCell>{maintenance.title}</TableCell>
                    <TableCell>{maintenance.start_date ? format(new Date(maintenance.start_date), 'PPP') : '-'}</TableCell>
                    <TableCell>{maintenance.completion_date ? format(new Date(maintenance.completion_date), 'PPP') : '-'}</TableCell>
                    <TableCell>{maintenance.cost ? formatCurrency(maintenance.cost, maintenance.currency) : '-'}</TableCell>
                    <TableCell>{maintenance.suppliers?.supplier_company_name || '-'}</TableCell>
                    <TableCell>{maintenance.notes || '-'}</TableCell>
                    <TableCell>{'-'}</TableCell>
                    <TableCell className="text-center">
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(maintenance)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                    </TableCell>
                    <TableCell className="text-center">
                         <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(maintenance)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={12} className="h-24 text-center">
                    No maintenance records found.
                  </TableCell>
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
                <SelectItem value="10">10</SelectItem>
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
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{selectedMaintenance ? 'Edit Maintenance' : 'Create New Maintenance'}</DialogTitle>
            <DialogDescription>
              {selectedMaintenance ? `Update the details for this maintenance record.` : 'Fill out the form below to add a new maintenance record.'}
            </DialogDescription>
          </DialogHeader>
            <MaintenanceForm
                maintenance={selectedMaintenance}
                onFormSubmitted={handleFormSubmitted}
            />
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete this maintenance record.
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
    </div>
  );
}
