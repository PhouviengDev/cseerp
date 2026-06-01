'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import type { Category } from '@/types';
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PlusCircle, Edit, Trash2, Search, ArrowUpDown, Hash, Info, ChevronRight, LayoutGrid, Save, Database, MessageSquare } from 'lucide-react';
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
import { Skeleton } from './ui/skeleton';
import { Card, CardContent } from './ui/card';
import Link from 'next/link';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Badge } from './ui/badge';
import { useLanguage } from '@/contexts/LanguageContext';

export function CategoryManagement() {
  const { t } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [module, setModule] = useState<string>('spare_parts');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [sortColumn, setSortColumn] = useState<string>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const { toast } = useToast();

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('code', { ascending: true });

      if (error) throw error;
      setCategories(data || []);
    } catch (error) {
      toast({
        title: 'Error fetching categories',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const filteredAndSortedCategories = useMemo(() => {
    let result = [...categories];
    
    if (moduleFilter !== 'all') {
        result = result.filter(c => c.module === moduleFilter);
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(query) ||
          c.code.toLowerCase().includes(query) ||
          (c.description || '').toLowerCase().includes(query)
      );
    }
    
    result.sort((a, b) => {
      let aVal: any;
      let bVal: any;
      switch (sortColumn) {
        case 'code': aVal = a.code; bVal = b.code; break;
        case 'name': aVal = a.name; bVal = b.name; break;
        case 'module': aVal = a.module || ''; bVal = b.module || ''; break;
        default: aVal = a.code; bVal = b.code;
      }
      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
    return result;
  }, [categories, searchQuery, moduleFilter, sortColumn, sortDirection]);

  const openFormDialog = (category: Category | null) => {
    setSelectedCategory(category);
    if (category) {
      setCode(category.code);
      setName(category.name);
      setDescription(category.description || '');
      setModule(category.module || 'spare_parts');
    } else {
      let maxNum = 0;
      categories.forEach(c => {
        const num = parseInt(c.code, 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      });
      setCode(String(maxNum + 1).padStart(2, '0'));
      setName('');
      setDescription('');
      setModule('spare_parts');
    }
    setFormOpen(true);
  };
  
  const openDeleteDialog = (category: Category) => {
    setSelectedCategory(category);
    setDeleteDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name || !module) {
      toast({ title: 'Validation Error', description: 'Module, Code and Name are required.', variant: 'destructive' });
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    try {
      const payload = { code, name, description, module, user_id: user.id };
      if (selectedCategory) {
        const { error } = await supabase.from('categories').update(payload).eq('id', selectedCategory.id);
        if (error) throw error;
        toast({ title: 'Category Updated' });
      } else {
        const { error } = await supabase.from('categories').insert(payload);
        if (error) throw error;
        toast({ title: 'Category Created' });
      }
      setFormOpen(false);
      fetchCategories();
    } catch (error) {
      toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
    }
  };
  
  const handleDelete = async () => {
    if (!selectedCategory) return;
    try {
      const { error } = await supabase.from('categories').delete().eq('id', selectedCategory.id);
      if (error) throw error;
      toast({ title: 'Category Deleted' });
      setDeleteDialogOpen(false);
      fetchCategories();
    } catch(error) {
      toast({ title: 'Error Deleting', description: (error as Error).message, variant: 'destructive' });
    }
  }

  const getModuleBadge = (mod?: string | null) => {
    switch(mod) {
        case 'spare_parts': return <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10">{t('Spare Parts')}</Badge>;
        case 'inventory_parts': return <Badge variant="outline" className="bg-success/5 text-success border-success/10">{t('Inventory')}</Badge>;
        case 'asset_parts': return <Badge variant="outline" className="bg-amber-500/5 text-amber-600 border-amber-500/10">{t('Assets')}</Badge>;
        default: return <Badge variant="outline" className="text-slate-300">{t('Unset')}</Badge>;
    }
  }

  return (
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">{t('Data Manage')}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">{t('Categories')}</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">{t('Management Categories')}</h1>
          <Button onClick={() => openFormDialog(null)} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
            <PlusCircle className="mr-2 h-4 w-4" /> {t('Create Category')}
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder={t('Search by code, name or description...')} 
            value={searchQuery} 
            onChange={(e) => setSearchQuery(e.target.value)} 
            className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-sm font-medium" 
          />
        </div>
        <div className="flex items-center gap-2 bg-white rounded-xl px-3 h-12 border-none shadow-sm">
            <Database className="h-4 w-4 text-slate-400" />
            <Select value={moduleFilter} onValueChange={setModuleFilter}>
                <SelectTrigger className="border-none shadow-none focus:ring-0 h-10 min-w-[160px] text-[10px] font-bold uppercase tracking-widest text-slate-600">
                    <SelectValue placeholder={t('All Modules')} />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">
                    <SelectItem value="all" className="text-xs">{t('All Modules')}</SelectItem>
                    <SelectItem value="spare_parts" className="text-xs">{t('Spare Parts')}</SelectItem>
                    <SelectItem value="inventory_parts" className="text-xs">{t('Inventory')}</SelectItem>
                    <SelectItem value="asset_parts" className="text-xs">{t('Assets')}</SelectItem>
                </SelectContent>
            </Select>
        </div>
      </div>

      <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-b border-slate-100 h-14">
                  <TableHead className="h-14 px-6 text-center">
                    <Button variant="ghost" onClick={() => handleSort('module')} className="h-8 px-2 mx-auto text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      {t('Source Registry')} <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="h-14">
                    <Button variant="ghost" onClick={() => handleSort('code')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      {t('Code')} <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="h-14">
                    <Button variant="ghost" onClick={() => handleSort('name')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      {t('Name')} <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Description')}</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">{t('Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={5} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : filteredAndSortedCategories.length > 0 ? (
                  filteredAndSortedCategories.map((category) => (
                    <TableRow key={category.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-6 text-center">{getModuleBadge(category.module)}</TableCell>
                      <TableCell className="px-6 font-mono text-[11px] font-bold text-slate-400">
                        {category.code}
                      </TableCell>
                      <TableCell className="font-bold text-slate-900 text-sm">{category.name}</TableCell>
                      <TableCell className="text-slate-500 text-xs italic max-w-[400px] truncate">{category.description || '—'}</TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openFormDialog(category)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(category)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={5} className="h-64 text-center text-muted-foreground italic">{t('No categories found matching your search.')}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <LayoutGrid className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedCategory ? t('Edit Category') : t('Create Category')}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">{t('Define structural classification for inventory assets.')}</DialogDescription>
            </DialogHeader>
          </div>
          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            <div className="grid grid-cols-1 gap-6">
              <div className="space-y-2">
                <Label htmlFor="module" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Database className="h-3.5 w-3.5" /> {t('System Module *')}</Label>
                <Select value={module} onValueChange={setModule}>
                    <SelectTrigger className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all">
                        <SelectValue placeholder={t('Assign to module')} />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                        <SelectItem value="spare_parts" className="text-xs py-2.5">{t('Spare Parts Registry')}</SelectItem>
                        <SelectItem value="inventory_parts" className="text-xs py-2.5">{t('Bulk Inventory')}</SelectItem>
                        <SelectItem value="asset_parts" className="text-xs py-2.5">{t('Hardware Asset Registry')}</SelectItem>
                    </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="code" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Hash className="h-3.5 w-3.5" /> {t('Classification Code *')}</Label>
                <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-mono font-bold focus:bg-white transition-all" placeholder="e.g. 01" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Info className="h-3.5 w-3.5" /> {t('Category Name *')}</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all" placeholder="e.g. IT Equipment" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><MessageSquare className="h-3.5 w-3.5" /> {t('Extended Description')}</Label>
                <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[120px] rounded-2xl bg-slate-50 border-slate-100 font-medium focus:bg-white transition-all py-3" placeholder={t('Optional context about this category...')} />
              </div>
            </div>
            <DialogFooter className="gap-2 pt-4">
              <DialogClose asChild><Button type="button" variant="ghost" className="rounded-xl font-bold text-xs uppercase tracking-widest h-12">{t('Cancel')}</Button></DialogClose>
              <Button type="submit" className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 transition-all font-bold text-xs uppercase tracking-widest shadow-lg">
                <Save className="mr-2 h-4 w-4" /> {selectedCategory ? t('Save Changes') : t('Create Category')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2.5rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">{t('Delete Category?')}</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                {t('This will permanently remove')} <strong>"{selectedCategory?.name}"</strong>. {t('Existing assets using this category may become orphaned.')}
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200 transition-colors">{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg">{t('Confirm Delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}