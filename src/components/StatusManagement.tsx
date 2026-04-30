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
import { PlusCircle, Search, Edit, Trash2, Download, ChevronRight, Activity, Save, Loader2, Info, MessageSquare, LayoutGrid } from 'lucide-react';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from './ui/badge';
import Papa from 'papaparse';
import { Textarea } from './ui/textarea';
import { Card, CardContent } from './ui/card';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type StatusWithCount = Status & {
  assets_count: number;
};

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
      const { error } = await supabase.from('statuses').delete().eq('id', selectedStatus.id);
      if (error) throw error;
      toast({ title: 'Success!', description: `Status "${selectedStatus.name}" has been deleted.` });
      fetchStatuses();
    } catch (error) {
      toast({ title: 'Error deleting status', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedStatus(null);
    }
  };
  
  const handleExport = () => {
    if (statuses.length === 0) { toast({ title: 'No data to export' }); return; }
    const dataToExport = searchQuery ? filteredStatuses : statuses;
    const csv = Papa.unparse(dataToExport.map(s => ({ Name: s.name, Type: s.status_type, Notes: s.notes, Assets: s.assets_count })));
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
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
        case 'undeployable': case 'missing': case 'disposed': case 'broken': case 'lost_or_stolen': return 'destructive';
        case 'deployed': return 'default';
        case 'pending': case 'repaired': return 'warning';
        case 'deployable': return 'success';
        default: return 'outline';
    }
  };
  const titleCase = (str: string) => str.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return (
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">Data Manage</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">Statuses</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">Lifecycle States</h1>
          <Button onClick={openCreateDialog} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
            <PlusCircle className="mr-2 h-4 w-4" /> Create Status
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Search by state name..." 
            value={searchQuery} 
            onChange={(e) => setSearchQuery(e.target.value)} 
            className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-sm font-medium" 
          />
        </div>
        <Button variant="outline" onClick={handleExport} className="h-12 px-5 rounded-2xl bg-white border-none shadow-sm text-xs font-bold uppercase tracking-widest text-slate-600">
          <Download className="mr-2 h-4 w-4 text-primary" /> Export CSV
        </Button>
      </div>

      <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-b border-slate-100">
                  <TableHead className="px-6 w-[50px]"><Checkbox disabled/></TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">Display Label</TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">Logic Type</TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">Notes</TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">Linked assets</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={6} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : paginatedStatuses.length > 0 ? (
                  paginatedStatuses.map((status) => (
                    <TableRow key={status.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-6"><Checkbox/></TableCell>
                      <TableCell className="font-bold text-slate-900 text-sm">{status.name}</TableCell>
                      <TableCell>
                        <Badge variant={getBadgeVariant(status.status_type)} className="text-[10px] uppercase font-bold tracking-tight">
                          <div className="h-1.5 w-1.5 rounded-full mr-2" style={{ backgroundColor: 'currentColor' }}/>
                          {status.status_type ? titleCase(status.status_type) : 'N/A'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-500 text-xs italic max-w-[250px] truncate">{status.notes || '—'}</TableCell>
                      <TableCell className="text-slate-900 text-xs font-bold bg-slate-50 w-fit px-3 py-1 rounded-full">{status.assets_count} items</TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(status)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(status)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={6} className="h-64 text-center text-muted-foreground italic">No statuses defined.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Status Dictionary</span>
          <span className="font-bold text-slate-900">{filteredStatuses.length} Records</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Previous</Button>
          <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">Page {page} of {totalPages || 1}</div>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Next</Button>
        </div>
      </div>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <Activity className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedStatus ? 'Edit Status' : 'New Lifecycle State'}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">Define operational logic for asset availability and tracking.</DialogDescription>
            </DialogHeader>
          </div>
          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            <div className="grid grid-cols-1 gap-6">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Info className="h-3.5 w-3.5" /> State Name *</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all" placeholder="e.g. In Service" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="status_type" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><LayoutGrid className="h-3.5 w-3.5" /> Logical Category *</Label>
                <Select value={statusType} onValueChange={(v) => setStatusType(v as any)}>
                    <SelectTrigger className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all">
                        <SelectValue placeholder="Select logic type" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                        <SelectItem value="pending" className="text-xs py-2.5">Pending (Neutral)</SelectItem>
                        <SelectItem value="deployable" className="text-xs py-2.5">Deployable (Available)</SelectItem>
                        <SelectItem value="undeployable" className="text-xs py-2.5">Undeployable (OOS)</SelectItem>
                        <SelectItem value="deployed" className="text-xs py-2.5">Deployed (Active)</SelectItem>
                        <SelectItem value="archived" className="text-xs py-2.5">Archived (Legacy)</SelectItem>
                        <SelectItem value="missing" className="text-xs py-2.5">Missing (Audit Exception)</SelectItem>
                        <SelectItem value="disposed" className="text-xs py-2.5">Disposed (Retired)</SelectItem>
                    </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5" /> Description</Label>
                <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-[100px] rounded-2xl bg-slate-50 border-slate-100 font-medium focus:bg-white transition-all py-3" placeholder="Context for when to use this state..." />
              </div>
            </div>
            <DialogFooter className="gap-2 pt-4">
              <DialogClose asChild><Button type="button" variant="ghost" className="rounded-xl font-bold text-xs uppercase tracking-widest h-12">Cancel</Button></DialogClose>
              <Button type="submit" className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 transition-all font-bold text-xs uppercase tracking-widest shadow-lg">
                <Save className="mr-2 h-4 w-4" /> {selectedStatus ? 'Save Changes' : 'Create State'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Delete State?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This will permanently remove <strong>"{selectedStatus?.name}"</strong>. Assets with this status will lose their logic association.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg">Confirm Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
