'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Depreciation } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Edit, Trash2, Download, ArrowUpDown, ChevronRight, Calculator, Save, Loader2, Info, Clock, Banknote } from 'lucide-react';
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
import { DepreciationForm } from '@/components/DepreciationForm';
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import Link from 'next/link';
import { Card, CardContent } from './ui/card';
import { cn } from '@/lib/utils';

export function DepreciationManagement() {
  const [loading, setLoading] = useState(true);
  const [depreciations, setDepreciations] = useState<Depreciation[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedDepreciation, setSelectedDepreciation] = useState<Depreciation | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [sortColumn, setSortColumn] = useState<keyof Depreciation>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');


  const fetchDepreciations = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('depreciations')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      setDepreciations(data || []);
    } catch (error) {
      toast({
        title: 'Error fetching depreciations',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepreciations();
  }, []);
  
  const handleFormSubmitted = () => {
    fetchDepreciations();
    setFormOpen(false);
    setSelectedDepreciation(null);
  }

  const openCreateDialog = () => {
    setSelectedDepreciation(null);
    setFormOpen(true);
  };

  const openEditDialog = (depreciation: Depreciation) => {
    setSelectedDepreciation(depreciation);
    setFormOpen(true);
  };

  const openDeleteDialog = (depreciation: Depreciation) => {
    setSelectedDepreciation(depreciation);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedDepreciation) return;

    try {
      const { error } = await supabase
        .from('depreciations')
        .delete()
        .eq('id', selectedDepreciation.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Depreciation "${selectedDepreciation.name}" has been deleted.`,
      });
      fetchDepreciations();
    } catch (error) {
      toast({
        title: 'Error deleting depreciation',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedDepreciation(null);
    }
  };
  
  const handleSort = (column: keyof Depreciation) => {
    if (sortColumn === column) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  }

  const sortedDepreciations = useMemo(() => {
    return [...depreciations]
      .filter(dep => dep.name.toLowerCase().includes(searchQuery.toLowerCase()))
      .sort((a, b) => {
        const aValue = a[sortColumn];
        const bValue = b[sortColumn];

        if (aValue === bValue) return 0;
        const order = sortDirection === 'asc' ? 1 : -1;

        if (typeof aValue === 'number' && typeof bValue === 'number') return (aValue - bValue) * order;
        if (typeof aValue === 'string' && typeof bValue === 'string') return aValue.localeCompare(bValue) * order;
        return 0;
      });
  }, [depreciations, searchQuery, sortColumn, sortDirection]);

  const paginatedDepreciations = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return sortedDepreciations.slice(startIndex, startIndex + rowsPerPage);
  }, [sortedDepreciations, page, rowsPerPage]);

  const totalPages = Math.ceil(sortedDepreciations.length / rowsPerPage);

  return (
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">Data Manage</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">Depreciation Rules</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">Financial Scheduling</h1>
          <Button onClick={() => openCreateDialog()} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
            <PlusCircle className="mr-2 h-4 w-4" /> New Rule
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Search rules..." 
            value={searchQuery} 
            onChange={(e) => setSearchQuery(e.target.value)} 
            className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-sm font-medium" 
          />
        </div>
      </div>

      <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-b border-slate-100">
                  <TableHead className="h-14 px-6 w-[50px]"><Checkbox disabled/></TableHead>
                  <TableHead className="h-14">
                    <Button variant="ghost" onClick={() => handleSort('name')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      Rule Name <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="h-14">
                    <Button variant="ghost" onClick={() => handleSort('duration_months')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      Duration <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="h-14">
                    <Button variant="ghost" onClick={() => handleSort('minimum_value')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      Threshold <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={5} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : paginatedDepreciations.length > 0 ? (
                  paginatedDepreciations.map((depreciation) => (
                    <TableRow key={depreciation.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-6"><Checkbox/></TableCell>
                      <TableCell className="font-bold text-slate-900 text-sm">{depreciation.name}</TableCell>
                      <TableCell className="text-slate-500 text-xs font-bold">{depreciation.duration_months} Months</TableCell>
                      <TableCell className="text-slate-900 text-xs font-mono font-bold">${depreciation.minimum_value?.toLocaleString()}</TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(depreciation)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(depreciation)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={5} className="h-64 text-center text-muted-foreground italic">No rules defined.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Rules</span>
          <span className="font-bold text-slate-900">{filteredDepreciations.length} Records</span>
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
                  <Calculator className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedDepreciation ? 'Edit Rule' : 'Create Rule'}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">Define standard straight-line depreciation parameters.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-8">
            <DepreciationForm
                depreciation={selectedDepreciation}
                onFormSubmitted={handleFormSubmitted}
            />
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
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Delete Depreciation Rule?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                Deleting <strong>"{selectedDepreciation?.name}"</strong> is permanent and will affect valuation reports for assets using this rule.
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
