'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { License, LicenseAssignment } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Search, Edit, Trash2, MoreHorizontal, UserPlus } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';
import { LicenseForm } from '@/components/LicenseForm';
import { AssignLicenseDialog } from '@/components/AssignLicenseDialog';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

type LicenseWithAssignments = License & {
    license_assignments: LicenseAssignment[];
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
              {[...Array(9)].map((_, i) => (
                <TableHead key={i}><Skeleton className="h-5 w-full" /></TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(9)].map((_, j) => (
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
  const [licenses, setLicenses] = useState<LicenseWithAssignments[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isAssignDialogOpen, setAssignDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedLicense, setSelectedLicense] = useState<LicenseWithAssignments | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();
  const { toast } = useToast();

  const fetchLicenses = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('licenses')
        .select('*, license_assignments(*)');

      if (error) throw error;
      setLicenses(data || []);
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
  
  const openEditDialog = (license: LicenseWithAssignments) => {
    setSelectedLicense(license);
    setFormOpen(true);
  };

  const openAssignDialog = (license: LicenseWithAssignments) => {
    setSelectedLicense(license);
    setAssignDialogOpen(true);
  }
  
  const openDeleteDialog = (license: LicenseWithAssignments) => {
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
    return licenses.filter(license =>
      license.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      license.product?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      license.manufacturer?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [licenses, searchQuery]);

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
            <Button onClick={openCreateDialog}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
          </div>
        </div>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>License Name</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Seats</TableHead>
                <TableHead>Manufacturer</TableHead>
                <TableHead>License Key</TableHead>
                <TableHead>Expiration Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLicenses.length > 0 ? filteredLicenses.map(license => {
                  const assignedSeats = license.license_assignments?.length || 0;
                  const totalSeats = license.total_seats;
                  const availableSeats = totalSeats - assignedSeats;
                  const isExpired = license.expiration_date ? new Date(license.expiration_date) < new Date() : false;

                  return (
                    <TableRow key={license.id}>
                      <TableCell className="font-medium">{license.name}</TableCell>
                      <TableCell>{license.product}</TableCell>
                       <TableCell>
                        <div className="flex items-center gap-2">
                          <span>{assignedSeats}/{totalSeats}</span>
                          <Progress value={(assignedSeats / totalSeats) * 100} className="w-20" />
                        </div>
                      </TableCell>
                      <TableCell>{license.manufacturer || '-'}</TableCell>
                      <TableCell className="font-mono">{license.license_key ? `••••${license.license_key.slice(-4)}` : '-'}</TableCell>
                      <TableCell>
                        {license.expiration_date ? (
                           <Badge variant={isExpired ? 'destructive' : 'secondary'}>{format(new Date(license.expiration_date), 'PPP')}</Badge>
                        ) : '-'}
                      </TableCell>
                      <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                              <DropdownMenuItem onClick={() => openAssignDialog(license)} disabled={availableSeats <= 0}><UserPlus className="mr-2 h-4 w-4" />Assign</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openEditDialog(license)}><Edit className="mr-2 h-4 w-4"/>Edit</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openDeleteDialog(license)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4"/>Delete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
              }) : (
                <TableRow>
                  <TableCell colSpan={9} className="h-24 text-center">No licenses found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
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
