
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Employee, Department, Location, Project } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { MoreHorizontal, PlusCircle, Search, Edit, Trash2, Filter, Download, RefreshCw, Tag, Keyboard, Droplet, Barcode } from 'lucide-react';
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
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import Link from 'next/link';

function EmployeesSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(13)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(10)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(13)].map((_, j) => (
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
    projects?: Project | null;
    manager: { name: string } | null;
    assets_count: number;
    accessories_count: number;
    consumables_count: number;
    licenses_count: number;
}

export function EmployeeManagement() {
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<EmployeeWithRelations[]>([]);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeWithRelations | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [selectedRows, setSelectedRows] = useState(new Set<string>());

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      
      // Fetch data in parallel to perform manual join for projects
      const [
        { data: employeesData, error: employeesError },
        { data: projectsData, error: projectsError },
        { data: assetsData, error: assetsError },
        { data: accessoriesData, error: accessoriesError },
        { data: consumablesData, error: consumablesError },
        { data: licenseAssignmentsData, error: licenseAssignmentsError },
      ] = await Promise.all([
        supabase
          .from('employees')
          .select('*, departments(*), locations(*), manager:manager_id(name)')
          .order('name', { ascending: true }),
        supabase.from('projects').select('*'),
        supabase.from('asset_parts').select('owner'),
        supabase.from('accessories').select('owner'),
        supabase.from('consumables').select('owner'),
        supabase.from('license_assignments').select('employee_name')
      ]);

      if (employeesError) throw employeesError;
      if (projectsError) console.warn('Projects data could not be joined.');
      if (!employeesData) {
        setEmployees([]);
        setLoading(false);
        return;
      }
      
      const projectsMap = new Map((projectsData || []).map(p => [p.id, p]));
      const assetCounts = (assetsData || []).reduce((acc, { owner }) => {
          if(owner) acc[owner] = (acc[owner] || 0) + 1;
          return acc;
      }, {} as Record<string, number>);

      const accessoryCounts = (accessoriesData || []).reduce((acc, { owner }) => {
          if(owner) acc[owner] = (acc[owner] || 0) + 1;
          return acc;
      }, {} as Record<string, number>);

      const consumableCounts = (consumablesData || []).reduce((acc, { owner }) => {
          if(owner) acc[owner] = (acc[owner] || 0) + 1;
          return acc;
      }, {} as Record<string, number>);

      const licenseCounts = (licenseAssignmentsData || []).reduce((acc, { employee_name }) => {
          if(employee_name) acc[employee_name] = (acc[employee_name] || 0) + 1;
          return acc;
      }, {} as Record<string, number>);

      const employeesWithCounts = employeesData.map(employee => ({
          ...employee,
          projects: employee.project_id ? projectsMap.get(employee.project_id) : null,
          assets_count: assetCounts[employee.name] || 0,
          accessories_count: accessoryCounts[employee.name] || 0,
          consumables_count: consumableCounts[employee.name] || 0,
          licenses_count: licenseCounts[employee.name] || 0,
      }));

      setEmployees(employeesWithCounts as any[]);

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
  
  const handleFormSubmitted = (newEmployee: Employee) => {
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
      
      return !searchQuery || (
        employee.name?.toLowerCase().includes(query) ||
        employee.email?.toLowerCase().includes(query) ||
        employee.title?.toLowerCase().includes(query) ||
        employee.badge_number?.toLowerCase().includes(query)
      );
    });
  }, [employees, searchQuery]);

  const paginatedEmployees = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredEmployees.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredEmployees, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredEmployees.length / rowsPerPage);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedRows(new Set(paginatedEmployees.map(e => e.id)));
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
    return <EmployeesSkeleton />;
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
        <h1 className="text-2xl font-bold">Employees ({filteredEmployees.length})</h1>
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
            <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4"/>Filter</Button>
            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
            <Button variant="outline" disabled><RefreshCw className="mr-2 h-4 w-4"/>Synchronization</Button>
            <Button onClick={openCreateDialog}><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
          </div>
      </div>
        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">
                  <Checkbox 
                    onCheckedChange={(checked) => handleSelectAll(checked as boolean)}
                    checked={selectedRows.size === paginatedEmployees.length && paginatedEmployees.length > 0}
                  />
                </TableHead>
                <TableHead>NAME</TableHead>
                <TableHead>EMAIL</TableHead>
                <TableHead>TITLE</TableHead>
                <TableHead>PROJECT</TableHead>
                <TableHead>DEPARTMENT</TableHead>
                <TableHead>MANAGER</TableHead>
                <TableHead>NOTES</TableHead>
                <TableHead>BADGE NUMBER</TableHead>
                <TableHead className="text-center"><Tag className="h-5 w-5 inline-block" /></TableHead>
                <TableHead className="text-center"><Keyboard className="h-5 w-5 inline-block" /></TableHead>
                <TableHead className="text-center"><Droplet className="h-5 w-5 inline-block" /></TableHead>
                <TableHead className="text-center"><Barcode className="h-5 w-5 inline-block" /></TableHead>
                <TableHead className="text-center">EDIT</TableHead>
                <TableHead className="text-center">DELETE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedEmployees.length > 0 ? (
                paginatedEmployees.map((employee) => (
                  <TableRow key={employee.id}>
                    <TableCell className="px-4">
                       <Checkbox 
                         checked={selectedRows.has(employee.id)}
                         onCheckedChange={(checked) => handleSelectRow(employee.id, Boolean(checked))}
                       />
                    </TableCell>
                    <TableCell className="font-medium">
                      <Link href={`/data-manage/employees/${employee.id}`} className="text-primary hover:underline">
                        <div className="flex items-center gap-2">
                            <span>{employee.name || 'N/A'}</span>
                            {employee.archived && <Badge variant="secondary">Archived</Badge>}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>{employee.email || 'N/A'}</TableCell>
                    <TableCell>{employee.title || 'N/A'}</TableCell>
                    <TableCell>{employee.projects?.name || 'N/A'}</TableCell>
                    <TableCell>{employee.departments?.name || 'N/A'}</TableCell>
                    <TableCell>{employee.manager?.name || 'N/A'}</TableCell>
                    <TableCell>{employee.notes || '-'}</TableCell>
                    <TableCell>{employee.badge_number || 'N/A'}</TableCell>
                    <TableCell className="text-center">{employee.assets_count || 0}</TableCell>
                    <TableCell className="text-center">{employee.accessories_count || 0}</TableCell>
                    <TableCell className="text-center">{employee.consumables_count || 0}</TableCell>
                    <TableCell className="text-center">{employee.licenses_count || 0}</TableCell>
                    <TableCell className="text-center">
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(employee)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                    </TableCell>
                    <TableCell className="text-center">
                         <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(employee)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={15} className="h-24 text-center">
                    No employees found.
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
