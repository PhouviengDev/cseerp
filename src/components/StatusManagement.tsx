'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Status } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { MoreHorizontal, PlusCircle, Search, Edit, Trash2, Download } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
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
import { Label } from '@/components/ui/label';
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Badge } from './ui/badge';
import Papa from 'papaparse';
import { Textarea } from './ui/textarea';

type StatusWithCount = Status & {
  assets_count: number;
};

function StatusesSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(9)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(9)].map((_, j) => (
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

export function StatusManagement() {
  const [loading, setLoading] = useState(true);
  const [statuses, setStatuses] = useState<StatusWithCount[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<Status | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const [name, setName] = useState('');
  const [statusType, setStatusType] = useState<'pending' | 'deployable' | 'undeployable' | 'archived' | 'deployed' | 'missing' | 'disposed' | 'repaired' | 'broken' | 'lost_or_stolen' | undefined>(undefined);
  const [notes, setNotes] = useState('');

  const fetchStatuses = async () => {
    try {
      setLoading(true);
      const { data: statusesData, error: statusesError } = await supabase
        .from('statuses')
        .select('*')
        .order('name', { ascending: true });

      if (statusesError) throw statusesError;

      const countPromises = (statusesData || []).map(status => {
        if (status.name === 'Deployed') {
          return supabase.from('asset_parts').select('id', { count: 'exact', head: true }).not('owner', 'is', null);
        } else if (status.name === 'Ready to Deploy') {
          return supabase.from('asset_parts').select('id', { count: 'exact', head: true }).is('owner', null).or('status.is.null,status.eq.Ready to Deploy');
        } else {
          return supabase.from('asset_parts').select('id', { count: 'exact', head: true }).eq('status', status.name);
        }
      });
      
      const countsResults = await Promise.all(countPromises);
      
      const statusesWithCounts = (statusesData || []).map((status, index) => ({
        ...status,
        assets_count: countsResults[index].count || 0,
      }));

      setStatuses(statusesWithCounts);
    } catch (error) {
      toast({
        title: 'Error fetching statuses',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatuses();
  }, []);
  
  const handleFormSubmitted = () => {
    fetchStatuses();
    setFormOpen(false);
    setSelectedStatus(null);
  }

  const openCreateDialog = () => {
    setSelectedStatus(null);
    setName('');
    setStatusType(undefined);
    setNotes('');
    setFormOpen(true);
  };

  const openEditDialog = (status: Status) => {
    setSelectedStatus(status);
    setName(status.name);
    setStatusType(status.status_type);
    setNotes(status.notes || '');
    setFormOpen(true);
  };

  const openDeleteDialog = (status: Status) => {
    setSelectedStatus(status);
    setDeleteDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !statusType) {
        toast({ title: 'Validation Error', description: 'Name and Type are required.', variant: 'destructive'});
        return;
    }

    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('You must be logged in.');
        
        const dataToSave = { name, status_type: statusType, notes, user_id: user.id };

        if (selectedStatus) {
            const { error } = await supabase.from('statuses').update(dataToSave).eq('id', selectedStatus.id);
            if (error) throw error;
            toast({ title: 'Success!', description: 'Status has been updated.'});
        } else {
            const { error } = await supabase.from('statuses').insert(dataToSave);
            if (error) throw error;
            toast({ title: 'Success!', description: 'New status has been created.'});
        }
        handleFormSubmitted();
    } catch(error) {
        toast({ title: 'Error saving status', description: (error as Error).message, variant: 'destructive'});
    }
  };

  const handleDeleteConfirm = async () => {
    if (!selectedStatus) return;

    try {
      const { error } = await supabase
        .from('statuses')
        .delete()
        .eq('id', selectedStatus.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Status "${selectedStatus.name}" has been deleted.`,
      });
      fetchStatuses();
    } catch (error) {
      toast({
        title: 'Error deleting status',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedStatus(null);
    }
  };
  
  const handleExport = () => {
    if (statuses.length === 0) {
      toast({ title: 'No data to export' });
      return;
    }
    const dataToExport = searchQuery ? filteredStatuses : statuses;
    const csv = Papa.unparse(dataToExport.map(s => ({ Name: s.name, Type: s.status_type, Notes: s.notes, Assets: s.assets_count })));
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'statuses_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful' });
  };

  const filteredStatuses = useMemo(() => {
    return statuses.filter(status => 
      status.name?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [statuses, searchQuery]);

  const paginatedStatuses = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredStatuses.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredStatuses, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredStatuses.length / rowsPerPage);

  const getBadgeVariant = (type?: string | null): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' => {
    switch (type) {
        case 'archived': return 'secondary';
        case 'undeployable':
        case 'missing':
        case 'disposed':
        case 'broken':
        case 'lost_or_stolen':
            return 'destructive';
        case 'deployed': return 'default';
        case 'pending':
        case 'repaired':
            return 'warning';
        case 'deployable': return 'success';
        default: return 'outline';
    }
  };
  const titleCase = (str: string) => str.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  if (loading) {
    return <StatusesSkeleton />;
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
        <h1 className="text-2xl font-bold">Statuses ({filteredStatuses.length})</h1>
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
            <Button variant="outline" onClick={handleExport}><Download className="mr-2 h-4 w-4"/>Export</Button>
            <Button onClick={openCreateDialog}>
                <PlusCircle className="mr-2 h-4 w-4"/>New
            </Button>
          </div>
      </div>
        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4 w-[50px]"><Checkbox/></TableHead>
                <TableHead>NAME</TableHead>
                <TableHead>TYPE</TableHead>
                <TableHead>SHOW IN NAV</TableHead>
                <TableHead>NOTES</TableHead>
                <TableHead>ASSETS</TableHead>
                <TableHead className="text-center">EDIT</TableHead>
                <TableHead className="text-center">DELETE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedStatuses.length > 0 ? (
                paginatedStatuses.map((status) => (
                  <TableRow key={status.id}>
                    <TableCell className="px-4"><Checkbox /></TableCell>
                    <TableCell className="font-medium">{status.name}</TableCell>
                    <TableCell>
                      <Badge variant={getBadgeVariant(status.status_type)}>
                          <div className="h-2 w-2 rounded-full mr-2" style={{ backgroundColor: `hsl(var(--${getBadgeVariant(status.status_type)}))` }}/>
                          {status.status_type ? titleCase(status.status_type) : 'N/A'}
                      </Badge>
                    </TableCell>
                    <TableCell>{status.show_in_nav ? 'x' : ''}</TableCell>
                    <TableCell>{status.notes || '-'}</TableCell>
                    <TableCell>{status.assets_count}</TableCell>
                    <TableCell className="text-center">
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(status)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                    </TableCell>
                    <TableCell className="text-center">
                         <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(status)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center">
                    No statuses found.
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
      
      {/* Create/Edit Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>{selectedStatus ? 'Edit Status' : 'Create New Status'}</DialogTitle>
              <DialogDescription>Fill out the form below.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="name" className="text-right">Name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} className="col-span-3" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="status_type" className="text-right">Type</Label>
                <Select value={statusType} onValueChange={(v) => setStatusType(v as any)}>
                    <SelectTrigger className="col-span-3"><SelectValue placeholder="Select a type" /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="deployable">Deployable</SelectItem>
                        <SelectItem value="undeployable">Undeployable</SelectItem>
                        <SelectItem value="deployed">Deployed</SelectItem>
                        <SelectItem value="archived">Archived</SelectItem>
                        <SelectItem value="missing">Missing</SelectItem>
                        <SelectItem value="disposed">Disposed</SelectItem>
                        <SelectItem value="repaired">Repaired</SelectItem>
                        <SelectItem value="broken">Broken</SelectItem>
                        <SelectItem value="lost_or_stolen">Lost or Stolen</SelectItem>
                    </SelectContent>
                </Select>
              </div>
               <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="notes" className="text-right">Notes</Label>
                <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="col-span-3" />
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
              <Button type="submit">{selectedStatus ? 'Save Changes' : 'Create Status'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the status "{selectedStatus?.name}".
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