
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
import { PlusCircle, Search, Edit, Trash2, Download, ArrowUpDown } from 'lucide-react';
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
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import Link from 'next/link';

function KitsSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(5)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(1)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(5)].map((_, j) => (
                  <TableCell key={j}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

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
  
  const handleFormSubmitted = () => {
    fetchKits();
    setFormOpen(false);
    setSelectedKit(null);
  }

  const openCreateDialog = () => {
    setSelectedKit(null);
    setFormOpen(true);
  };

  const openEditDialog = (kit: Kit) => {
    setSelectedKit(kit);
    setFormOpen(true);
  };

  const openDeleteDialog = (kit: Kit) => {
    setSelectedKit(kit);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedKit) return;

    try {
      const { error } = await supabase
        .from('kits')
        .delete()
        .eq('id', selectedKit.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Kit "${selectedKit.name}" has been deleted.`,
      });
      fetchKits();
    } catch (error) {
      toast({
        title: 'Error deleting kit',
        description: (error as Error).message,
        variant: 'destructive',
      });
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

        if (typeof aValue === 'string' && typeof bValue === 'string') {
          return aValue.localeCompare(bValue) * order;
        }

        return 0;
      });
  }, [kits, searchQuery, sortColumn, sortDirection]);

  const paginatedKits = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return sortedKits.slice(startIndex, startIndex + rowsPerPage);
  }, [sortedKits, page, rowsPerPage]);

  const totalPages = Math.ceil(sortedKits.length / rowsPerPage);

  if (loading) {
    return <KitsSkeleton />;
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
        <h1 className="text-2xl font-bold">Kits ({sortedKits.length})</h1>
         <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full sm:w-auto"
                />
            </div>
            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
            <Button onClick={openCreateDialog}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
          </div>
      </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4 w-[50px]"><Checkbox /></TableHead>
                <TableHead>
                  <Button variant="ghost" onClick={() => handleSort('name')}>
                    NAME <ArrowUpDown className="ml-2 h-4 w-4" />
                  </Button>
                </TableHead>
                <TableHead>CHECKOUT</TableHead>
                <TableHead className="text-center">EDIT</TableHead>
                <TableHead className="text-center">DELETE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedKits.length > 0 ? (
                paginatedKits.map((kit) => (
                  <TableRow key={kit.id}>
                    <TableCell className="px-4"><Checkbox /></TableCell>
                    <TableCell className="font-medium">{kit.name}</TableCell>
                    <TableCell>
                      <Button asChild className="bg-green-600 hover:bg-green-700 text-white">
                        <Link href={`/data-manage/kits/${kit.id}/checkout`}>
                          &gt; Checkout
                        </Link>
                      </Button>
                    </TableCell>
                    <TableCell className="text-center">
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(kit)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                    </TableCell>
                    <TableCell className="text-center">
                         <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(kit)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    No kits found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Show</span>
            <Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}>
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
          <DialogHeader>
            <DialogTitle>{selectedKit ? 'Edit Kit' : 'Create New Kit'}</DialogTitle>
            <DialogDescription>
              {/* A form for creating/editing kits will go here. */}
              Placeholder for Kit Form
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the kit "{selectedKit?.name}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
