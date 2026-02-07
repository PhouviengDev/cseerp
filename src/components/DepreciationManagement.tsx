
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Depreciation } from '@/types';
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
import { DepreciationForm } from '@/components/DepreciationForm';
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

function DepreciationsSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(6)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(6)].map((_, j) => (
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

export function DepreciationManagement() {
  const [loading, setLoading] = useState(true);
  const [depreciations, setDepreciations] = useState<Depreciation[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedDepreciation, setSelectedDepreciation] = useState<Depreciation | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [sortColumn, setSortColumn] = useState<keyof Depreciation>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');


  const fetchDepreciations = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('depreciations')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      setDepreciations(data || []);
    } catch (error) {
      toast({
        title: 'Error fetching depreciations',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepreciations();
  }, []);
  
  const handleFormSubmitted = () => {
    fetchDepreciations();
    setFormOpen(false);
    setSelectedDepreciation(null);
  }

  const openCreateDialog = () => {
    setSelectedDepreciation(null);
    setFormOpen(true);
  };

  const openEditDialog = (depreciation: Depreciation) => {
    setSelectedDepreciation(depreciation);
    setFormOpen(true);
  };

  const openDeleteDialog = (depreciation: Depreciation) => {
    setSelectedDepreciation(depreciation);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedDepreciation) return;

    try {
      const { error } = await supabase
        .from('depreciations')
        .delete()
        .eq('id', selectedDepreciation.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Depreciation "${selectedDepreciation.name}" has been deleted.`,
      });
      fetchDepreciations();
    } catch (error) {
      toast({
        title: 'Error deleting depreciation',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedDepreciation(null);
    }
  };
  
  const handleSort = (column: keyof Depreciation) => {
    if (sortColumn === column) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  }

  const sortedDepreciations = useMemo(() => {
    return [...depreciations]
      .filter(dep => dep.name.toLowerCase().includes(searchQuery.toLowerCase()))
      .sort((a, b) => {
        const aValue = a[sortColumn];
        const bValue = b[sortColumn];

        if (aValue === bValue) return 0;

        const order = sortDirection === 'asc' ? 1 : -1;

        if (typeof aValue === 'number' && typeof bValue === 'number') {
          return (aValue - bValue) * order;
        }

        if (typeof aValue === 'string' && typeof bValue === 'string') {
          return aValue.localeCompare(bValue) * order;
        }

        return 0;
      });
  }, [depreciations, searchQuery, sortColumn, sortDirection]);

  const paginatedDepreciations = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return sortedDepreciations.slice(startIndex, startIndex + rowsPerPage);
  }, [sortedDepreciations, page, rowsPerPage]);

  const totalPages = Math.ceil(sortedDepreciations.length / rowsPerPage);

  if (loading) {
    return <DepreciationsSkeleton />;
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
        <h1 className="text-2xl font-bold">Depreciations ({sortedDepreciations.length})</h1>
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
                    Name <ArrowUpDown className="ml-2 h-4 w-4" />
                  </Button>
                </TableHead>
                <TableHead>
                   <Button variant="ghost" onClick={() => handleSort('duration_months')}>
                    Duration <ArrowUpDown className="ml-2 h-4 w-4" />
                  </Button>
                </TableHead>
                <TableHead>
                  <Button variant="ghost" onClick={() => handleSort('minimum_value')}>
                    Minimum Value <ArrowUpDown className="ml-2 h-4 w-4" />
                  </Button>
                </TableHead>
                <TableHead className="text-center">EDIT</TableHead>
                <TableHead className="text-center">DELETE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedDepreciations.length > 0 ? (
                paginatedDepreciations.map((depreciation) => (
                  <TableRow key={depreciation.id}>
                    <TableCell className="px-4"><Checkbox /></TableCell>
                    <TableCell className="font-medium">{depreciation.name}</TableCell>
                    <TableCell>{depreciation.duration_months} months</TableCell>
                    <TableCell>USD {depreciation.minimum_value}</TableCell>
                    <TableCell className="text-center">
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(depreciation)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                    </TableCell>
                    <TableCell className="text-center">
                         <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(depreciation)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">
                    No depreciations found.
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
            <DialogTitle>{selectedDepreciation ? 'Edit Depreciation' : 'Create New Depreciation'}</DialogTitle>
            <DialogDescription>
              {selectedDepreciation ? `Update the details for "${selectedDepreciation.name}".` : 'Fill out the form below to add a new depreciation rule.'}
            </DialogDescription>
          </DialogHeader>
            <DepreciationForm
                depreciation={selectedDepreciation}
                onFormSubmitted={handleFormSubmitted}
            />
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the depreciation rule "{selectedDepreciation?.name}".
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
