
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
import { PlusCircle, Edit, Trash2, Search, ArrowUpDown, Layers, Hash, Info, Clock } from 'lucide-react';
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
        case 'code':
          aVal = a.code;
          bVal = b.code;
          break;
        case 'name':
          aVal = a.name;
          bVal = b.name;
          break;
        case 'category':
          aVal = a.categories?.name || '';
          bVal = b.categories?.name || '';
          break;
        default:
          aVal = a.code;
          bVal = b.code;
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
    <div className="p-4 sm:p-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <h1 className="text-2xl font-bold">Manage Groups</h1>
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by code or name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button onClick={() => openFormDialog(null)} className="w-full sm:w-auto">
            <PlusCircle className="mr-2 h-4 w-4" />
            Create New
          </Button>
        </div>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[150px]">
                <Button variant="ghost" onClick={() => handleSort('code')} className="-ml-4 hover:bg-transparent px-4">
                  Code <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
              <TableHead>
                <Button variant="ghost" onClick={() => handleSort('name')} className="-ml-4 hover:bg-transparent px-4">
                  Name <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
              <TableHead>
                <Button variant="ghost" onClick={() => handleSort('category')} className="-ml-4 hover:bg-transparent px-4">
                  Category <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
              </TableHead>
              <TableHead>Useful Life</TableHead>
              <TableHead className="w-[120px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-20 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : filteredAndSortedGroups.length > 0 ? (
              filteredAndSortedGroups.map((group) => (
                <TableRow key={group.id}>
                  <TableCell className="font-mono">{group.code}</TableCell>
                  <TableCell className="font-medium">{group.name}</TableCell>
                  <TableCell>{group.categories?.name || 'N/A'}</TableCell>
                  <TableCell>{group.useful_life ? `${group.useful_life} Years` : 'N/A'}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => openFormDialog(group)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(group)} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                  No groups found matching your search.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>{selectedGroup ? 'Edit Group' : 'Create New Group'}</DialogTitle>
              <DialogDescription>
                Fill in the details for the group below.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="category" className="text-right flex items-center gap-2 justify-end text-xs uppercase font-bold text-muted-foreground">
                  <Layers className="h-3.5 w-3.5" /> Category
                </Label>
                <Select value={categoryId} onValueChange={handleCategoryChange}>
                    <SelectTrigger className="col-span-3">
                        <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                        {categories.map(cat => (
                            <SelectItem key={cat.id} value={cat.id}>
                                {cat.code} — {cat.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="code" className="text-right flex items-center gap-2 justify-end text-xs uppercase font-bold text-muted-foreground">
                  <Hash className="h-3.5 w-3.5" /> Code
                </Label>
                <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} className="col-span-3 font-mono" placeholder="e.g. IT-1" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="name" className="text-right flex items-center gap-2 justify-end text-xs uppercase font-bold text-muted-foreground">
                  <Info className="h-3.5 w-3.5" /> Name
                </Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} className="col-span-3" placeholder="Group Name" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="useful_life" className="text-right flex items-center gap-2 justify-end text-xs uppercase font-bold text-muted-foreground leading-tight">
                  <Clock className="h-3.5 w-3.5" /> Life (Yrs)
                </Label>
                <Input 
                  id="useful_life" 
                  type="number" 
                  value={usefulLife} 
                  onChange={(e) => setUsefulLife(e.target.value)} 
                  className="col-span-3" 
                  placeholder="e.g. 5"
                />
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">Cancel</Button>
              </DialogClose>
              <Button type="submit">{selectedGroup ? 'Save Changes' : 'Create Group'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the group "{selectedGroup?.name}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
