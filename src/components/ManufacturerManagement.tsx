
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Manufacturer } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Edit, Trash2, Download, ChevronRight, LayoutGrid, ArrowUpDown } from 'lucide-react';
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
import { ManufacturerForm } from '@/components/ManufacturerForm';
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Papa from 'papaparse';
import { Card, CardContent } from './ui/card';
import Link from 'next/link';

export function ManufacturerManagement() {
  const [loading, setLoading] = useState(true);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedManufacturer, setSelectedManufacturer] = useState<Manufacturer | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [selectedRows, setSelectedRows] = useState(new Set<string>());

  const fetchManufacturers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('manufacturers')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      setManufacturers(data || []);
    } catch (error) {
      toast({
        title: 'Error fetching manufacturers',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchManufacturers();
  }, []);
  
  const handleFormSubmitted = () => {
    fetchManufacturers();
    setFormOpen(false);
    setSelectedManufacturer(null);
  }

  const openCreateDialog = () => {
    setSelectedManufacturer(null);
    setFormOpen(true);
  };

  const openEditDialog = (manufacturer: Manufacturer) => {
    setSelectedManufacturer(manufacturer);
    setFormOpen(true);
  };

  const openDeleteDialog = (manufacturer: Manufacturer) => {
    setSelectedManufacturer(manufacturer);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedManufacturer) return;

    try {
      const { error } = await supabase
        .from('manufacturers')
        .delete()
        .eq('id', selectedManufacturer.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Manufacturer "${selectedManufacturer.name}" has been deleted.`,
      });
      fetchManufacturers();
    } catch (error) {
      toast({
        title: 'Error deleting manufacturer',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedManufacturer(null);
    }
  };
  
  const handleExport = () => {
    if (manufacturers.length === 0) {
      toast({ title: 'No data to export' });
      return;
    }
    const dataToExport = searchQuery ? filteredManufacturers : manufacturers;
    const csv = Papa.unparse(dataToExport);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'manufacturers_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful' });
  };

  const filteredManufacturers = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return manufacturers.filter(m => 
      m.name?.toLowerCase().includes(query) ||
      m.email?.toLowerCase().includes(query) ||
      m.phone?.toLowerCase().includes(query)
    );
  }, [manufacturers, searchQuery]);

  const paginatedManufacturers = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredManufacturers.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredManufacturers, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredManufacturers.length / rowsPerPage);

  const handleSelectAll = (checked: boolean) => {
    if (checked) setSelectedRows(new Set(paginatedManufacturers.map(e => e.id)));
    else setSelectedRows(new Set());
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    const newSelectedRows = new Set(selectedRows);
    if (checked) newSelectedRows.add(id);
    else newSelectedRows.delete(id);
    setSelectedRows(newSelectedRows);
  };

  return (
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">Data Manage</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">Manufacturers</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">Hardware Vendors</h1>
          <Button onClick={openCreateDialog} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
            <PlusCircle className="mr-2 h-4 w-4" /> New
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Search by vendor name, email, or contact..." 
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
                <TableRow className="hover:bg-transparent border-b border-slate-100 h-14">
                  <TableHead className="px-6 w-[50px]"><Checkbox onCheckedChange={handleSelectAll} checked={selectedRows.size > 0 && selectedRows.size === paginatedManufacturers.length} /></TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Identity</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Digital presence</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Support portal</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Primary contact</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={6} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : paginatedManufacturers.length > 0 ? (
                  paginatedManufacturers.map((manufacturer) => (
                    <TableRow key={manufacturer.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-24">
                      <TableCell className="px-6">
                        <Checkbox checked={selectedRows.has(manufacturer.id)} onCheckedChange={(checked) => handleSelectRow(manufacturer.id, !!checked)} />
                      </TableCell>
                      <TableCell className="font-bold text-slate-900 text-sm">
                        <div className="flex items-center gap-3">
                          <div className="size-10 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm">
                            <img src={manufacturer.image_url || 'https://placehold.co/100'} alt={manufacturer.name} className="h-full w-full object-contain p-1.5"/>
                          </div>
                          <span>{manufacturer.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <a href={manufacturer.url || '#'} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-primary hover:underline truncate max-w-[150px] block">
                          {manufacturer.url || '—'}
                        </a>
                      </TableCell>
                      <TableCell>
                        <a href={manufacturer.support_url || '#'} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-primary hover:underline truncate max-w-[150px] block">
                          {manufacturer.support_url || '—'}
                        </a>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-bold text-slate-900">{manufacturer.phone || '—'}</span>
                          <span className="text-[10px] text-slate-400 font-medium">{manufacturer.email || '—'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(manufacturer)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(manufacturer)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={6} className="h-64 text-center text-muted-foreground italic">No manufacturers found matching your search.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Manufacturer Database</span>
          <span className="font-bold text-slate-900">{filteredManufacturers.length} Records</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Previous</Button>
          <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">Page {page} of {totalPages || 1}</div>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Next</Button>
        </div>
      </div>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <LayoutGrid className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedManufacturer ? 'Edit Manufacturer Details' : 'New Manufacturer'}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">Modify organizational data for this hardware vendor.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            <ManufacturerForm
                manufacturer={selectedManufacturer}
                onFormSubmitted={handleFormSubmitted}
            />
          </div>
        </DialogContent>
      </Dialog>

      <SupplierImportDialog isOpen={isImportDialogOpen} onOpenChange={setImportDialogOpen} onImported={handleSuppliersImported}/>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Purge Partner Record?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                Deleting <strong>"{selectedManufacturer?.name}"</strong> is permanent and will remove historical procurement context.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">Keep Partner</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg">Confirm Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
