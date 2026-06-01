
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
import { 
  PlusCircle, 
  Search, 
  Edit, 
  Trash2, 
  Filter, 
  Download, 
  Tag, 
  Keyboard, 
  Droplet, 
  Barcode, 
  ChevronRight, 
  User, 
  Mail, 
  Briefcase, 
  Building, 
  Save, 
  Loader2, 
  LayoutGrid 
} from 'lucide-react';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Link from 'next/link';
import { Card, CardContent } from './ui/card';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';

function EmployeesSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="flex justify-between items-center">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-12 w-48 rounded-xl" />
      </div>
      <Skeleton className="h-[500px] w-full rounded-[2.5rem]" />
    </div>
  );
}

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
  const { t } = useLanguage();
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
      const [
        { data: employeesData, error: employeesError },
        { data: projectsData, error: projectsError },
        { data: assetsData },
        { data: accessoriesData },
        { data: consumablesData },
        { data: licenseAssignmentsData },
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
        title: t('Error fetching employees'),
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
        title: t('Success!'),
        description: `${t('Employee')} "${selectedEmployee.name}" ${t('has been deleted.')}`,
      });
      fetchEmployees();
    } catch (error) {
      toast({
        title: t('Error deleting employee'),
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
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">{t('Data Manage')}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">{t('Employees')}</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">{t('Staff Directory')}</h1>
          <Button onClick={openCreateDialog} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
            <PlusCircle className="mr-2 h-4 w-4" /> {t('New')}
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder={t('Search by name, email or badge ID...')} 
            value={searchQuery} 
            onChange={(e) => setSearchQuery(e.target.value)} 
            className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-sm font-medium" 
          />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" disabled className="h-12 px-5 rounded-2xl bg-white border-none shadow-sm text-xs font-bold uppercase tracking-widest text-slate-600">
            <Filter className="mr-2 h-4 w-4 text-primary" /> {t('Filter')}
          </Button>
          <Button variant="outline" disabled className="h-12 px-5 rounded-2xl bg-white border-none shadow-sm text-xs font-bold uppercase tracking-widest text-slate-600">
            <Download className="mr-2 h-4 w-4 text-primary" /> {t('Export')}
          </Button>
        </div>
      </div>

      <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-b border-slate-100">
                  <TableHead className="px-6 w-[50px] h-14">
                    <Checkbox 
                      onCheckedChange={(checked) => handleSelectAll(checked as boolean)}
                      checked={selectedRows.size > 0 && selectedRows.size === paginatedEmployees.length}
                    />
                  </TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Identify')}</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Position & Org')}</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Reference')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400"><Tag className="h-3.5 w-3.5 mx-auto" /></TableHead>
                  <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400"><Keyboard className="h-3.5 w-3.5 mx-auto" /></TableHead>
                  <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400"><Droplet className="h-3.5 w-3.5 mx-auto" /></TableHead>
                  <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400"><Barcode className="h-3.5 w-3.5 mx-auto" /></TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">{t('Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedEmployees.length > 0 ? (
                  paginatedEmployees.map((employee) => (
                    <TableRow key={employee.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-24">
                      <TableCell className="px-6">
                        <Checkbox 
                          checked={selectedRows.has(employee.id)}
                          onCheckedChange={(checked) => handleSelectRow(employee.id, Boolean(checked))}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Link href={`/data-manage/employees/${employee.id}`} className="font-bold text-slate-900 text-sm hover:text-primary hover:underline transition-colors flex items-center gap-2">
                            {employee.name}
                            {employee.archived && <Badge variant="secondary" className="text-[8px] h-4">{t('Archived')}</Badge>}
                          </Link>
                          <span className="text-[11px] text-slate-400 flex items-center gap-1.5"><Mail className="h-3 w-3" /> {employee.email}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-bold text-slate-700">{employee.title || '—'}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">{employee.departments?.name ? t(employee.departments.name) : t('Unassigned')}</span>
                            <span className="text-slate-200">|</span>
                            <span className="text-[10px] text-primary font-bold uppercase tracking-wider">{employee.projects?.name ? t(employee.projects.name) : t('General')}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-medium text-slate-500">{t('Badge:')} <span className="font-mono font-bold text-slate-900">{employee.badge_number || '—'}</span></span>
                          <span className="text-[10px] text-slate-400 italic truncate max-w-[150px]">{employee.notes || t('No remarks')}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center font-bold text-slate-900 text-xs">{employee.assets_count}</TableCell>
                      <TableCell className="text-center font-bold text-slate-900 text-xs">{employee.accessories_count}</TableCell>
                      <TableCell className="text-center font-bold text-slate-900 text-xs">{employee.consumables_count}</TableCell>
                      <TableCell className="text-center font-bold text-slate-900 text-xs">{employee.licenses_count}</TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(employee)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(employee)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={9} className="h-64 text-center text-muted-foreground italic">
                      {t('No employees found matching your search.')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Workforce Database')}</span>
          <span className="font-bold text-slate-900">{filteredEmployees.length} {t('Records')}</span>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Rows:')}</span>
            <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
              <SelectTrigger className="w-20 h-9 bg-white border-none shadow-sm rounded-xl font-bold text-xs"><SelectValue /></SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                {[10, 20, 50, 100].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">{t('Previous')}</Button>
            <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">{t('Page')} {page} {t('of')} {totalPages || 1}</div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">{t('Next')}</Button>
          </div>
        </div>
      </div>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <LayoutGrid className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedEmployee ? t('Edit Employee Profile') : t('New Employee')}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">{t('Update organizational details and identification for this member.')}</DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-grow overflow-y-auto">
            <div className="p-8">
              <EmployeeForm
                  employee={selectedEmployee}
                  onFormSubmitted={handleFormSubmitted}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">{t('Delete Employee Profile?')}</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                {t('This will permanently remove')} <strong>"{selectedEmployee?.name}"</strong> {t('from the directory. Any assets currently in their possession will be orphaned.')}
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200 transition-colors">{t('Keep profile')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg">{t('Confirm Delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
