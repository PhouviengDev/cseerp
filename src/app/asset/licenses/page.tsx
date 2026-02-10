'use client';

import { useEffect, useMemo, useState, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { License, Category, Supplier, Location, Department } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Edit, Trash2, Download, Columns, Filter } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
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
import { Checkbox } from '@/components/ui/checkbox';
import { format } from 'date-fns';
import { LicenseForm } from '@/components/LicenseForm';
import { AssignLicenseDialog } from '@/components/AssignLicenseDialog';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type LicenseWithRelations = License & {
  categories: Category | null;
  locations: Location | null;
  departments: Department | null;
  assignments: { id: string; employee_name?: string; asset_id?: string }[];
};

function LicensesSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="flex justify-between mb-4">
        <Skeleton className="h-10 w-64" />
        <div className="flex gap-2">
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(19)].map((_, i) => (
                <TableHead key={i}><Skeleton className="h-5 w-full" /></TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(19)].map((_, j) => (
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

function LicensesPageContent() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [licenses, setLicenses] = useState<LicenseWithRelations[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isAssignDialogOpen, setAssignDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedLicense, setSelectedLicense] = useState<LicenseWithRelations | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const router = useRouter();
  const { toast } = useToast();

  const fetchLicenses = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('licenses')
        .select('*, categories(*), locations(*), departments(*), license_assignments(id, employee_name, asset_id)');

      if (error) throw error;
      setLicenses(data as any[] || []);
    } catch (error) {
      toast({
        title: 'Error fetching licenses',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
        return;
      }
      await fetchLicenses();
    };
    getSessionAndData();
  }, [router, toast]);

  const handleActionComplete = () => {
    fetchLicenses();
    setCreateDialogOpen(false);
    setEditDialogOpen(false);
    setAssignDialogOpen(false);
    setSelectedLicense(null);
  };

  const openAssignDialog = (license: LicenseWithRelations) => {
    setSelectedLicense(license);
    setAssignDialogOpen(true);
  };
  
  const openEditDialog = (license: LicenseWithRelations) => {
    setSelectedLicense(license);
    setEditDialogOpen(true);
  };
  
  const openDeleteDialog = (license: LicenseWithRelations) => {
    setSelectedLicense(license);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedLicense) return;
    try {
      // First delete assignments
      await supabase.from('license_assignments').delete().eq('license_id', selectedLicense.id);
      // Then delete the license
      await supabase.from('licenses').delete().eq('id', selectedLicense.id);
      toast({ title: 'Success!', description: 'License deleted successfully.' });
      handleActionComplete();
    } catch (error) {
      toast({ title: 'Error deleting license', description: (error as Error).message, variant: 'destructive' });
    }
  };

  const filteredLicenses = useMemo(() => {
    return licenses.filter(license => 
      license.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      license.product?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      license.manufacturer?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [licenses, searchQuery]);

  const paginatedLicenses = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredLicenses.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredLicenses, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredLicenses.length / rowsPerPage);

  if (loading || !session) {
    return <AppLayout session={session}><LicensesSkeleton /></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
          <h1 className="text-2xl font-bold">Licenses ({filteredLicenses.length})</h1>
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
            <Button variant="outline" disabled><Columns className="mr-2 h-4 w-4"/>Columns</Button>
            <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4"/>Filter</Button>
            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
            <Button onClick={() => setCreateDialogOpen(true)}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
          </div>
        </div>

        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px] px-4"><Checkbox /></TableHead>
                <TableHead>Image</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Available</TableHead>
                <TableHead>Checkout</TableHead>
                <TableHead>Checkin</TableHead>
                <TableHead>Expiration</TableHead>
                <TableHead>Purchase Date</TableHead>
                <TableHead>Purchase Cost</TableHead>
                <TableHead>Order Number</TableHead>
                <TableHead>Min Seats</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Manufacturer</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Depreciation</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead>Auto-Renewal</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedLicenses.length > 0 ? paginatedLicenses.map(license => {
                const assignedSeats = license.assignments?.length || 0;
                const availableSeats = license.total_seats - assignedSeats;

                return (
                  <TableRow key={license.id}>
                    <TableCell className="px-4"><Checkbox /></TableCell>
                    <TableCell>
                      <Link href={`/asset/licenses/${license.id}`}>
                        <img src={license.image_url || 'https://placehold.co/60'} alt={license.name || 'License'} className="w-10 h-10 object-cover rounded-md" />
                      </Link>
                    </TableCell>
                    <TableCell className="font-medium">
                      <Link href={`/asset/licenses/${license.id}`} className="text-primary hover:underline">
                        {license.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>{availableSeats}/{license.total_seats}</span>
                        <Progress value={(availableSeats / license.total_seats) * 100} className="w-20" />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button variant="outline" size="sm" onClick={() => openAssignDialog(license)} disabled={availableSeats <= 0}>Checkout</Button>
                    </TableCell>
                     <TableCell>
                      <Button variant="secondary" size="sm" onClick={() => openAssignDialog(license)} disabled={assignedSeats <= 0}>Checkin</Button>
                    </TableCell>
                    <TableCell>{license.expiration_date ? format(new Date(license.expiration_date), 'PP') : '-'}</TableCell>
                    <TableCell>{license.purchase_date ? format(new Date(license.purchase_date), 'PP') : '-'}</TableCell>
                    <TableCell>{license.purchase_cost ? `USD ${license.purchase_cost.toFixed(2)}` : '-'}</TableCell>
                    <TableCell>{license.order_number || '-'}</TableCell>
                    <TableCell>{license.reorder_threshold || '-'}</TableCell>
                    <TableCell><Link href="#" className="text-primary hover:underline">{license.categories?.name || '-'}</Link></TableCell>
                    <TableCell>{license.manufacturer || '-'}</TableCell>
                    <TableCell><Link href="#" className="text-primary hover:underline">{license.supplier || '-'}</Link></TableCell>
                    <TableCell><Link href="#" className="text-primary hover:underline">{license.locations?.name || '-'}</Link></TableCell>
                    <TableCell>{license.depreciation ? `${license.depreciation}%` : '-'}</TableCell>
                    <TableCell>{license.departments?.name || '-'}</TableCell>
                    <TableCell>{license.notes || '-'}</TableCell>
                    <TableCell>{license.auto_renewal_enabled ? <Badge>Enabled</Badge> : '-'}</TableCell>
                    <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(license)}><Edit className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(license)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                    </TableCell>
                  </TableRow>
                )
              }) : (
                <TableRow>
                  <TableCell colSpan={20} className="h-24 text-center">No licenses found.</TableCell>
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
      </div>
      
      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Create New License</DialogTitle></DialogHeader>
          <LicenseForm license={null} onFormSubmitted={handleActionComplete} />
        </DialogContent>
      </Dialog>
      
      {selectedLicense && (
        <>
          <Dialog open={isAssignDialogOpen} onOpenChange={setAssignDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Manage Seats for: {selectedLicense.name}</DialogTitle>
                <DialogDescription>
                  {selectedLicense.total_seats - (selectedLicense.assignments?.length || 0)} of {selectedLicense.total_seats} seats available.
                </DialogDescription>
              </DialogHeader>
              <AssignLicenseDialog license={selectedLicense} onAssignmentChanged={handleActionComplete} />
            </DialogContent>
          </Dialog>

          <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>Edit License: {selectedLicense.name}</DialogTitle></DialogHeader>
              <LicenseForm license={selectedLicense} onFormSubmitted={handleActionComplete} />
            </DialogContent>
          </Dialog>

          <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
              <AlertDialogContent>
                  <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                      This action cannot be undone. This will permanently delete the license "{selectedLicense.name}" and all its seat assignments.
                  </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteConfirm}>Delete</AlertDialogAction>
                  </AlertDialogFooter>
              </AlertDialogContent>
          </AlertDialog>
        </>
      )}

    </AppLayout>
  );
}

export default function LicensesPage() {
    return (
        <Suspense fallback={<AppLayout session={null}><LicensesSkeleton /></AppLayout>}>
            <LicensesPageContent />
        </Suspense>
    )
}
