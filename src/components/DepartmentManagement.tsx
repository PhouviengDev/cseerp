'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import type { Department } from '@/types';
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PlusCircle, Edit, Trash2, Search, ArrowUpDown, Hash, Info, ChevronRight, Building, Save } from 'lucide-react';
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
import { Skeleton } from './ui/skeleton';
import Link from 'next/link';
import { Card, CardContent } from './ui/card';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';

export function DepartmentManagement() {
  const { t } = useLanguage();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [sortColumn, setSortColumn] = useState<string>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const { toast } = useToast();

  const fetchDepartments = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .order('code', { ascending: true });

      if (error) throw error;
      setDepartments(data || []);
    } catch (error) {
      toast({
        title: t('Error fetching departments'),
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const filteredAndSortedDepartments = useMemo(() => {
    let result = [...departments];
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (d) =>
          d.name.toLowerCase().includes(query) ||
          d.code.toLowerCase().includes(query)
      );
    }
    result.sort((a, b) => {
      let aVal: any;
      let bVal: any;
      switch (sortColumn) {
        case 'code': aVal = a.code; bVal = b.code; break;
        case 'name': aVal = a.name; bVal = b.name; break;
        default: aVal = a.code; bVal = b.code;
      }
      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
    return result;
  }, [departments, searchQuery, sortColumn, sortDirection]);

  const openFormDialog = (department: Department | null) => {
    setSelectedDepartment(department);
    if (department) {
      setCode(department.code);
      setName(department.name);
    } else {
      let maxNum = 0;
      departments.forEach(d => {
        const num = parseInt(d.code, 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      });
      setCode(String(maxNum + 1).padStart(2, '0'));
      setName('');
    }
    setFormOpen(true);
  };
  
  const openDeleteDialog = (department: Department) => {
    setSelectedDepartment(department);
    setDeleteDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name) {
      toast({ title: t('Validation Error'), description: t('Code and Name are required.'), variant: 'destructive' });
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    try {
      if (selectedDepartment) {
        const { error } = await supabase.from('departments').update({ code, name }).eq('id', selectedDepartment.id);
        if (error) throw error;
        toast({ title: t('Department Updated') });
      } else {
        const { error } = await supabase.from('departments').insert({ code, name, user_id: user.id });
        if (error) throw error;
        toast({ title: t('Department Created') });
      }
      setFormOpen(false);
      fetchDepartments();
    } catch (error) {
      toast({ title: t('Error'), description: (error as Error).message, variant: 'destructive' });
    }
  };
  
  const handleDelete = async () => {
    if (!selectedDepartment) return;
    try {
      const { error } = await supabase.from('departments').delete().eq('id', selectedDepartment.id);
      if (error) throw error;
      toast({ title: t('Department Deleted') });
      setDeleteDialogOpen(false);
      fetchDepartments();
    } catch(error) {
      toast({ title: t('Error Deleting'), description: (error as Error).message, variant: 'destructive' });
    }
  }

  return (
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full font-body">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">{t('Data Manage')}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">{t('Departments')}</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">{t('Organization Departments')}</h1>
          <Button onClick={() => openFormDialog(null)} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
            <PlusCircle className="mr-2 h-4 w-4" /> {t('Create Department')}
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder={t('Search by code or name...')} 
            value={searchQuery} 
            onChange={(e) => setSearchQuery(e.target.value)} 
            className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-sm font-medium" 
          />
        </div>
      </div>

      <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-b border-slate-100">
                  <TableHead className="h-14 px-6">
                    <Button variant="ghost" onClick={() => handleSort('code')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      {t('Code')} <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="h-14">
                    <Button variant="ghost" onClick={() => handleSort('name')} className="h-8 px-2 -ml-2 text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:bg-transparent hover:text-slate-900">
                      {t('Name')} <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                    </Button>
                  </TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">{t('Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={3} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : filteredAndSortedDepartments.length > 0 ? (
                  filteredAndSortedDepartments.map((department) => (
                    <TableRow key={department.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-6 font-mono text-[11px] font-bold text-slate-400">{department.code}</TableCell>
                      <TableCell>
                        <Link href={`/data-manage/departments/${department.id}`} className="font-bold text-slate-900 text-sm hover:text-primary hover:underline transition-colors">
                          {department.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openFormDialog(department)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(department)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={3} className="h-64 text-center text-muted-foreground italic">{t('No departments found.')}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <Building className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedDepartment ? t('Edit Department') : t('Register Department')}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">{t('Modify organizational unit metadata and identifiers.')}</DialogDescription>
            </DialogHeader>
          </div>
          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            <div className="grid grid-cols-1 gap-6">
              <div className="space-y-2">
                <Label htmlFor="code" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Hash className="h-3.5 w-3.5" /> {t('Department ID/Code')}</Label>
                <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-mono font-bold focus:bg-white transition-all" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Info className="h-3.5 w-3.5" /> {t('Official Name')}</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all" />
              </div>
            </div>
            <DialogFooter className="gap-2 pt-4">
              <DialogClose asChild><Button type="button" variant="ghost" className="rounded-xl font-bold text-xs uppercase tracking-widest h-12">{t('Cancel')}</Button></DialogClose>
              <Button type="submit" className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 transition-all font-bold text-xs uppercase tracking-widest shadow-lg">
                <Save className="mr-2 h-4 w-4" /> {selectedDepartment ? t('Save Changes') : t('Create Department')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">{t('Delete Department?')}</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                {t('Deleting')} <strong>"{selectedDepartment?.name}"</strong> {t('is permanent. Ensure no employees or assets are currently linked to this unit.')}
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">{t('Keep Department')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg">{t('Confirm Delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}