'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Kit } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Edit, Trash2, Download, ChevronRight, Package, ArrowUpDown, Save, LayoutGrid } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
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
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Link from 'next/link';
import { Card, CardContent } from './ui/card';
import { cn } from '@/lib/utils';

export function KitManagement() {
  const [loading, setLoading] = useState(true);
  const [kits, setKits] = useState<Kit[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedKit, setSelectedKit] = useState<Kit | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [sortColumn, setSortColumn] = useState<keyof Kit>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const fetchKits = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('kits')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      setKits(data || []);
    } catch (error) {
      toast({
        title: 'Error fetching kits',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKits();
  }, []);
  
  const openDeleteDialog = (kit: Kit) => {
    setSelectedKit(kit);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedKit) return;
    try {
      const { error } = await supabase.from('kits').delete().eq('id', selectedKit.id);
      if (error) throw error;
      toast({ title: 'Success!', description: `Kit "${selectedKit.name}" has been deleted.` });
      fetchKits();
    } catch (error) {
      toast({ title: 'Error deleting kit', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedKit(null);
    }
  };
  
  const handleSort = (column: keyof Kit) => {
    if (sortColumn === column) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  }

  const sortedKits = useMemo(() => {
    return [...kits]
      .filter(kit => kit.name.toLowerCase().includes(searchQuery.toLowerCase()))
      .sort((a, b) => {
        const aValue = a[sortColumn];
        const bValue = b[sortColumn];
        if (aValue === bValue) return 0;
        const order = sortDirection === 'asc' ? 1 : -1;
        if (typeof aValue === 'string' && typeof bValue === 'string') return aValue.localeCompare(bValue) * order;
        return 0;
      });
  }, [kits, searchQuery, sortColumn, sortDirection]);

  const paginatedKits = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return sortedKits.slice(startIndex, startIndex + rowsPerPage);
  }, [sortedKits, page, rowsPerPage]);

  const totalPages = Math.ceil(sortedKits.length / rowsPerPage);

  return (
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">Data Manage</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">Bundles (Kits)</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">Provisioning Kits</h1>
          <Button onClick={() => setFormOpen(true)} disabled className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all opacity-50 cursor-not-allowed">
            <PlusCircle className="mr-2 h-4 w-4" /> Create Bundle
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Search by kit name..." 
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
                  <TableHead className="px-6 w-[50px]"><Checkbox disabled/></TableHead>
                  <TableHead className="h-14">
                    <Button variant="ghost" onClick={() => handleSort('name')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      Kit Profile <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">Deployment</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(3)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={4} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : paginatedKits.length > 0 ? (
                  paginatedKits.map((kit) => (
                    <TableRow key={kit.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-6"><Checkbox/></TableCell>
                      <TableCell className="font-bold text-slate-900 text-sm">
                        <div className="flex items-center gap-3">
                          <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center">
                            <Package className="h-5 w-5 text-primary" />
                          </div>
                          <span>{kit.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button asChild variant="outline" className="rounded-xl h-9 border-green-200 bg-green-50/50 text-green-600 hover:bg-green-100 hover:text-green-700 font-bold text-[10px] uppercase tracking-widest transition-all shadow-sm">
                          <Link href={`/data-manage/kits/${kit.id}/checkout`}>
                            Initiate Checkout
                          </Link>
                        </Button>
                      </TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button asChild variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all">
                            <Link href={`/data-manage/kits/${kit.id}/edit`}>
                              <Edit className="h-4 w-4 text-slate-600" />
                            </Link>
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(kit)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={4} className="h-64 text-center text-muted-foreground italic">No provisioning kits found.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Bundle Definitions</span>
          <span className="font-bold text-slate-900">{filteredKits.length} Records</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Previous</Button>
          <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">Page {page} of {totalPages || 1}</div>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Next</Button>
        </div>
      </div>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Purge Kit Bundle?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This will delete the configuration for <strong>"{selectedKit?.name}"</strong>. Individual assets within the bundle will not be deleted.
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
