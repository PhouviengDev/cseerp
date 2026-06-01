'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import type { Group, Category } from '@/types';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PlusCircle, Edit, Trash2, Search, ArrowUpDown, Layers, Hash, Info, Clock, ChevronRight, Save, Loader2, Database } from 'lucide-react';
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
import { cn } from '@/lib/utils';
import { Badge } from './ui/badge';
import { useLanguage } from '@/contexts/LanguageContext';

export function GroupManagement() {
  const { t } = useLanguage();
  const [groups, setGroups] = useState<Group[]>([]);
  const [categories, setAllCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  
  // Form State
  const [formModule, setFormModule] = useState<string>('spare_parts');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [usefulLife, setUsefulLife] = useState('');

  // Filter, Sort & Pagination State
  const [searchQuery, setSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [sortColumn, setSortColumn] = useState<string>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  const { toast } = useToast();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [
        { data: groupsData, error: groupsError },
        { data: categoriesData, error: categoriesError }
      ] = await Promise.all([
        supabase.from('groups').select('*, categories(id, name, code, module)').order('code', { ascending: true }),
        supabase.from('categories').select('*').order('name', { ascending: true })
      ]);

      if (groupsError) throw groupsError;
      if (categoriesError) throw categoriesError;

      setGroups(groupsData as any[] || []);
      setAllCategories(categoriesData || []);
    } catch (error) {
      toast({
        title: t('Error fetching data'),
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const filteredAndSortedGroups = useMemo(() => {
    let result = [...groups];

    if (moduleFilter !== 'all') {
        result = result.filter(g => g.categories?.module === moduleFilter);
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (g) =>
          g.name.toLowerCase().includes(query) ||
          g.code.toLowerCase().includes(query) ||
          g.categories?.name.toLowerCase().includes(query)
      );
    }

    result.sort((a, b) => {
      let aVal: any;
      let bVal: any;

      switch (sortColumn) {
        case 'code': aVal = a.code; bVal = b.code; break;
        case 'name': aVal = a.name; bVal = b.name; break;
        case 'category': aVal = a.categories?.name || ''; bVal = b.categories?.name || ''; break;
        case 'module': aVal = a.categories?.module || ''; bVal = b.categories?.module || ''; break;
        default: aVal = a.code; bVal = b.code;
      }

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [groups, searchQuery, moduleFilter, sortColumn, sortDirection]);

  const paginatedGroups = useMemo(() => {
    const start = (page - 1) * rowsPerPage;
    return filteredAndSortedGroups.slice(start, start + rowsPerPage);
  }, [filteredAndSortedGroups, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedGroups.length / rowsPerPage);

  const openFormDialog = (group: Group | null) => {
    setSelectedGroup(group);
    if (group) {
      setCode(group.code);
      setName(group.name);
      setCategoryId(group.category_id);
      setFormModule(group.categories?.module || 'spare_parts');
      setUsefulLife(group.useful_life?.toString() || '');
    } else {
      setCode('');
      setName('');
      setCategoryId('');
      setFormModule('spare_parts');
      setUsefulLife('');
    }
    setFormOpen(true);
  };

  const filteredCategoriesForForm = useMemo(() => {
    return categories.filter(c => c.module === formModule);
  }, [categories, formModule]);

  const handleCategoryChange = (val: string) => {
    setCategoryId(val);
    if (!selectedGroup && val) {
      const category = categories.find(c => c.id === val);
      if (category) {
        const prefix = category.code.trim();
        const categoryGroups = groups.filter(g => g.category_id === val);
        
        let maxNum = 0;
        categoryGroups.forEach(g => {
          if (!g.code) return;
          const match = g.code.match(/(\d+)$/);
          if (match) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
          }
        });
        
        const nextNum = String(maxNum + 1);
        // Bulk Inventory uses X1 format, others use X-1
        if (formModule === 'inventory_parts') {
          setCode(`${prefix}${nextNum}`);
        } else {
          setCode(`${prefix}-${nextNum}`);
        }
      }
    }
  };
  
  const openDeleteDialog = (group: Group) => {
    setSelectedGroup(group);
    setDeleteDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name || !categoryId) {
      toast({ title: t('Validation Error'), description: t('Code, Name, and Category are required.'), variant: 'destructive' });
      return;
    }
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    try {
      const groupData = { 
        code, 
        name, 
        category_id: categoryId, 
        user_id: user.id,
        useful_life: usefulLife ? parseInt(usefulLife, 10) : null 
      };
      if (selectedGroup) {
        const { error } = await supabase.from('groups').update(groupData).eq('id', selectedGroup.id);
        if (error) throw error;
        toast({ title: t('Success'), description: t('Group updated successfully.') });
      } else {
        const { error } = await supabase.from('groups').insert(groupData);
        if (error) throw error;
        toast({ title: t('Success'), description: t('New group created successfully.') });
      }
      setFormOpen(false);
      fetchData();
    } catch (error) {
      toast({ title: t('Database Error'), description: (error as Error).message, variant: 'destructive' });
    }
  };
  
  const handleDelete = async () => {
    if (!selectedGroup) return;
    try {
      const { error } = await supabase.from('groups').delete().eq('id', selectedGroup.id);
      if (error) throw error;
      toast({ title: t('Success'), description: t('Group deleted successfully.') });
      setDeleteDialogOpen(false);
      fetchData();
    } catch(error) {
      toast({ title: t('Error Deleting'), description: (error as Error).message, variant: 'destructive' });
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
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full font-body">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">{t('Data Manage')}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">{t('Groups')}</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">{t('Taxonomy Groups')}</h1>
          <Button onClick={() => openFormDialog(null)} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
            <PlusCircle className="mr-2 h-4 w-4" /> {t('Create Group')}
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder={t('Search by code, name or category...')} 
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
                      {t('Module')} <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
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
                  <TableHead className="h-14">
                    <Button variant="ghost" onClick={() => handleSort('category')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      {t('Category')} <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Useful Life')}</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">{t('Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={6} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : paginatedGroups.length > 0 ? (
                  paginatedGroups.map((group) => (
                    <TableRow key={group.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-6 text-center">{getModuleBadge(group.categories?.module)}</TableCell>
                      <TableCell className="px-6 font-mono text-[11px] font-bold text-slate-400">{group.code}</TableCell>
                      <TableCell className="font-bold text-slate-900 text-sm">{group.name}</TableCell>
                      <TableCell className="text-slate-500 text-xs font-medium italic">{group.categories?.name || '—'}</TableCell>
                      <TableCell className="text-slate-900 text-xs font-bold">{group.useful_life ? `${group.useful_life} ${t('Years')}` : '—'}</TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openFormDialog(group)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(group)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={6} className="h-64 text-center text-muted-foreground italic">{t('No groups found.')}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Bundle Definitions')}</span>
          <span className="font-bold text-slate-900">{filteredAndSortedGroups.length} {t('Records')}</span>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Rows:')}</span>
            <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
              <SelectTrigger className="w-20 h-9 bg-white border-none shadow-sm rounded-xl font-bold text-xs"><SelectValue /></SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                {[10, 25, 50, 100].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">{t('Previous')}</Button>
            <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">{t('Page')} {page} {t('of')} {totalPages || 1}</div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">{t('Next')}</Button>
          </div>
        </div>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <Layers className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedGroup ? t('Edit Group') : t('Create Group')}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">{t('Organize assets into logical groupings within a category.')}</DialogDescription>
            </DialogHeader>
          </div>
          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            <div className="grid grid-cols-1 gap-6">
              <div className="space-y-2">
                <Label htmlFor="form-module" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Database className="h-3.5 w-3.5" /> {t('Target Module *')}</Label>
                <Select value={formModule} onValueChange={(v) => { setFormModule(v); setCategoryId(''); }}>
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
                <Label htmlFor="category" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Layers className="h-3.5 w-3.5" /> {t('Parent Category *')}</Label>
                <Select value={categoryId} onValueChange={handleCategoryChange} disabled={!formModule}>
                    <SelectTrigger className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all">
                        <SelectValue placeholder={formModule ? t('Select a category') : t('Pick module first')} />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                        {filteredCategoriesForForm.map(cat => (
                            <SelectItem key={cat.id} value={cat.id} className="text-xs py-2.5">
                                {cat.code} — {cat.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="code" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Hash className="h-3.5 w-3.5" /> {t('Sub-group Code *')}</Label>
                <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-mono font-bold focus:bg-white transition-all" placeholder="AUTO-GENERATED" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Info className="h-3.5 w-3.5" /> {t('Group Name *')}</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all" placeholder={t('Group Name')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="useful_life" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Clock className="h-3.5 w-3.5" /> {t('Useful Life (Years)')}</Label>
                <Input 
                  id="useful_life" 
                  type="number" 
                  value={usefulLife} 
                  onChange={(e) => setUsefulLife(e.target.value)} 
                  className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all" 
                  placeholder="e.g. 5"
                />
              </div>
            </div>
            <DialogFooter className="gap-2 pt-4">
              <DialogClose asChild><Button type="button" variant="ghost" className="rounded-xl font-bold text-xs uppercase tracking-widest h-12">{t('Cancel')}</Button></DialogClose>
              <Button type="submit" className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 transition-all font-bold text-xs uppercase tracking-widest shadow-lg">
                <Save className="mr-2 h-4 w-4" /> {selectedGroup ? t('Save Changes') : t('Create Group')}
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
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">{t('Delete Group?')}</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                {t('Removing group is permanent. Assets associated with this group may lose their classification.')} (<strong>"{selectedGroup?.name}"</strong>)
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200 transition-colors">{t('Keep Group')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg">{t('Confirm Delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}