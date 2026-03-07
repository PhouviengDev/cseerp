'use client';

import { useEffect, useMemo, useState, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { License, Category, Location, Department } from '@/types';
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
  Download, 
  Columns, 
  ArrowUpDown, 
  GripVertical, 
  Ticket,
  User,
  Monitor,
  ShieldAlert,
  Users,
  Calendar as CalendarIcon,
  Filter,
  Check
} from 'lucide-react';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { format, isPast, isBefore, addDays } from 'date-fns';
import { LicenseForm } from '@/components/LicenseForm';
import { AssignLicenseDialog } from '@/components/AssignLicenseDialog';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

type LicenseWithRelations = License & {
  categories: Category | null;
  locations: Location | null;
  departments: Department | null;
  assignments: { id: string; employee_name?: string; asset_id?: string }[];
};

const initialColumns = [
  { id: 'image_url', label: 'Image', visible: true, sortable: false },
  { id: 'name', label: 'License Name', visible: true, sortable: true },
  { id: 'checked_out_to', label: 'Checked Out To', visible: true, sortable: false },
  { id: 'seats', label: 'Availability', visible: true, sortable: true },
  { id: 'checkout_in', label: 'Checkout/In', visible: true, sortable: false },
  { id: 'product', label: 'Product', visible: true, sortable: true },
  { id: 'expiration_date', label: 'Expiration', visible: true, sortable: true },
  { id: 'manufacturer', label: 'Manufacturer', visible: true, sortable: true },
  { id: 'purchase_cost', label: 'Purchase Cost', visible: true, sortable: true },
  { id: 'auto_renewal', label: 'Auto-Renewal', visible: true, sortable: true },
];

const SortableHeader = ({ id, label, onSort, sortable }: { id: string, label: string, onSort: (id: string) => void, sortable: boolean }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative',
    zIndex: isDragging ? 10 : 0,
  };

  return (
    <TableHead ref={setNodeRef} style={style} {...attributes}>
        <div className="flex items-center gap-1">
            <span {...listeners} className="cursor-grab p-1">
                <GripVertical className="h-4 w-4 text-muted-foreground/40" />
            </span>
            {sortable ? (
                <Button variant="ghost" onClick={() => onSort(id)} className="px-2 py-1 -ml-1 text-[10px] uppercase font-bold tracking-widest hover:bg-transparent">
                {label}
                <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                </Button>
            ) : (
                <span className="font-bold text-[10px] uppercase tracking-widest px-2 opacity-70">{label}</span>
            )}
        </div>
    </TableHead>
  );
};

function LicensesSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-6">
      <div className="flex justify-between items-center">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
      </div>
      <Skeleton className="h-96 w-full rounded-xl" />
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

  const COLUMN_STORAGE_KEY = 'licenseColumnsOrder_v3';
  const [columns, setColumns] = useState(initialColumns);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    setIsInitialLoad(true);
    try {
      const saved = localStorage.getItem(COLUMN_STORAGE_KEY);
      if (saved) {
        const savedColumns = JSON.parse(saved);
        if (Array.isArray(savedColumns) && savedColumns.length > 0) {
            const defaultColumnMap = new Map(initialColumns.map(c => [c.id, c]));
            const savedColumnIds = new Set(savedColumns.map((c: any) => c.id));
            
            const newColumns = savedColumns.map((savedCol: any) => {
                const defaultCol = defaultColumnMap.get(savedCol.id);
                return defaultCol ? { ...defaultCol, visible: savedCol.visible } : null;
            }).filter(Boolean);

            initialColumns.forEach(initialCol => {
                if (!savedColumnIds.has(initialCol.id)) {
                    newColumns.push(initialCol);
                }
            });
            setColumns(newColumns as typeof initialColumns);
        }
      }
    } catch (e) {
      console.error("Failed to load columns config", e);
    }
    setIsInitialLoad(false);
  }, []);

  useEffect(() => {
    if (!isInitialLoad) {
      localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(columns.map(({ id, visible }) => ({ id, visible }))));
    }
  }, [columns, isInitialLoad]);

  const fetchLicenses = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('licenses')
        .select('*, assignments:license_assignments(id, employee_name, asset_id)')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setLicenses(data as any[] || []);
    } catch (error) {
      toast({ title: 'Error fetching licenses', description: (error as Error).message, variant: 'destructive' });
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
      await supabase.from('license_assignments').delete().eq('license_id', selectedLicense.id);
      await supabase.from('licenses').delete().eq('id', selectedLicense.id);
      toast({ title: 'Success!', description: 'License deleted successfully.' });
      handleActionComplete();
    } catch (error) {
      toast({ title: 'Error deleting license', description: (error as Error).message, variant: 'destructive' });
    }
  };

  const [sortColumn, setSortColumn] = useState<string | null>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const filteredAndSortedLicenses = useMemo(() => {
    let filtered = licenses.filter(license => {
      const query = searchQuery.toLowerCase();
      return (
        license.name?.toLowerCase().includes(query) ||
        license.product?.toLowerCase().includes(query) ||
        license.manufacturer?.toLowerCase().includes(query)
      );
    });

    if (sortColumn) {
      filtered.sort((a, b) => {
        let aValue: any;
        let bValue: any;

        switch(sortColumn) {
          case 'seats': aValue = a.total_seats - (a.assignments?.length || 0); bValue = b.total_seats - (b.assignments?.length || 0); break;
          default: aValue = (a as any)[sortColumn]; bValue = (b as any)[sortColumn];
        }

        if (aValue === null || aValue === undefined) return sortDirection === 'asc' ? 1 : -1;
        if (bValue === null || bValue === undefined) return sortDirection === 'asc' ? -1 : 1;

        if (typeof aValue === 'number' && typeof bValue === 'number') return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
        if (typeof aValue === 'string' && typeof bValue === 'string') return sortDirection === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
        return 0;
      });
    }

    return filtered;
  }, [licenses, searchQuery, sortColumn, sortDirection]);

  const paginatedLicenses = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAndSortedLicenses.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAndSortedLicenses, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedLicenses.length / rowsPerPage);
  
  // Quick stats calculation
  const totalAssetsCount = licenses.length;
  const assignedSeatsTotal = licenses.reduce((acc, lic) => acc + (lic.assignments?.length || 0), 0);
  const totalSeatsCount = licenses.reduce((acc, lic) => acc + lic.total_seats, 0);
  const alertCount = licenses.filter(lic => {
    if (!lic.expiration_date) return false;
    const exp = new Date(lic.expiration_date);
    return isBefore(exp, addDays(new Date(), 30));
  }).length;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleColumnDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setColumns((currentColumns) => {
        const oldIndex = currentColumns.findIndex((col) => col.id === active.id);
        const newIndex = currentColumns.findIndex((col) => col.id === over.id);
        return arrayMove(currentColumns, oldIndex, newIndex);
      });
    }
  };

  const renderCellContent = (license: LicenseWithRelations, columnId: string) => {
    const assignments = license.assignments || [];
    const assigned = assignments.length;
    const available = license.total_seats - assigned;

    switch (columnId) {
      case 'image_url': return (
        <Link href={`/asset/licenses/${license.id}`}>
          <div className="size-12 rounded-xl border bg-muted/20 flex items-center justify-center overflow-hidden transition-all hover:scale-105 shadow-sm">
            {license.image_url ? (
              <img src={license.image_url} alt={license.name} className="h-full w-full object-contain p-1.5" />
            ) : (
              <Ticket className="h-5 w-5 text-muted-foreground/30" />
            )}
          </div>
        </Link>
      );
      case 'name': return (
        <div className="flex flex-col">
          <Link href={`/asset/licenses/${license.id}`} className="font-bold text-foreground hover:text-primary transition-colors">
            {license.name}
          </Link>
          <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-tight">#{license.id.substring(0,8)}</span>
        </div>
      );
      case 'product': return <span className="text-sm font-medium text-muted-foreground">{license.product}</span>;
      case 'checked_out_to': {
        if (assignments.length === 0) return <span className="text-muted-foreground text-[10px] italic opacity-50">Available</span>;
        return (
          <div className="flex flex-wrap gap-1 max-w-[180px]">
            {assignments.slice(0, 3).map(a => (
              <div key={a.id} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-bold text-primary border border-primary/5">
                {a.employee_name ? <User className="h-2.5 w-2.5" /> : <Monitor className="h-2.5 w-2.5" />}
                <span className="truncate">{a.employee_name || a.asset_id?.substring(0, 6)}</span>
              </div>
            ))}
            {assignments.length > 3 && <span className="text-[9px] font-bold text-muted-foreground px-1">+{assignments.length - 3} more</span>}
          </div>
        );
      }
      case 'seats': return (
        <div className="min-w-[140px] space-y-1.5">
          <div className="flex justify-between items-end">
            <span className={cn("text-[10px] font-bold tracking-wider", available > 0 ? "text-success" : "text-destructive")}>
              {available} Available
            </span>
            <span className="text-[9px] text-muted-foreground font-medium">{license.total_seats} Total Seats</span>
          </div>
          <Progress value={(available / license.total_seats) * 100} className="h-1 bg-muted rounded-full" />
        </div>
      );
      case 'checkout_in': return (
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => openAssignDialog(license)} 
            disabled={available <= 0} 
            className="h-8 px-3 rounded-full border-green-200 bg-green-50/50 text-green-600 hover:bg-green-100 hover:text-green-700 font-bold text-[10px] transition-all active:scale-95"
          >
            Check out
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => openAssignDialog(license)} 
            disabled={assigned <= 0} 
            className="h-8 px-3 rounded-full border-blue-200 bg-blue-50/50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 font-bold text-[10px] transition-all active:scale-95"
          >
            Check in
          </Button>
        </div>
      );
      case 'expiration_date': {
        const expDate = license.expiration_date ? new Date(license.expiration_date) : null;
        const expired = expDate ? isPast(expDate) : false;
        const soon = expDate ? isBefore(expDate, addDays(new Date(), 30)) : false;
        
        if (!expDate) return <span className="text-muted-foreground/40 text-[10px] uppercase font-bold tracking-widest">N/A</span>;
        
        return (
          <div className={cn(
            "inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold",
            expired ? "bg-destructive/10 text-destructive" : soon ? "bg-amber-100 text-amber-700" : "bg-muted/50 text-muted-foreground"
          )}>
            <CalendarIcon className="h-3 w-3" />
            {format(expDate, 'MMM d, yyyy')}
          </div>
        );
      }
      case 'manufacturer': return <span className="text-xs font-semibold text-muted-foreground">{license.manufacturer || 'Unknown'}</span>;
      case 'purchase_cost': return (
        <div className="flex flex-col">
          <span className="font-mono text-xs font-bold text-foreground">
            {license.purchase_cost ? `$${license.purchase_cost.toLocaleString()}` : '-'}
          </span>
          <span className="text-[9px] text-muted-foreground uppercase">{license.purchase_currency || 'USD'}</span>
        </div>
      );
      case 'auto_renewal': return (
        <Badge className={cn(
          "text-[9px] uppercase font-bold tracking-wider rounded-md",
          license.auto_renewal_enabled ? "bg-primary/10 text-primary hover:bg-primary/20" : "bg-muted text-muted-foreground/50"
        )}>
          {license.auto_renewal_enabled ? 'Auto' : 'Manual'}
        </Badge>
      );
      default: return null;
    }
  };

  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

  if (loading || !session) return <AppLayout session={session}><LicensesSkeleton /></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-serif font-bold text-slate-900 flex items-center gap-3">
              <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <Ticket className="h-6 w-6 text-primary" />
              </div>
              License Management
            </h1>
            <p className="text-slate-500 text-sm pl-1">Organize and monitor your software entitlements and usage.</p>
          </div>
          <div className="flex items-center gap-2 w-full lg:w-auto">
            <Button onClick={() => setCreateDialogOpen(true)} className="flex-1 lg:flex-none shadow-sm rounded-xl h-11 px-6">
              <PlusCircle className="mr-2 h-4 w-4" />Register License
            </Button>
            <Button variant="outline" className="bg-white lg:flex-none shadow-sm rounded-xl h-11 px-4">
              <Download className="mr-2 h-4 w-4" />Export
            </Button>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="size-12 bg-primary/5 rounded-2xl flex items-center justify-center transition-colors group-hover:bg-primary/10">
                <Ticket className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Total Licenses</p>
                <h3 className="text-2xl font-bold">{totalAssetsCount}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="size-12 bg-success/5 rounded-2xl flex items-center justify-center transition-colors group-hover:bg-success/10">
                <Users className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Active Assignments</p>
                <h3 className="text-2xl font-bold">{assignedSeatsTotal} <span className="text-sm font-normal opacity-50">/ {totalSeatsCount}</span></h3>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="p-6 flex items-center gap-4">
              <div className={cn(
                "size-12 rounded-2xl flex items-center justify-center transition-colors",
                alertCount > 0 ? "bg-destructive/5 group-hover:bg-destructive/10" : "bg-muted/50"
              )}>
                <ShieldAlert className={cn("h-6 w-6", alertCount > 0 ? "text-destructive" : "text-muted-foreground/30")} />
              </div>
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Expiring Soon</p>
                <h3 className={cn("text-2xl font-bold", alertCount > 0 && "text-destructive")}>{alertCount}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Action & Filter Bar */}
        <div className="flex flex-col md:flex-row items-center gap-4">
            <div className="relative flex-1 w-full">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                <Input 
                  placeholder="Search name, product, or manufacturer..." 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20" 
                />
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="h-12 px-4 rounded-2xl bg-white border-none shadow-sm">
                    <Columns className="mr-2 h-4 w-4 opacity-60" />
                    Columns
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="h-96 w-56 p-2 rounded-2xl shadow-xl">
                  <ScrollArea className="h-full">
                    <div className="px-2 py-1.5 text-xs font-bold text-muted-foreground uppercase tracking-widest">Toggle Columns</div>
                    {columns.map(col => (
                      <DropdownMenuCheckboxItem 
                        key={col.id} 
                        checked={col.visible} 
                        onCheckedChange={(v) => setColumns(prev => prev.map(c => c.id === col.id ? { ...c, visible: v } : c))} 
                        onSelect={(e) => e.preventDefault()}
                        className="rounded-lg"
                      >
                        {col.label}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </ScrollArea>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" className="h-12 w-12 p-0 rounded-2xl bg-white border-none shadow-sm">
                <Filter className="h-4 w-4 opacity-60" />
              </Button>
            </div>
        </div>

        {/* Main Table Card */}
        <Card className="rounded-[2rem] border-none shadow-sm bg-white/80 backdrop-blur-xl overflow-hidden">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-b border-slate-100">
                  <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                    {visibleColumns.map((column) => (
                      <SortableHeader key={column.id} id={column.id} label={column.label} onSort={handleSort} sortable={column.sortable} />
                    ))}
                  </SortableContext>
                  <TableHead className="text-right pr-8 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedLicenses.length > 0 ? (
                  paginatedLicenses.map((license) => (
                    <TableRow key={license.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0">
                      {visibleColumns.map(column => (
                        <TableCell key={column.id} className="py-4 h-20">
                          {renderCellContent(license, column.id)}
                        </TableCell>
                      ))}
                      <TableCell className="text-right pr-8 py-4">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(license)} className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-sm"><Edit className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(license)} className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/5"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={visibleColumns.length + 1} className="h-64 text-center text-muted-foreground italic">No software licenses match your search.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </DndContext>
        </Card>

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground bg-white/40 p-6 rounded-[2rem] border border-white/60 shadow-sm">
          <div className="flex items-center gap-6">
            <span className="font-medium">Total: {filteredAndSortedLicenses.length} Licenses</span>
            <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-widest opacity-60">Rows:</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-20 h-9 bg-white border-none shadow-sm rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl"><SelectItem value="10">10</SelectItem><SelectItem value="20">20</SelectItem><SelectItem value="50">50</SelectItem><SelectItem value="100">100</SelectItem></SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-9 px-4 rounded-xl bg-white border-none shadow-sm">Previous</Button>
            <div className="h-9 px-4 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs">{page} / {totalPages || 1}</div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-9 px-4 rounded-xl bg-white border-none shadow-sm">Next</Button>
          </div>
        </div>
      </div>
      
      {/* Dialogs */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2rem] border-none shadow-2xl">
          <DialogHeader><DialogTitle className="text-2xl font-serif font-bold">Register License</DialogTitle></DialogHeader>
          <LicenseForm license={null} onFormSubmitted={handleActionComplete} />
        </DialogContent>
      </Dialog>
      
      {selectedLicense && (
        <>
          <Dialog open={isAssignDialogOpen} onOpenChange={setAssignDialogOpen}>
            <DialogContent className="max-w-3xl rounded-[2rem] border-none shadow-2xl">
              <DialogHeader>
                <DialogTitle className="text-2xl font-serif font-bold">Manage Seats: {selectedLicense.name}</DialogTitle>
                <DialogDescription className="font-medium text-primary bg-primary/5 px-3 py-1 rounded-full w-fit">
                  {selectedLicense.total_seats - (selectedLicense.assignments?.length || 0)} seats remaining.
                </DialogDescription>
              </DialogHeader>
              <AssignLicenseDialog license={selectedLicense} onAssignmentChanged={handleActionComplete} />
            </DialogContent>
          </Dialog>

          <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2rem] border-none shadow-2xl">
              <DialogHeader><DialogTitle className="text-2xl font-serif font-bold">Edit License Entry</DialogTitle></DialogHeader>
              <LicenseForm license={selectedLicense} onFormSubmitted={handleActionComplete} />
            </DialogContent>
          </Dialog>

          <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
              <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-8">
                  <AlertDialogHeader>
                  <AlertDialogTitle className="text-xl font-bold">Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription className="text-base">
                    This will permanently delete the license <strong>"{selectedLicense.name}"</strong> and all its associated seat records. This action cannot be reversed.
                  </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="mt-6 gap-3">
                  <AlertDialogCancel className="rounded-xl h-11 px-6 border-none bg-slate-100">Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-xl h-11 px-6 bg-destructive text-white hover:bg-destructive/90">Delete Permanently</AlertDialogAction>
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
