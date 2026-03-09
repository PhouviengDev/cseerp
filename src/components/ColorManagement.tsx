'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Color } from '@/types';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Edit, Trash2, Download, Hash, Info, ChevronRight, Palette, Save, Loader2 } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import Papa from 'papaparse';
import { Card, CardContent } from './ui/card';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type ColorWithCount = Color & { assets_count: number };

export function ColorManagement() {
  const [loading, setLoading] = useState(true);
  const [colors, setColors] = useState<ColorWithCount[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedColor, setSelectedColor] = useState<Color | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [selectedRows, setSelectedRows] = useState(new Set<string>());

  const fetchColors = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('colors')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;

      const countPromises = (data || []).map(color =>
        supabase.from('asset_parts').select('id', { count: 'exact', head: true }).eq('color_id', color.id)
      );
      const countsResults = await Promise.all(countPromises);

      setColors((data || []).map((color, i) => ({
        ...color,
        assets_count: countsResults[i].count || 0,
      })));
    } catch (error) {
      toast({ title: 'Error fetching colors', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchColors(); }, []);

  const openCreateDialog = () => {
    setSelectedColor(null);
    setName('');
    setCode('');
    setFormOpen(true);
  };

  const openEditDialog = (color: Color) => {
    setSelectedColor(color);
    setName(color.name);
    setCode(color.code || '');
    setFormOpen(true);
  };

  const openDeleteDialog = (color: Color) => {
    setSelectedColor(color);
    setDeleteDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast({ title: 'Validation Error', description: 'Name is required.', variant: 'destructive' });
      return;
    }
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('You must be logged in.');

      const dataToSave = { 
        name: name.trim(), 
        code: code.trim() || null,
        user_id: user.id 
      };

      if (selectedColor) {
        const { error } = await supabase.from('colors').update(dataToSave).eq('id', selectedColor.id);
        if (error) throw error;
        toast({ title: 'Success!', description: 'Color has been updated.' });
      } else {
        const { error } = await supabase.from('colors').insert(dataToSave);
        if (error) throw error;
        toast({ title: 'Success!', description: 'New color has been created.' });
      }
      setFormOpen(false);
      setSelectedColor(null);
      fetchColors();
    } catch (error) {
      toast({ title: 'Error saving color', description: (error as Error).message, variant: 'destructive' });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!selectedColor) return;
    try {
      const { error } = await supabase.from('colors').delete().eq('id', selectedColor.id);
      if (error) throw error;
      toast({ title: 'Success!', description: `Color "${selectedColor.name}" has been deleted.` });
      fetchColors();
    } catch (error) {
      toast({ title: 'Error deleting color', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedColor(null);
    }
  };

  const handleExport = () => {
    if (colors.length === 0) { toast({ title: 'No data to export' }); return; }
    const dataToExport = searchQuery ? filteredColors : colors;
    const csv = Papa.unparse(dataToExport.map(c => ({ 
      Code: c.code || '',
      Name: c.name, 
      Assets: c.assets_count 
    })));
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', 'colors_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful' });
  };

  const filteredColors = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return colors.filter(c => 
      c.name?.toLowerCase().includes(query) || 
      c.code?.toLowerCase().includes(query)
    );
  }, [colors, searchQuery]);

  const paginatedColors = useMemo(() => {
    const start = (page - 1) * rowsPerPage;
    return filteredColors.slice(start, start + rowsPerPage);
  }, [filteredColors, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredColors.length / rowsPerPage);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedRows(new Set(paginatedColors.map(c => c.id)));
    } else {
      setSelectedRows(new Set());
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    const newSelectedRows = new Set(selectedRows);
    if (checked) {
      newSelectedRows.add(id);
    } else {
      newSelectedRows.delete(id);
    }
    setSelectedRows(newSelectedRows);
  };

  return (
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">Data Manage</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">Colors</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">Visual Identity (Colors)</h1>
          <Button onClick={openCreateDialog} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
            <PlusCircle className="mr-2 h-4 w-4" /> Create Color
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Search by code or name..." 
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
                  <TableHead className="px-6 w-[50px]">
                    <Checkbox 
                      checked={selectedRows.size > 0 && selectedRows.size === paginatedColors.length}
                      onCheckedChange={(checked) => handleSelectAll(!!checked)}
                    />
                  </TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">Abbreviation</TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">Color name</TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">Linked assets</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={5} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : paginatedColors.length > 0 ? (
                  paginatedColors.map((color) => (
                    <TableRow key={color.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-6">
                        <Checkbox 
                          checked={selectedRows.has(color.id)}
                          onCheckedChange={(checked) => handleSelectRow(color.id, !!checked)}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-[11px] font-bold text-slate-400">{color.code || '—'}</TableCell>
                      <TableCell className="font-bold text-slate-900 text-sm">{color.name}</TableCell>
                      <TableCell className="text-slate-500 text-xs font-bold bg-slate-50 w-fit px-3 py-1 rounded-full">{color.assets_count} items</TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(color)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(color)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={5} className="h-64 text-center text-muted-foreground italic">No colors found matching your search.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Palette Library</span>
          <span className="font-bold text-slate-900">{filteredColors.length} Records</span>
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
                  <Palette className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedColor ? 'Edit Color' : 'Register New Color'}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">Define structural visual identifiers for assets.</DialogDescription>
            </DialogHeader>
          </div>
          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            <div className="grid grid-cols-1 gap-6">
              <div className="space-y-2">
                <Label htmlFor="color-code" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Hash className="h-3.5 w-3.5" /> Abbreviation/Code</Label>
                <Input id="color-code" value={code} onChange={(e) => setCode(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-mono font-bold focus:bg-white transition-all" placeholder="e.g. BLK" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="color-name" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Info className="h-3.5 w-3.5" /> Display Name</Label>
                <Input id="color-name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all" placeholder="e.g. Onyx Black" />
              </div>
            </div>
            <DialogFooter className="gap-2 pt-4">
              <DialogClose asChild><Button type="button" variant="ghost" className="rounded-xl font-bold text-xs uppercase tracking-widest h-12">Cancel</Button></DialogClose>
              <Button type="submit" className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 transition-all font-bold text-xs uppercase tracking-widest shadow-lg">
                <Save className="mr-2 h-4 w-4" /> {selectedColor ? 'Save Changes' : 'Create Color'}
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
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Delete Color?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This will permanently remove <strong>"{selectedColor?.name}"</strong>. Assets currently using this color will keep the value as static text.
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
