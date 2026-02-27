'use client';

import { useEffect, useState } from 'react';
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
  DialogTrigger,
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
import { PlusCircle, MoreHorizontal, Edit, Trash2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [usefulLife, setUsefulLife] = useState('');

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
    // Auto-generate code in XX-XX format if creating a new group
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
        
        const nextNum = String(maxNum + 1).padStart(2, '0');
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
        // Update
        const { error } = await supabase.from('groups').update(groupData).eq('id', selectedGroup.id);
        if (error) throw error;
        toast({ title: 'Success', description: 'Group updated successfully.' });
      } else {
        // Create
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
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">Manage Groups</h1>
        <Button onClick={() => openFormDialog(null)}>
          <PlusCircle className="mr-2" />
          Create New
        </Button>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[200px]">Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Useful Life</TableHead>
              <TableHead className="w-[100px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(3)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-5 w-3/4" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-full" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-full" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : groups.length > 0 ? (
              groups.map((group) => (
                <TableRow key={group.id}>
                  <TableCell className="font-mono">{group.code}</TableCell>
                  <TableCell>{group.name}</TableCell>
                  <TableCell>{group.categories?.name || 'N/A'}</TableCell>
                  <TableCell>{group.useful_life ? `${group.useful_life} Years` : 'N/A'}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openFormDialog(group)}>
                          <Edit className="mr-2 h-4 w-4" />
                          <span>Edit</span>
                        </DropdownMenuItem>
                         <DropdownMenuItem onClick={() => openDeleteDialog(group)} className="text-destructive">
                          <Trash2 className="mr-2 h-4 w-4" />
                          <span>Delete</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  No groups found. Get started by creating one.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>{selectedGroup ? 'Edit Group' : 'Create New Group'}</DialogTitle>
              <DialogDescription>
                Fill in the details for the group below.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="category" className="text-right">
                  Category
                </Label>
                <Select value={categoryId} onValueChange={handleCategoryChange}>
                    <SelectTrigger className="col-span-3">
                        <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                        {categories.map(cat => (
                            <SelectItem key={cat.id} value={cat.id}>
                                {cat.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="code" className="text-right">
                  Code
                </Label>
                <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} className="col-span-3" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="name" className="text-right">
                  Name
                </Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} className="col-span-3" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="useful_life" className="text-right">
                  Useful Life (Years)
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
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
