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
import { PlusCircle, Edit, Trash2, Search, ArrowUpDown, Layers, Hash, Info, Clock, ChevronRight, Save, Loader2 } from 'lucide-react';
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

export function GroupManagement() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  
  // Form State
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [usefulLife, setUsefulLife] = useState('');

  // Filter & Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [sortColumn, setSortColumn] = useState<string>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const { toast } = useToast();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [
        { data: groupsData, error: groupsError },
        { data: categoriesData, error: categoriesError }
      ] = await Promise.all([
        supabase.from('groups').select('*, categories(id, name, code)').order('code', { ascending: true }),
        supabase.from('categories').select('*').order('name', { ascending: true })
      ]);

      if (groupsError) throw groupsError;
      if (categoriesError) throw categoriesError;

      setGroups(groupsData as any[] || []);
      setCategories(categoriesData || []);
    } catch (error) {
      toast({
        title: 'Error fetching data',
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

    // Filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (g) =>
          g.name.toLowerCase().includes(query) ||
          g.code.toLowerCase().includes(query) ||
          g.categories?.name.toLowerCase().includes(query)
      );
    }

    // Sort
    result.sort((a, b) => {
      let aVal: any;
      let bVal: any;

      switch (sortColumn) {
        case 'code': aVal = a.code; bVal = b.code; break;
        case 'name': aVal = a.name; bVal = b.name; break;
        case 'category': aVal = a.categories?.name || ''; bVal = b.categories?.name || ''; break;
        default: aVal = a.code; bVal = b.code;
      }

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [groups, searchQuery, sortColumn, sortDirection]);

  const openFormDialog = (group: Group | null) => {
    setSelectedGroup(group);
    if (group) {
      setCode(group.code);
      setName(group.name);
      setCategoryId(group.category_id);
      setUsefulLife(group.useful_life?.toString() || '');
    } else {
      setCode('');
      setName('');
      setCategoryId('');
      setUsefulLife('');
    }
    setFormOpen(true);
  };

  const handleCategoryChange = (val: string) => {
    setCategoryId(val);
    if (!selectedGroup && val) {
      const category = categories.find(c => c.id === val);
      if (category) {
        const prefix = category.code.trim();
        const categoryGroups = groups.filter(g => g.category_id === val);
        
        let maxNum = 0;
        categoryGroups.forEach(g => {
          if (g.code && g.code.includes('-')) {
            const parts = g.code.split('-');
            const numPart = parts[parts.length - 1];
            const num = parseInt(numPart, 10);
            if (!isNaN(num) && num > maxNum) maxNum = num;
          }
        });
        
        const nextNum = String(maxNum + 1);
        setCode(`${prefix}-${nextNum}`);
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
      toast({ title: 'Validation Error', description: 'Code, Name, and Category are required.', variant: 'destructive' });
      return;
    }
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        toast({ title: 'Not authenticated', variant: 'destructive' });
        return;
    }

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
        toast({ title: 'Success', description: 'Group updated successfully.' });
      } else {
        const { error } = await supabase.from('groups').insert(groupData);
        if (error) throw error;
        toast({ title: 'Success', description: 'New group created successfully.' });
      }
      setFormOpen(false);
      fetchData();
    } catch (error) {
      toast({ title: 'Database Error', description: (error as Error).message, variant: 'destructive' });
    }
  };
  
  const handleDelete = async () => {
    if (!selectedGroup) return;
    try {
      const { error } = await supabase.from('groups').delete().eq('id', selectedGroup.id);
      if (error) throw error;
      toast({ title: 'Success', description: 'Group deleted successfully.' });
      setDeleteDialogOpen(false);
      fetchData();
    } catch(error) {
      toast({ title: 'Error Deleting', description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">Data Manage</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">Groups</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">Taxonomy Groups</h1>
          <Button onClick={() => openFormDialog(null)} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
            <PlusCircle className="mr-2 h-4 w-4" /> Create Group
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder="Search by code, name or category..." 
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
                  <TableHead className="h-14 px-6">
                    <Button variant="ghost" onClick={() => handleSort('code')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      Code <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="h-14">
                    <Button variant="ghost" onClick={() => handleSort('name')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      Name <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="h-14">
                    <Button variant="ghost" onClick={() => handleSort('category')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      Category <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Useful Life</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={5} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : filteredAndSortedGroups.length > 0 ? (
                  filteredAndSortedGroups.map((group) => (
                    <TableRow key={group.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-6 font-mono text-[11px] font-bold text-slate-400">{group.code}</TableCell>
                      <TableCell className="font-bold text-slate-900 text-sm">{group.name}</TableCell>
                      <TableCell className="text-slate-500 text-xs font-medium italic">{group.categories?.name || '—'}</TableCell>
                      <TableCell className="text-slate-900 text-xs font-bold">{group.useful_life ? `${group.useful_life} Years` : '—'}</TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openFormDialog(group)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(group)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={5} className="h-64 text-center text-muted-foreground italic">No groups found.</TableCell></TableRow>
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
                  <Layers className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedGroup ? 'Edit Group' : 'Create Group'}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">Organize assets into logical groupings within a category.</DialogDescription>
            </DialogHeader>
          </div>
          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            <div className="grid grid-cols-1 gap-6">
              <div className="space-y-2">
                <Label htmlFor="category" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Layers className="h-3.5 w-3.5" /> Parent Category</Label>
                <Select value={categoryId} onValueChange={handleCategoryChange}>
                    <SelectTrigger className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all">
                        <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                        {categories.map(cat => (
                            <SelectItem key={cat.id} value={cat.id} className="text-xs py-2.5">
                                {cat.code} — {cat.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="code" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Hash className="h-3.5 w-3.5" /> Sub-group Code</Label>
                <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-mono font-bold focus:bg-white transition-all" placeholder="e.g. IT-1" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Info className="h-3.5 w-3.5" /> Group Name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all" placeholder="Group Name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="useful_life" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Clock className="h-3.5 w-3.5" /> Useful Life (Years)</Label>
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
              <DialogClose asChild><Button type="button" variant="ghost" className="rounded-xl font-bold text-xs uppercase tracking-widest h-12">Cancel</Button></DialogClose>
              <Button type="submit" className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 transition-all font-bold text-xs uppercase tracking-widest shadow-lg">
                <Save className="mr-2 h-4 w-4" /> {selectedGroup ? 'Save Changes' : 'Create Group'}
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
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Delete Group?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                Removing <strong>"{selectedGroup?.name}"</strong> is permanent. Assets associated with this group may lose their classification.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">Keep Group</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg">Confirm Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
