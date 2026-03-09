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
import { 
  PlusCircle, 
  Search, 
  Edit, 
  Trash2, 
  Download, 
  ArrowUpDown, 
  ChevronRight, 
  Wrench, 
  Activity, 
  Banknote, 
  Clock, 
  CheckCircle2,
  Package,
  Calendar as CalendarIcon,
  Loader2,
  ExternalLink,
  GripVertical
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
import { Input } from '@/components/ui/input';
import { MaintenanceForm } from '@/components/MaintenanceForm';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Link from 'next/link';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { cn } from '@/lib/utils';
import { Badge } from './ui/badge';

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

const SortableHeader = ({ 
  id, 
  label, 
  onSort, 
  sortable = true 
}: { 
  id: string, 
  label: string, 
  onSort?: (id: string) => void, 
  sortable?: boolean 
}) => {
  return (
    <TableHead className="h-14 px-4 bg-slate-50/50">
        <div className="relative flex items-center justify-center h-full w-full group">
            <span className="absolute left-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-default">
                <GripVertical className="h-3.5 w-3.5 text-slate-400" />
            </span>
            {sortable ? (
                <button 
                  onClick={() => onSort?.(id)} 
                  className="flex items-center justify-center w-full h-full px-6 transition-colors focus:outline-none group/btn"
                >
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 group-hover/btn:text-slate-900 text-center line-clamp-1">{label}</span>
                  <ArrowUpDown className="absolute right-0 h-3 w-3 opacity-30 group-hover/btn:opacity-100 transition-opacity" />
                </button>
            ) : (
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-center">{label}</span>
            )}
        </div>
    </TableHead>
  );
};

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
  
  const handleSort = (column: string) => {
    const col = column as keyof AssetMaintenance;
    if (sortColumn === col) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(col);
      setSortDirection('asc');
    }
  }

  const sortedMaintenances = useMemo(() => {
    return [...maintenances]
      .filter(m => 
        m.asset_parts?.asset_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.asset_parts?.item_code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.title?.toLowerCase().includes(searchQuery.toLowerCase())
      )
      .sort((a, b) => {
        let aValue: any = a[sortColumn];
        let bValue: any = b[sortColumn];

        if (sortColumn === 'asset_parts') {
            aValue = a.asset_parts?.asset_name || '';
            bValue = b.asset_parts?.asset_name || '';
        }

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

  const analytics = useMemo(() => {
    const total = maintenances.length;
    const ongoing = maintenances.filter(m => !m.completion_date).length;
    const totalCost = maintenances.reduce((acc, curr) => acc + (Number(curr.cost) || 0), 0);
    return { total, ongoing, totalCost };
  }, [maintenances]);

  const StatCard = ({ icon: Icon, label, value, sublabel, color }: { icon: any, label: string, value: string | number, sublabel?: string, color: string }) => (
    <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
      <CardContent className="py-1 px-3 flex items-center gap-2.5">
        <div className={cn("size-7 rounded-xl flex items-center justify-center transition-colors shadow-inner", color)}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="space-y-0.5 flex-1 min-w-0">
          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
          <div className="flex items-baseline gap-2">
            <h3 className="text-base font-bold text-slate-900 truncate">{value}</h3>
            {sublabel && <span className="text-[8px] font-bold text-slate-300 uppercase tracking-tighter">{sublabel}</span>}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="p-4 sm:p-8 space-y-2 bg-[#F5F2ED] min-h-full">
      {/* Header Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
          <span>Assets</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">Maintenances</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="space-y-1">
            <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-4">
              Asset Maintenance Log
            </h1>
          </div>
          <div className="flex items-center gap-3 w-full lg:w-auto">
            <Button asChild className="flex-1 lg:flex-none shadow-md rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest">
              <Link href="/asset/maintenances/new">
                <PlusCircle className="mr-2 h-4 w-4" /> New Event
              </Link>
            </Button>
            <Button variant="outline" className="bg-white lg:flex-none shadow-sm rounded-xl h-12 px-5 border-slate-200">
              <Download className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Analytical Stats Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
        <StatCard 
          icon={Wrench} 
          label="Total Events" 
          value={analytics.total} 
          sublabel="Records" 
          color="bg-primary/5 text-primary" 
        />
        <StatCard 
          icon={Activity} 
          label="Ongoing Repairs" 
          value={analytics.ongoing} 
          sublabel="Active" 
          color="bg-amber-50 text-amber-600" 
        />
        <StatCard 
          icon={Banknote} 
          label="Total Investment" 
          value={formatCurrency(analytics.totalCost, 'USD')} 
          sublabel="Cost to date" 
          color="bg-success/5 text-success" 
        />
      </div>

      {/* Unified Search & Utility Bar */}
      <div className="flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="relative flex-1 w-full lg:w-auto px-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input 
                placeholder="Search by asset tag, name or title..." 
                value={searchQuery} 
                onChange={(e) => setSearchQuery(e.target.value)} 
                className="pl-10 h-9 bg-white border-none shadow-sm rounded-xl focus-visible:ring-primary/20 text-xs font-medium w-full" 
              />
          </div>
      </div>

      {/* Main Table Card */}
      <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50 h-12">
                <TableRow className="hover:bg-transparent border-b border-slate-100">
                  <SortableHeader id="asset_parts" label="Hardware Identity" onSort={handleSort} />
                  <SortableHeader id="title" label="Event Profile" onSort={handleSort} />
                  <SortableHeader id="start_date" label="Timeline" onSort={handleSort} />
                  <SortableHeader id="cost" label="Procurement" onSort={handleSort} />
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase bg-slate-50/50">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="h-64 text-center py-8"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/40"/></TableCell></TableRow>
                ) : paginatedMaintenances.length > 0 ? (
                  paginatedMaintenances.map((m) => (
                    <TableRow key={m.id} className="group h-24 border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                      <TableCell className="px-8 text-center">
                        <div className="flex flex-col gap-1 items-center">
                          <Link 
                            href={`/asset/${m.asset_id}`} 
                            className="text-sm font-bold text-slate-900 hover:text-primary transition-colors flex items-center gap-1 group/link"
                          >
                            {m.asset_parts?.asset_name || m.asset_parts?.item_name}
                            <ExternalLink className="h-3 w-3 opacity-0 group-hover/link:opacity-100 transition-opacity" />
                          </Link>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {m.asset_parts?.item_code}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-center px-4">
                        <div className="flex flex-col gap-1 items-center">
                          <Badge variant="outline" className="text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 border-none bg-primary/5 text-primary">
                            {m.maintenance_type}
                          </Badge>
                          <span className="text-xs font-bold text-slate-700 truncate max-w-[180px]">{m.title}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center px-4">
                        <div className="flex flex-col gap-1 items-center">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-900">
                            <CalendarIcon className="h-3 w-3 text-slate-300" />
                            {m.start_date ? format(new Date(m.start_date), 'MMM dd, yyyy') : '—'}
                          </div>
                          {m.completion_date ? (
                            <div className="flex items-center gap-1 text-[9px] font-bold text-success uppercase tracking-tighter">
                              <CheckCircle2 className="h-2.5 w-2.5" /> Done
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 text-[9px] font-bold text-amber-500 uppercase tracking-tighter">
                              <Clock className="h-2.5 w-2.5" /> Ongoing
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center px-4">
                        <div className="flex flex-col gap-1 items-center">
                          <span className="text-xs font-mono font-bold text-slate-900">{m.cost ? formatCurrency(m.cost, m.currency) : '—'}</span>
                          <span className="text-[10px] text-slate-400 font-medium truncate max-w-[140px] italic">{m.suppliers?.supplier_company_name || 'Internal'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right pr-10 py-5">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(m)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(m)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-64 text-center">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <div className="size-16 bg-slate-50 rounded-3xl flex items-center justify-center">
                          <Wrench className="h-8 w-8 text-slate-200" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-bold text-slate-900">No maintenance records</p>
                          <p className="text-xs text-slate-400">Log your first service event to populate this register.</p>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Pagination Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-2 px-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Archive Scope</span>
          <span className="font-bold text-slate-900">{sortedMaintenances.length} Total Logs</span>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Page Size:</span>
            <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
              <SelectTrigger className="w-[70px] h-9 bg-white border-none shadow-sm rounded-xl font-bold text-xs"><SelectValue /></SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                {[10, 20, 50, 100].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Previous</Button>
            <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">
              Page {page} of {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Next</Button>
          </div>
        </div>
      </div>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col max-h-[90vh]">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-3xl font-serif font-bold text-slate-900">{selectedMaintenance ? 'Edit Maintenance' : 'Create New Maintenance'}</DialogTitle>
              <DialogDescription className="font-medium text-slate-500 pl-1">Document technical service or repair events for equipment.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto">
            <div className="p-8">
              <MaintenanceForm
                  maintenance={selectedMaintenance}
                  onFormSubmitted={handleFormSubmitted}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Delete Record?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This will permanently remove the maintenance history for this asset. This action is final and cannot be reversed.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200 transition-colors">Keep Record</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg shadow-destructive/20">Purge Record</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
