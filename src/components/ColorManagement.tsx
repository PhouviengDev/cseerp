
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Color } from '@/types';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Edit, Trash2, Download, Hash, Info } from 'lucide-react';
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

type ColorWithCount = Color & { assets_count: number };

function ColorsSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(5)].map((_, i) => (
                <TableHead key={i}><Skeleton className="h-5 w-24" /></TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(5)].map((_, j) => (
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

  if (loading) return <ColorsSkeleton />;

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
        <h1 className="text-2xl font-bold">Colors ({filteredColors.length})</h1>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 w-full sm:w-auto" />
          </div>
          <Button variant="outline" onClick={handleExport}><Download className="mr-2 h-4 w-4" />Export</Button>
          <Button onClick={openCreateDialog}><PlusCircle className="mr-2 h-4 w-4" />New</Button>
        </div>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="px-4 w-[50px]"><Checkbox disabled /></TableHead>
              <TableHead className="w-[120px]">CODE</TableHead>
              <TableHead>NAME</TableHead>
              <TableHead>ASSETS</TableHead>
              <TableHead className="text-center">EDIT</TableHead>
              <TableHead className="text-center">DELETE</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedColors.length > 0 ? (
              paginatedColors.map((color) => (
                <TableRow key={color.id}>
                  <TableCell className="px-4"><Checkbox /></TableCell>
                  <TableCell className="font-mono text-xs">{color.code || '-'}</TableCell>
                  <TableCell className="font-medium">{color.name}</TableCell>
                  <TableCell>{color.assets_count}</TableCell>
                  <TableCell className="text-center">
                    <Button variant="ghost" size="icon" onClick={() => openEditDialog(color)}><Edit className="h-4 w-4" /></Button>
                  </TableCell>
                  <TableCell className="text-center">
                    <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(color)} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">No colors found.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between mt-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>Show</span>
          <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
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
        <DialogContent>
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>{selectedColor ? 'Edit Color' : 'Create New Color'}</DialogTitle>
              <DialogDescription>Fill out the form below.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="color-code" className="text-right flex items-center gap-2 justify-end text-xs uppercase font-bold text-muted-foreground">
                  <Hash className="h-3.5 w-3.5" /> Code
                </Label>
                <Input id="color-code" value={code} onChange={(e) => setCode(e.target.value)} className="col-span-3 font-mono" placeholder="e.g. RD" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="color-name" className="text-right flex items-center gap-2 justify-end text-xs uppercase font-bold text-muted-foreground">
                  <Info className="h-3.5 w-3.5" /> Name *
                </Label>
                <Input id="color-name" value={name} onChange={(e) => setName(e.target.value)} className="col-span-3" placeholder="Color Name" />
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
              <Button type="submit">{selectedColor ? 'Save Changes' : 'Create Color'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the color &quot;{selectedColor?.name}&quot;.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
