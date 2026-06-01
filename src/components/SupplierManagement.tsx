'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Supplier } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Upload, Edit, Trash2, Download, ChevronRight, LayoutGrid, Building } from 'lucide-react';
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
import { SupplierForm } from '@/components/SupplierForm';
import { SupplierImportDialog } from '@/components/SupplierImportDialog';
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Papa from 'papaparse';
import { Card, CardContent } from './ui/card';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';

export function SupplierManagement() {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isImportDialogOpen, setImportDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRows, setSelectedRows] = useState(new Set<string>());
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .order('supplier_company_name', { ascending: true });

      if (error) throw error;
      setSuppliers(data || []);
    } catch (error) {
      toast({
        title: t('Error fetching suppliers'),
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);
  
  const handleFormSubmitted = () => {
    fetchSuppliers();
    setFormOpen(false);
    setSelectedSupplier(null);
  }

  const handleSuppliersImported = () => {
    fetchSuppliers();
    setImportDialogOpen(false);
  };

  const openCreateDialog = () => {
    setSelectedSupplier(null);
    setFormOpen(true);
  };

  const openEditDialog = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setFormOpen(true);
  };

  const openDeleteDialog = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedSupplier) return;
    try {
      const { error } = await supabase.from('suppliers').delete().eq('id', selectedSupplier.id);
      if (error) throw error;
      toast({ title: t('Success!'), description: t('Supplier has been deleted.') });
      fetchSuppliers();
    } catch (error) {
      toast({ title: t('Error deleting supplier'), description: (error as Error).message, variant: 'destructive' });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedSupplier(null);
    }
  };
  
  const handleExport = () => {
    if (suppliers.length === 0) { toast({ title: t('No data to export') }); return; }
    const dataToExport = searchQuery ? filteredSuppliers : suppliers;
    const csv = Papa.unparse(dataToExport);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', 'suppliers_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: t('Export Successful') });
  };

  const filteredSuppliers = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return suppliers.filter(s => 
      s.supplier_company_name?.toLowerCase().includes(query) ||
      s.email?.toLowerCase().includes(query) ||
      s.coordinator_name?.toLowerCase().includes(query)
    );
  }, [suppliers, searchQuery]);

  const paginatedSuppliers = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredSuppliers.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredSuppliers, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredSuppliers.length / rowsPerPage);

  const handleSelectAll = (checked: boolean) => {
    if (checked) setSelectedRows(new Set(paginatedSuppliers.map(s => s.id)));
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
          <Link href="/data-manage" className="hover:text-primary transition-colors">{t('Data Manage')}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">{t('Suppliers')}</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">{t('Active Suppliers')}</h1>
          <div className="flex items-center gap-3 w-full lg:w-auto">
            <Button onClick={openCreateDialog} className="flex-1 lg:flex-none rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
              <PlusCircle className="mr-2 h-4 w-4" /> {t('Create Supplier')}
            </Button>
            <Button variant="outline" onClick={() => setImportDialogOpen(true)} className="bg-white lg:flex-none shadow-sm rounded-xl h-12 px-5 border-slate-200">
              <Upload className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder={t('Search by company, email, or contact person...')} 
            value={searchQuery} 
            onChange={(e) => setSearchQuery(e.target.value)} 
            className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-sm font-medium" 
          />
        </div>
        <Button variant="outline" onClick={handleExport} className="h-12 px-5 rounded-2xl bg-white border-none shadow-sm text-xs font-bold uppercase tracking-widest text-slate-600">
          <Download className="mr-2 h-4 w-4 text-primary" /> {t('Export CSV')}
        </Button>
      </div>

      <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-b border-slate-100 h-14">
                  <TableHead className="px-6 w-[50px]"><Checkbox onCheckedChange={handleSelectAll} checked={selectedRows.size > 0 && selectedRows.size === paginatedSuppliers.length} /></TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Corporate Identity')}</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Headquarters')}</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Point of Contact')}</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Digital presence')}</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">{t('Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={6} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : paginatedSuppliers.length > 0 ? (
                  paginatedSuppliers.map((supplier) => (
                    <TableRow key={supplier.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-6">
                        <Checkbox checked={selectedRows.has(supplier.id)} onCheckedChange={(checked) => handleSelectRow(supplier.id, !!checked)} />
                      </TableCell>
                      <TableCell className="font-bold text-slate-900 text-sm">
                        <div className="flex items-center gap-3">
                          <div className="size-10 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm">
                            <img src={supplier.image_url || 'https://placehold.co/100'} alt={supplier.supplier_company_name} className="h-full w-full object-contain p-1.5"/>
                          </div>
                          <span>{supplier.supplier_company_name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-slate-500 text-xs italic max-w-[200px] truncate">{supplier.office_address || '—'}</TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-bold text-slate-900">{supplier.coordinator_name || '—'}</span>
                          <span className="text-[10px] text-slate-400 font-medium">{supplier.phone_number || '—'}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <a href={supplier.url || '#'} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-primary hover:underline truncate max-w-[150px] block">
                          {supplier.url || '—'}
                        </a>
                      </TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(supplier)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(supplier)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={6} className="h-64 text-center text-muted-foreground italic">{t('No suppliers found matching your criteria.')}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Strategic Partners')}</span>
          <span className="font-bold text-slate-900">{filteredSuppliers.length} {t('Records')}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">{t('Previous')}</Button>
          <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">{t('Page')} {page} {t('of')} {totalPages || 1}</div>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">{t('Next')}</Button>
        </div>
      </div>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-4xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col max-h-[90vh]">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <Building className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedSupplier ? t('Edit Partner Details') : t('Register New Partner')}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">{t('Modify organizational data for this logistics partner.')}</DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto">
            <div className="p-8">
              <SupplierForm
                  supplier={selectedSupplier}
                  onFormSubmitted={handleFormSubmitted}
              />
            </div>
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
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">{t('Purge Partner Record?')}</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                {t('Deleting')} <strong>"{selectedSupplier?.supplier_company_name}"</strong> {t('is permanent and will remove historical procurement context.')}
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">{t('Keep Partner')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg">{t('Confirm Delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
