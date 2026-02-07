'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Manufacturer } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Edit, Trash2, Download } from 'lucide-react';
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
import { ManufacturerForm } from '@/components/ManufacturerForm';
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import Papa from 'papaparse';

function ManufacturersSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(9)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(9)].map((_, j) => (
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

export function ManufacturerManagement() {
  const [loading, setLoading] = useState(true);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedManufacturer, setSelectedManufacturer] = useState<Manufacturer | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [selectedRows, setSelectedRows] = useState(new Set<string>());

  const fetchManufacturers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('manufacturers')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      setManufacturers(data || []);
    } catch (error) {
      toast({
        title: 'Error fetching manufacturers',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchManufacturers();
  }, []);
  
  const handleFormSubmitted = () => {
    fetchManufacturers();
    setFormOpen(false);
    setSelectedManufacturer(null);
  }

  const openCreateDialog = () => {
    setSelectedManufacturer(null);
    setFormOpen(true);
  };

  const openEditDialog = (manufacturer: Manufacturer) => {
    setSelectedManufacturer(manufacturer);
    setFormOpen(true);
  };

  const openDeleteDialog = (manufacturer: Manufacturer) => {
    setSelectedManufacturer(manufacturer);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedManufacturer) return;

    try {
      const { error } = await supabase
        .from('manufacturers')
        .delete()
        .eq('id', selectedManufacturer.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Manufacturer "${selectedManufacturer.name}" has been deleted.`,
      });
      fetchManufacturers();
    } catch (error) {
      toast({
        title: 'Error deleting manufacturer',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedManufacturer(null);
    }
  };
  
  const handleExport = () => {
    if (manufacturers.length === 0) {
      toast({ title: 'No data to export' });
      return;
    }
    const dataToExport = searchQuery ? filteredManufacturers : manufacturers;
    const csv = Papa.unparse(dataToExport);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'manufacturers_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful' });
  };

  const filteredManufacturers = useMemo(() => {
    return manufacturers.filter(manufacturer => {
      const query = searchQuery.toLowerCase();
      
      return !searchQuery || (
        manufacturer.name?.toLowerCase().includes(query) ||
        manufacturer.email?.toLowerCase().includes(query) ||
        manufacturer.phone?.toLowerCase().includes(query)
      );
    });
  }, [manufacturers, searchQuery]);

  const paginatedManufacturers = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredManufacturers.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredManufacturers, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredManufacturers.length / rowsPerPage);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedRows(new Set(paginatedManufacturers.map(e => e.id)));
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

  if (loading) {
    return <ManufacturersSkeleton />;
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
        <h1 className="text-2xl font-bold">Manufacturers ({filteredManufacturers.length})</h1>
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
            <Button variant="outline" onClick={handleExport}><Download className="mr-2 h-4 w-4"/>Export</Button>
            <Button onClick={openCreateDialog}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
          </div>
      </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">
                  <Checkbox 
                    onCheckedChange={(checked) => handleSelectAll(checked as boolean)}
                    checked={selectedRows.size === paginatedManufacturers.length && paginatedManufacturers.length > 0}
                  />
                </TableHead>
                <TableHead>NAME</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>SUPPORT URL</TableHead>
                <TableHead>PHONE</TableHead>
                <TableHead>EMAIL</TableHead>
                <TableHead>NOTES</TableHead>
                <TableHead className="text-center">EDIT</TableHead>
                <TableHead className="text-center">DELETE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedManufacturers.length > 0 ? (
                paginatedManufacturers.map((manufacturer) => (
                  <TableRow key={manufacturer.id}>
                    <TableCell className="px-4">
                       <Checkbox 
                         checked={selectedRows.has(manufacturer.id)}
                         onCheckedChange={(checked) => handleSelectRow(manufacturer.id, checked as boolean)}
                       />
                    </TableCell>
                    <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                            <img src={manufacturer.image_url || 'https://placehold.co/24'} alt={manufacturer.name} className="h-6 w-6 object-contain" />
                            <span>{manufacturer.name || 'N/A'}</span>
                        </div>
                    </TableCell>
                    <TableCell><a href={manufacturer.url || '#'} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{manufacturer.url || 'N/A'}</a></TableCell>
                    <TableCell><a href={manufacturer.support_url || '#'} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{manufacturer.support_url || 'N/A'}</a></TableCell>
                    <TableCell>{manufacturer.phone || 'N/A'}</TableCell>
                    <TableCell>{manufacturer.email || 'N/A'}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{manufacturer.notes || '-'}</TableCell>
                    <TableCell className="text-center">
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(manufacturer)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                    </TableCell>
                    <TableCell className="text-center">
                         <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(manufacturer)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={9} className="h-24 text-center">
                    No manufacturers found.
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
      
      {/* Create/Edit Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{selectedManufacturer ? 'Edit Manufacturer' : 'Create New Manufacturer'}</DialogTitle>
            <DialogDescription>
              {selectedManufacturer ? `Update the details for "${selectedManufacturer.name}".` : 'Fill out the form below to add a new manufacturer.'}
            </DialogDescription>
          </DialogHeader>
            <ManufacturerForm
                manufacturer={selectedManufacturer}
                onFormSubmitted={handleFormSubmitted}
            />
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the manufacturer
              "{selectedManufacturer?.name}" from the database.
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
