
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Employee, Department, Location } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { MoreHorizontal, PlusCircle, Search } from 'lucide-react';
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
import { EmployeeForm } from '@/components/EmployeeForm';
import { Badge } from '@/components/ui/badge';

function EmployeesSkeleton() {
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

// Augment Employee type for the table
type EmployeeWithRelations = Employee & {
    departments: Department | null;
    locations: Location | null;
    manager: { name: string } | null;
}

export function EmployeeManagement() {
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<EmployeeWithRelations[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeWithRelations | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('employees')
        .select('*, departments(*), locations(*), manager:manager_id(name)')
        .order('name', { ascending: true });

      if (error) throw error;
      if (data) {
        setEmployees(data as any[]);
      }
    } catch (error) {
      toast({
        title: 'Error fetching employees',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);
  
  const handleFormSubmitted = () => {
    fetchEmployees();
    setFormOpen(false);
    setSelectedEmployee(null);
  }

  const openCreateDialog = () => {
    setSelectedEmployee(null);
    setFormOpen(true);
  };

  const openEditDialog = (employee: EmployeeWithRelations) => {
    setSelectedEmployee(employee);
    setFormOpen(true);
  };

  const openDeleteDialog = (employee: EmployeeWithRelations) => {
    setSelectedEmployee(employee);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedEmployee) return;

    try {
      const { error } = await supabase
        .from('employees')
        .delete()
        .eq('id', selectedEmployee.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Employee "${selectedEmployee.name}" has been deleted.`,
      });
      fetchEmployees();
    } catch (error) {
      toast({
        title: 'Error deleting employee',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedEmployee(null);
    }
  };

  const filteredEmployees = useMemo(() => {
    return employees.filter(employee => {
      const query = searchQuery.toLowerCase();
      
      const searchMatch = !searchQuery || (
        employee.name?.toLowerCase().includes(query) ||
        employee.email?.toLowerCase().includes(query) ||
        employee.title?.toLowerCase().includes(query) ||
        employee.badge_number?.toLowerCase().includes(query)
      );
      
      return searchMatch;
    });
  }, [employees, searchQuery]);


  if (loading) {
    return <EmployeesSkeleton />;
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="flex justify-between items-center mb-4 gap-4">
        <h1 className="text-2xl font-bold">Manage Employees</h1>
        <div className="flex items-center gap-2">
            <Button onClick={openCreateDialog}>
              <PlusCircle className="mr-2" />
              Create Employee
            </Button>
        </div>
      </div>
       <div className="flex items-center gap-4 mb-4">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search by name, email, title..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full max-w-sm"
                />
            </div>
        </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Manager</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead>Badge Number</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEmployees.length > 0 ? (
                filteredEmployees.map((employee) => (
                  <TableRow key={employee.id}>
                    <TableCell className="font-medium">{employee.name || 'N/A'}</TableCell>
                    <TableCell>{employee.email || 'N/A'}</TableCell>
                    <TableCell>{employee.title || 'N/A'}</TableCell>
                    <TableCell>{employee.departments?.name || 'N/A'}</TableCell>
                    <TableCell>{employee.locations?.name || 'N/A'}</TableCell>
                    <TableCell>{employee.manager?.name || 'N/A'}</TableCell>
                    <TableCell>{employee.notes || 'N/A'}</TableCell>
                    <TableCell>{employee.badge_number || 'N/A'}</TableCell>
                    <TableCell>
                        <Badge variant={employee.archived ? 'destructive' : 'success'}>
                            {employee.archived ? 'Archived' : 'Active'}
                        </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button aria-haspopup="true" size="icon" variant="ghost">
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Toggle menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuItem onClick={() => openEditDialog(employee)}>Edit</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openDeleteDialog(employee)} className="text-red-600">Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={10} className="h-24 text-center">
                    No employees found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      
      {/* Create/Edit Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{selectedEmployee ? 'Edit Employee' : 'Create New Employee'}</DialogTitle>
            <DialogDescription>
              {selectedEmployee ? `Update the details for "${selectedEmployee.name}".` : 'Fill out the form below to add a new employee.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-grow overflow-y-auto pr-6 -mr-6">
            <EmployeeForm
                employee={selectedEmployee}
                onFormSubmitted={handleFormSubmitted}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the employee
              "{selectedEmployee?.name}" from the database.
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
