
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Supplier } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { MoreHorizontal, PlusCircle, Search, Upload, Edit, Trash2, Download } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SupplierForm } from '@/components/SupplierForm';
import { SupplierImportDialog } from '@/components/SupplierImportDialog';
import { Checkbox } from './ui/checkbox';


function SuppliersSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(15)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(15)].map((_, j) => (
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

export function SupplierManagement() {
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isImportDialogOpen, setImportDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [selectedRows, setSelectedRows] = useState(new Set<string>());

  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) {
        setSuppliers(data);
      }
    } catch (error) {
      toast({
        title: 'Error fetching suppliers',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);
  
  const handleFormSubmitted = () => {
    fetchSuppliers();
    setFormOpen(false);
    setSelectedSupplier(null);
  }

  const handleSuppliersImported = () => {
    fetchSuppliers();
    setImportDialogOpen(false);
  };

  const openCreateDialog = () => {
    setSelectedSupplier(null);
    setFormOpen(true);
  };

  const openEditDialog = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setFormOpen(true);
  };

  const openDeleteDialog = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedSupplier) return;

    try {
      const { error } = await supabase
        .from('suppliers')
        .delete()
        .eq('id', selectedSupplier.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Supplier "${selectedSupplier.supplier_company_name}" has been deleted.`,
      });
      fetchSuppliers();
    } catch (error) {
      toast({
        title: 'Error deleting supplier',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedSupplier(null);
    }
  };

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter(supplier => {
      const query = searchQuery.toLowerCase();
      
      return !searchQuery || (
        supplier.supplier_company_name?.toLowerCase().includes(query) ||
        supplier.email?.toLowerCase().includes(query) ||
        supplier.coordinator_name?.toLowerCase().includes(query)
      );
    });
  }, [suppliers, searchQuery]);

  const paginatedSuppliers = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredSuppliers.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredSuppliers, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredSuppliers.length / rowsPerPage);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedRows(new Set(paginatedSuppliers.map(s => s.id)));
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
    return <SuppliersSkeleton />;
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="flex justify-between items-center mb-4 gap-4">
        <h1 className="text-2xl font-bold">Suppliers ({filteredSuppliers.length})</h1>
        <div className="flex items-center gap-2">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full sm:w-auto"
                />
            </div>
            <Button variant="outline" onClick={() => {}} disabled>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
            <Button onClick={openCreateDialog}>
                <PlusCircle className="mr-2 h-4 w-4" />
                New
            </Button>
            <SupplierImportDialog isOpen={isImportDialogOpen} onOpenChange={setImportDialogOpen} onImported={handleSuppliersImported}/>
        </div>
      </div>
     
      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="px-4"><Checkbox onCheckedChange={handleSelectAll} checked={selectedRows.size > 0 && selectedRows.size === paginatedSuppliers.length} /></TableHead>
              <TableHead>NAME</TableHead>
              <TableHead>ADDRESS</TableHead>
              <TableHead>CITY</TableHead>
              <TableHead>STATE</TableHead>
              <TableHead>ZIP</TableHead>
              <TableHead>COUNTRY</TableHead>
              <TableHead>CONTACT</TableHead>
              <TableHead>PHONE</TableHead>
              <TableHead>FAX</TableHead>
              <TableHead>EMAIL</TableHead>
              <TableHead>URL</TableHead>
              <TableHead>NOTES</TableHead>
              <TableHead className="text-center">EDIT</TableHead>
              <TableHead className="text-center">DELETE</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={15} className="h-24 text-center">
                  Loading suppliers...
                </TableCell>
              </TableRow>
            ) : paginatedSuppliers.length > 0 ? (
              paginatedSuppliers.map((supplier) => (
                <TableRow key={supplier.id}>
                  <TableCell className="px-4"><Checkbox checked={selectedRows.has(supplier.id)} onCheckedChange={(checked) => handleSelectRow(supplier.id, Boolean(checked))} /></TableCell>
                  <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                          <img src={supplier.image_url || `https://logo.clearbit.com/${supplier.url ? new URL(supplier.url).hostname : 'example.com'}`} alt={supplier.supplier_company_name || ''} className="h-6 w-6 object-contain" onError={(e) => { e.currentTarget.src = 'https://placehold.co/24'; }}/>
                          <span>{supplier.supplier_company_name || 'N/A'}</span>
                      </div>
                  </TableCell>
                  <TableCell>{supplier.office_address || '-'}</TableCell>
                  <TableCell>{supplier.city || '-'}</TableCell>
                  <TableCell>{supplier.state || '-'}</TableCell>
                  <TableCell>{supplier.zip || '-'}</TableCell>
                  <TableCell>{supplier.country || '-'}</TableCell>
                  <TableCell>{supplier.coordinator_name || '-'}</TableCell>
                  <TableCell>{supplier.phone_number || '-'}</TableCell>
                  <TableCell>{supplier.fax || '-'}</TableCell>
                  <TableCell>{supplier.email || '-'}</TableCell>
                  <TableCell><a href={supplier.url || '#'} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{supplier.url || '-'}</a></TableCell>
                  <TableCell className="max-w-[150px] truncate">{supplier.remarks || '-'}</TableCell>
                  <TableCell className="text-center">
                      <Button variant="ghost" size="icon" onClick={() => openEditDialog(supplier)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                  </TableCell>
                  <TableCell className="text-center">
                    <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(supplier)} className="text-destructive hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={15} className="h-24 text-center">
                  No suppliers found.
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
            <Button
              variant="outline"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              &lt; Prev
            </Button>
             <div className="w-10 text-center p-2 bg-primary text-primary-foreground rounded-md text-sm">{page}</div>
            <Button
              variant="outline"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              Next &gt;
            </Button>
        </div>
      </div>
      
      {/* Create/Edit Supplier Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{selectedSupplier ? 'Edit Supplier' : 'Create New Supplier'}</DialogTitle>
            <DialogDescription>
              {selectedSupplier ? `Update the details for "${selectedSupplier.supplier_company_name}".` : 'Fill out the form below to add a new supplier.'}
            </DialogDescription>
          </DialogHeader>
          <SupplierForm
            supplier={selectedSupplier}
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
              This action cannot be undone. This will permanently delete the supplier
              "{selectedSupplier?.supplier_company_name}" from the database.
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
