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
  Filter, 
  ArrowUpDown, 
  GripVertical, 
  Ticket,
  Check,
  Package,
  Layers,
  Building,
  MapPin,
  Briefcase,
  Calendar as CalendarIcon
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
import { Checkbox } from '@/components/ui/checkbox';
import { format } from 'date-fns';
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
  { id: 'seats', label: 'Availability', visible: true, sortable: true },
  { id: 'checkout_in', label: 'Checkout/In', visible: true, sortable: false },
  { id: 'product', label: 'Product', visible: true, sortable: true },
  { id: 'expiration_date', label: 'Expiration', visible: true, sortable: true },
  { id: 'category_name', label: 'Category', visible: true, sortable: true },
  { id: 'manufacturer', label: 'Manufacturer', visible: true, sortable: true },
  { id: 'supplier', label: 'Supplier', visible: false, sortable: true },
  { id: 'location_name', label: 'Location', visible: false, sortable: true },
  { id: 'department_name', label: 'Department', visible: false, sortable: true },
  { id: 'purchase_cost', label: 'Purchase Cost', visible: true, sortable: true },
  { id: 'order_number', label: 'Order #', visible: false, sortable: true },
  { id: 'serial_number', label: 'Serial #', visible: false, sortable: true },
  { id: 'license_key', label: 'License Key', visible: false, sortable: true },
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
                <GripVertical className="h-4 w-4 text-muted-foreground" />
            </span>
            {sortable ? (
                <Button variant="ghost" onClick={() => onSort(id)} className="px-2 py-1 -ml-1 text-xs uppercase font-bold tracking-wider">
                {label}
                <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
            ) : (
                <span className="font-bold text-xs uppercase tracking-wider px-2">{label}</span>
            )}
        </div>
    </TableHead>
  );
};

function LicensesSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(8)].map((_, i) => (
                <TableHead key={i}><Skeleton className="h-5 w-24" /></TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(8)].map((_, j) => (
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
  const [categories, setCategories] = useState<Category[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isAssignDialogOpen, setAssignDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedLicense, setSelectedLicense] = useState<LicenseWithRelations | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const router = useRouter();
  const { toast } = useToast();

  const COLUMN_STORAGE_KEY = 'licenseColumnsOrder_v1';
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
      const [licRes, catRes] = await Promise.all([
        supabase
          .from('licenses')
          .select('*, categories(*), locations(*), departments(*), assignments:license_assignments(id, employee_name, asset_id)')
          .order('created_at', { ascending: false }),
        supabase.from('categories').select('*').order('name', { ascending: true })
      ]);

      if (licRes.error) throw licRes.error;
      if (catRes.error) throw catRes.error;

      setLicenses(licRes.data as any[] || []);
      setCategories(catRes.data || []);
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
      const searchMatch = (
        license.name?.toLowerCase().includes(query) ||
        license.product?.toLowerCase().includes(query) ||
        license.manufacturer?.toLowerCase().includes(query)
      );
      const catMatch = categoryFilter === 'all' || license.category_id === categoryFilter;
      return searchMatch && catMatch;
    });

    if (sortColumn) {
      filtered.sort((a, b) => {
        let aValue: any;
        let bValue: any;

        switch(sortColumn) {
          case 'category_name': aValue = a.categories?.name; bValue = b.categories?.name; break;
          case 'location_name': aValue = a.locations?.name; bValue = b.locations?.name; break;
          case 'department_name': aValue = a.departments?.name; bValue = b.departments?.name; break;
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
  }, [licenses, searchQuery, categoryFilter, sortColumn, sortDirection]);

  const paginatedLicenses = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAndSortedLicenses.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAndSortedLicenses, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedLicenses.length / rowsPerPage);
  const availableSeatsTotal = useMemo(() => licenses.reduce((acc, lic) => acc + (lic.total_seats - (lic.assignments?.length || 0)), 0), [licenses]);
  const assignedSeatsTotal = useMemo(() => licenses.reduce((acc, lic) => acc + (lic.assignments?.length || 0), 0), [licenses]);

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
    const assigned = license.assignments?.length || 0;
    const available = license.total_seats - assigned;

    switch (columnId) {
      case 'image_url': return <Link href={`/asset/licenses/${license.id}`}><img src={license.image_url || 'https://placehold.co/60'} alt={license.name} className="w-10 h-10 object-cover rounded-md hover:opacity-80 transition-opacity" /></Link>;
      case 'name': return <Link href={`/asset/licenses/${license.id}`} className="font-bold text-primary hover:underline">{license.name}</Link>;
      case 'product': return <span className="font-medium">{license.product}</span>;
      case 'seats': return (
        <div className="min-w-[120px] space-y-1.5">
          <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>{available} Available</span>
            <span>{license.total_seats} Total</span>
          </div>
          <Progress value={(available / license.total_seats) * 100} className="h-1.5" />
        </div>
      );
      case 'checkout_in': return (
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => openAssignDialog(license)} disabled={available <= 0} className="h-8 px-2 border-green-200 bg-green-50 text-green-700 hover:bg-green-100">&gt;</Button>
          <Button variant="outline" size="sm" onClick={() => openAssignDialog(license)} disabled={assigned <= 0} className="h-8 px-2 border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100">&lt;</Button>
        </div>
      );
      case 'expiration_date': return license.expiration_date ? <div className="flex items-center gap-2 text-xs"><CalendarIcon className="h-3 w-3 opacity-50" />{format(new Date(license.expiration_date), 'PP')}</div> : <span className="text-muted-foreground">N/A</span>;
      case 'category_name': return license.categories?.name || 'N/A';
      case 'manufacturer': return license.manufacturer || 'N/A';
      case 'supplier': return license.supplier || 'N/A';
      case 'location_name': return license.locations?.name || 'N/A';
      case 'department_name': return license.departments?.name || 'N/A';
      case 'purchase_cost': return license.purchase_cost ? <span className="font-mono text-xs">${license.purchase_cost.toLocaleString()}</span> : 'N/A';
      case 'order_number': return <span className="font-mono text-xs">{license.order_number || 'N/A'}</span>;
      case 'serial_number': return <span className="font-mono text-xs">{license.serial_number || 'N/A'}</span>;
      case 'license_key': return <span className="font-mono text-[10px] opacity-50">{license.license_key ? `${license.license_key.substring(0,8)}...` : 'N/A'}</span>;
      case 'auto_renewal': return license.auto_renewal_enabled ? <Badge variant="success" className="text-[10px] uppercase font-bold">Auto</Badge> : <Badge variant="outline" className="text-[10px] opacity-50">Manual</Badge>;
      default: return null;
    }
  };

  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

  if (loading || !session) return <AppLayout session={session}><LicensesSkeleton /></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Ticket className="h-6 w-6 text-primary" />
              Licenses ({filteredAndSortedLicenses.length})
            </h1>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border-transparent bg-success/10 text-success hover:bg-success/20">Available Seats: {availableSeatsTotal}</Badge>
              <Badge variant="outline" className="border-transparent bg-primary/10 text-primary hover:bg-primary/20">Assigned Seats: {assignedSeatsTotal}</Badge>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button onClick={() => setCreateDialogOpen(true)}><PlusCircle className="mr-2" />Create License</Button>
            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4" />Export</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline"><Columns className="mr-2 h-4 w-4" />Columns</Button></DropdownMenuTrigger>
              <DropdownMenuContent className="h-96 w-56">
                <ScrollArea className="h-full">
                  {columns.map(col => (
                    <DropdownMenuCheckboxItem key={col.id} checked={col.visible} onCheckedChange={(v) => setColumns(prev => prev.map(c => c.id === col.id ? { ...c, visible: v } : c))} onSelect={(e) => e.preventDefault()}>{col.label}</DropdownMenuCheckboxItem>
                  ))}
                </ScrollArea>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 bg-muted/30 p-4 rounded-xl border border-dashed">
            <div className="relative flex-1 min-w-[240px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search name, product, manufacturer..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 bg-background" />
            </div>
            <div className="w-[200px]">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="bg-background"><SelectValue placeholder="All Categories" /></SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
              </Select>
            </div>
        </div>

        <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="hover:bg-transparent border-b">
                  <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                    {visibleColumns.map((column) => (
                      <SortableHeader key={column.id} id={column.id} label={column.label} onSort={handleSort} sortable={column.sortable} />
                    ))}
                  </SortableContext>
                  <TableHead className="text-right pr-6 uppercase text-[10px] font-bold tracking-widest text-muted-foreground">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedLicenses.length > 0 ? (
                  paginatedLicenses.map((license) => (
                    <TableRow key={license.id} className="group transition-colors hover:bg-muted/20">
                      {visibleColumns.map(column => (
                        <TableCell key={column.id} className="py-3">
                          {renderCellContent(license, column.id)}
                        </TableCell>
                      ))}
                      <TableCell className="text-right pr-6 py-3">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(license)} className="h-8 w-8"><Edit className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(license)} className="h-8 w-8 text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={visibleColumns.length + 1} className="h-32 text-center text-muted-foreground">No licenses match your criteria.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </DndContext>
        </div>

        <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground bg-muted/20 p-4 rounded-xl border">
          <div className="flex items-center gap-4">
            <span>Page {page} of {totalPages || 1}</span>
            <div className="flex items-center gap-2">
                <span>Rows:</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-20 h-8"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="10">10</SelectItem><SelectItem value="20">20</SelectItem><SelectItem value="50">50</SelectItem><SelectItem value="100">100</SelectItem></SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Next</Button>
          </div>
        </div>
      </div>
      
      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Register New License</DialogTitle></DialogHeader>
          <LicenseForm license={null} onFormSubmitted={handleActionComplete} />
        </DialogContent>
      </Dialog>
      
      {selectedLicense && (
        <>
          <Dialog open={isAssignDialogOpen} onOpenChange={setAssignDialogOpen}>
            <DialogContent className="max-w-3xl">
              <DialogHeader>
                <DialogTitle>Manage Seats: {selectedLicense.name}</DialogTitle>
                <DialogDescription>{selectedLicense.total_seats - (selectedLicense.assignments?.length || 0)} seats remaining.</DialogDescription>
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
                  <AlertDialogDescription>This will permanently delete the license and all its seat records. This action cannot be undone.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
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
