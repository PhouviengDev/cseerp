
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { License, LicenseAssignment, Employee, Category, Location, Department } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Edit, Trash2, MoreHorizontal, UserPlus, Filter, Download, Columns } from 'lucide-react';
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
import { format } from 'date-fns';
import { LicenseForm } from '@/components/LicenseForm';
import { AssignLicenseDialog } from '@/components/AssignLicenseDialog';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import Link from 'next/link';

type LicenseWithRelations = License & {
    license_assignments: LicenseAssignment[];
    categories: Category | null;
    locations: Location | null;
    departments: Department | null;
}

function LicensesSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="flex justify-between mb-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-10 w-24" />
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

export default function LicensesPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [licenses, setLicenses] = useState<LicenseWithRelations[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isAssignDialogOpen, setAssignDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedLicense, setSelectedLicense] = useState<LicenseWithRelations | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();
  const { toast } = useToast();
  
  const searchParams = useSearchParams();
  const [filter, setFilter] = useState<string | null>(null);

  useEffect(() => {
    setFilter(searchParams.get('filter'));
  }, [searchParams]);

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const employeeEmailMap = useMemo(() => {
    return new Map(employees.map(e => [e.name, e.email]));
  }, [employees]);

  const fetchLicenses = async () => {
    setLoading(true);
    try {
      const [
        { data, error },
        { data: employeesData, error: employeesError },
      ] = await Promise.all([
        supabase
          .from('licenses')
          .select('*, license_assignments(*), categories(*), locations(*), departments(*)'),
        supabase.from('employees').select('name, email')
      ]);

      if (error) throw error;
      if (employeesError) throw employeesError;
      setLicenses(data || []);
      setEmployees(employeesData || []);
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
  
  const handleFormSubmitted = () => {
    fetchLicenses();
    setFormOpen(false);
    setSelectedLicense(null);
  };
  
  const handleAssignmentChanged = () => {
    fetchLicenses();
    setAssignDialogOpen(false);
    setSelectedLicense(null);
  }

  const openCreateDialog = () => {
    setSelectedLicense(null);
    setFormOpen(true);
  };
  
  const openEditDialog = (license: LicenseWithRelations) => {
    setSelectedLicense(license);
    setFormOpen(true);
  };

  const openAssignDialog = (license: LicenseWithRelations) => {
    setSelectedLicense(license);
    setAssignDialogOpen(true);
  }
  
  const openDeleteDialog = (license: LicenseWithRelations) => {
    setSelectedLicense(license);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedLicense) return;

    try {
      // Deleting a license will cascade and delete all its assignments
      const { error } = await supabase
        .from('licenses')
        .delete()
        .eq('id', selectedLicense.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `License "${selectedLicense.name}" has been deleted.`,
      });
      fetchLicenses();
    } catch (error) {
      toast({
        title: 'Error deleting license',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedLicense(null);
    }
  };

  const filteredLicenses = useMemo(() => {
    let filteredData = licenses;

    if (filter === 'expired') {
      filteredData = licenses.filter(license => {
        if (!license.expiration_date) return false;
        return new Date(license.expiration_date) < new Date();
      });
    } else if (filter === 'expiring_soon') {
      const today = new Date();
      const upcomingLimit = new Date();
      upcomingLimit.setDate(today.getDate() + 30);
      filteredData = licenses.filter(license => {
        if (!license.expiration_date) return false;
        const expiryDate = new Date(license.expiration_date);
        return expiryDate >= today && expiryDate <= upcomingLimit;
      });
    }
    
    return filteredData.filter(license =>
      license.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      license.product?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      license.manufacturer?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [licenses, searchQuery, filter]);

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
             <Button variant="outline" disabled><Edit className="mr-2 h-4 w-4"/>Bulk Edit</Button>
            <Button variant="outline" disabled><Columns className="mr-2 h-4 w-4"/>Columns</Button>
            <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4"/>Filter</Button>
            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
            <Button onClick={openCreateDialog}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
          </div>
        </div>

        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4"><Checkbox /></TableHead>
                <TableHead>Image</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Available</TableHead>
                <TableHead>Checkout</TableHead>
                <TableHead>Checkin</TableHead>
                <TableHead>License Name</TableHead>
                <TableHead>License Email</TableHead>
                <TableHead>Expiration</TableHead>
                <TableHead>Purchase Date</TableHead>
                <TableHead>Purchase Cost</TableHead>
                <TableHead>Order number</TableHead>
                <TableHead>Min Seats</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Manufacturer</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Depreciation</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead>Auto-Renewal Enabled</TableHead>
                <TableHead>Edit</TableHead>
                <TableHead>Delete</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedLicenses.length > 0 ? paginatedLicenses.map(license => {
                  const assignedSeats = license.license_assignments?.length || 0;
                  const totalSeats = license.total_seats;
                  const availableSeats = totalSeats - assignedSeats;
                  const isExpired = license.expiration_date ? new Date(license.expiration_date) < new Date() : false;
                  
                  const latestAssignment = license.license_assignments?.sort((a,b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
                  const assignedName = latestAssignment?.employee_name;
                  const assignedEmail = assignedName ? employeeEmailMap.get(assignedName) : '-';

                  return (
                    <TableRow key={license.id}>
                      <TableCell className="px-4"><Checkbox /></TableCell>
                      <TableCell>
                        <Link href={`/asset/licenses/${license.id}`}>
                          <img src={license.image_url || `https://placehold.co/40x40?text=${license.name.substring(0,2)}`} alt={license.name} className="w-10 h-10 object-cover rounded-md" />
                        </Link>
                      </TableCell>
                      <TableCell className="font-medium">
                        <Link href={`/asset/licenses/${license.id}`} className="text-primary hover:underline">
                            {license.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span>{availableSeats}/{totalSeats}</span>
                          <Progress value={(assignedSeats / totalSeats) * 100} className="w-20" />
                        </div>
                      </TableCell>
                      <TableCell>
                         <Button variant="outline" size="icon" className="h-8 w-8 bg-green-100 hover:bg-green-200 text-green-700" onClick={() => openAssignDialog(license)} disabled={availableSeats <= 0}>
                          {'>'}
                         </Button>
                      </TableCell>
                      <TableCell>
                         <Button variant="outline" size="icon" className="h-8 w-8 bg-blue-100 hover:bg-blue-200 text-blue-700" onClick={() => openAssignDialog(license)} disabled={assignedSeats <= 0}>
                          {'<'}
                         </Button>
                      </TableCell>
                      <TableCell>{license.license_name || '-'}</TableCell>
                      <TableCell>{license.license_email || '-'}</TableCell>
                      <TableCell>
                        {license.expiration_date ? (
                           <Badge variant={isExpired ? 'destructive' : 'secondary'}>{format(new Date(license.expiration_date), 'PPP')}</Badge>
                        ) : '-'}
                      </TableCell>
                      <TableCell>{license.purchase_date ? format(new Date(license.purchase_date), 'PPP') : '-'}</TableCell>
                      <TableCell>{license.purchase_cost ? `USD ${license.purchase_cost.toFixed(2)}` : '-'}</TableCell>
                      <TableCell>{license.order_number || '-'}</TableCell>
                      <TableCell>{license.reorder_threshold || '-'}</TableCell>
                      <TableCell>{license.categories?.name || '-'}</TableCell>
                      <TableCell>{license.manufacturer || '-'}</TableCell>
                      <TableCell>{license.supplier || '-'}</TableCell>
                      <TableCell>{license.locations?.name || '-'}</TableCell>
                      <TableCell>{license.depreciation ? `${license.depreciation}%` : '-'}</TableCell>
                      <TableCell>{license.departments?.name || '-'}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{license.notes || '-'}</TableCell>
                      <TableCell>{license.auto_renewal_enabled ? 'Yes' : 'No'}</TableCell>
                      <TableCell>
                         <Button variant="ghost" size="icon" onClick={() => openEditDialog(license)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                      </TableCell>
                      <TableCell>
                         <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(license)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
              }) : (
                <TableRow>
                  <TableCell colSpan={23} className="h-24 text-center">No licenses found.</TableCell>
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
      </div>
      
      {/* Dialogs */}
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
                <DialogTitle>{selectedLicense ? 'Edit License' : 'Create New License'}</DialogTitle>
                <DialogDescription>
                    Fill out the form below to {selectedLicense ? 'update the' : 'add a new'} license.
                </DialogDescription>
            </DialogHeader>
            <LicenseForm license={selectedLicense} onFormSubmitted={handleFormSubmitted} />
          </DialogContent>
      </Dialog>
      
      {selectedLicense && (
          <Dialog open={isAssignDialogOpen} onOpenChange={setAssignDialogOpen}>
              <DialogContent className="max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Manage Assignments for: {selectedLicense.name}</DialogTitle>
                    <DialogDescription>
                        Assign this license to an asset or employee. {selectedLicense.total_seats - (selectedLicense.license_assignments?.length || 0)} seats available.
                    </DialogDescription>
                </DialogHeader>
                <AssignLicenseDialog license={selectedLicense} onAssignmentChanged={handleAssignmentChanged}/>
              </DialogContent>
          </Dialog>
      )}

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the license "{selectedLicense?.name}" and all of its assignments.
                </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteConfirm}>Delete</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

    </AppLayout>
  );
}
