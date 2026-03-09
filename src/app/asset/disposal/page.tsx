'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, Project, Category } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Edit, 
  Trash2, 
  Download, 
  Search, 
  Columns, 
  ArrowUpDown, 
  GripVertical, 
  User, 
  MapPin, 
  Save, 
  List,
  X,
  ChevronDown,
  Loader2,
  History,
  Archive,
  Recycle,
  Banknote,
  Calendar as CalendarIcon,
  Filter
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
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
import { EditPartForm } from '@/components/EditPartForm';
import Papa from 'papaparse';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import Link from 'next/link';
import { format, isPast, isAfter, subDays } from 'date-fns';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

function AssetSkeleton() {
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
    <TableHead ref={setNodeRef} style={style} {...attributes} className="h-14 px-4 bg-slate-50/50">
        <div className="relative flex items-center justify-center h-full w-full group">
            <span {...listeners} className="absolute left-0 cursor-grab p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <GripVertical className="h-4 w-4 text-muted-foreground/40" />
            </span>
            {sortable ? (
                <button 
                  onClick={() => onSort(id)} 
                  className="flex items-center justify-center w-full h-full px-6 transition-colors focus:outline-none group/btn"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 group-hover/btn:text-slate-900 text-center line-clamp-1">{label}</span>
                  <ArrowUpDown className="absolute right-0 h-3 w-3 opacity-30 group-hover/btn:opacity-100 transition-opacity" />
                </button>
            ) : (
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 px-2 mx-auto text-center">{label}</span>
            )}
        </div>
    </TableHead>
  );
};

const formatCurrency = (amount: number | null | undefined, currency?: string | null) => {
    if (amount == null) amount = 0;
    if (currency === 'LAK') {
        return `${amount.toLocaleString('en-US')} ₭`;
    }
    if (currency === 'THB') {
        return `${amount.toLocaleString('en-US')} ฿`;
    }
    return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const initialColumns = [
    { id: 'image_url', label: 'Image', visible: true, sortable: false },
    { id: 'item_code', label: 'Item Code', visible: true, sortable: true },
    { id: 'item_name', label: 'Item Name', visible: true, sortable: true },
    { id: 'status', label: 'Status', visible: true, sortable: true },
    { id: 'dispose_date', label: 'Disposed Date', visible: true, sortable: true },
    { id: 'disposed_by', label: 'Disposed By', visible: true, sortable: true },
    { id: 'serial_number', label: 'Serial', visible: true, sortable: true },
    { id: 'purchase_date', label: 'Purchase Date', visible: true, sortable: true },
    { id: 'purchase_value', label: 'Purchase Cost', visible: true, sortable: true },
    { id: 'equivalent_in_usd', label: 'COST USD', visible: true, sortable: true },
    { id: 'type_name', label: 'Type', visible: true, sortable: true },
    { id: 'category_name', label: 'Category', visible: true, sortable: true },
    { id: 'group_name', label: 'Group', visible: true, sortable: true },
    { id: 'manufacturer', label: 'Manufacturer', visible: true, sortable: true },
    { id: 'location_name', label: 'Location', visible: true, sortable: true },
    { id: 'department_name', label: 'Department', visible: true, sortable: true },
    { id: 'notes', label: 'NOTES', visible: true, sortable: true },
  ];

const COLUMN_STORAGE_KEY = 'disposalColumnsOrder_v2';

export default function DisposalPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();
  const { toast } = useToast();

  const [columns, setColumns] = useState(initialColumns);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

  useEffect(() => {
    setIsInitialLoad(true);
    try {
      const savedCols = localStorage.getItem(COLUMN_STORAGE_KEY);
      if (savedCols) {
        const savedColumns = JSON.parse(savedCols);
        if (Array.isArray(savedColumns) && savedColumns.length > 0) {
            const defaultColumnMap = new Map(initialColumns.map(c => [c.id, c]));
            const newColumns = savedColumns.map((savedCol: any) => {
                const defaultCol = defaultColumnMap.get(savedCol.id);
                return defaultCol ? { ...defaultCol, visible: savedCol.visible } : null;
            }).filter(Boolean);
            setColumns(newColumns as typeof initialColumns);
        }
      }
    } catch (e) {
      console.error("Failed to load configs", e);
    }
    setIsInitialLoad(false);
  }, []);

  useEffect(() => {
    if (!isInitialLoad) {
      localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(columns.map(({ id, visible }) => ({ id, visible }))));
    }
  }, [columns, isInitialLoad]);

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

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [sortColumn, setSortColumn] = useState<string | null>('dispose_date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const fetchParts = async () => {
    try {
      const { data, error } = await supabase
        .from('asset_parts')
        .select(`
          *,
          image_url,
          groups (
            name,
            category_id,
            categories (
              id,
              name
            )
          ),
          locations (name),
          types (name),
          departments (name)
        `)
        .eq('status', 'Disposed')
        .order('dispose_date', { ascending: false });

      if (error) throw error;
      if (data) setParts(data);
    } catch (error) {
      toast({ title: 'Error fetching disposed assets', description: (error as Error).message, variant: 'destructive' });
    }
  };

  useEffect(() => {
    const getSessionAndData = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) { router.push('/login'); return; }
      await fetchParts();
      setLoading(false);
    };
    getSessionAndData();
  }, [router, toast]);

  const handlePartUpdated = () => { fetchParts(); setEditDialogOpen(false); setSelectedPart(null); }

  const handleExport = () => {
    const headers = visibleColumns.map(col => col.label);
    const csvData = filteredAndSortedParts.map(part => {
      const row: any = {};
      visibleColumns.forEach(col => {
        row[col.label] = (part as any)[col.id] || '';
      });
      return row;
    });
    const csv = Papa.unparse({ fields: headers, data: csvData });
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', 'disposed_assets.csv');
    link.click();
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    else { setSortColumn(column); setSortDirection('asc'); }
  };

  const filteredAndSortedParts = useMemo(() => {
    let filtered = parts.filter(part => {
      const query = searchQuery.toLowerCase();
      return (
        part.item_code?.toLowerCase().includes(query) ||
        part.item_name?.toLowerCase().includes(query) ||
        part.serial_number?.toLowerCase().includes(query)
      );
    });

    if (sortColumn) {
      filtered.sort((a, b) => {
        const aVal = (a as any)[sortColumn];
        const bVal = (b as any)[sortColumn];
        if (!aVal) return 1; if (!bVal) return -1;
        const order = sortDirection === 'asc' ? 1 : -1;
        return aVal < bVal ? -order : aVal > bVal ? order : 0;
      });
    }
    return filtered;
  }, [parts, searchQuery, sortColumn, sortDirection]);

  const paginatedParts = useMemo(() => filteredAndSortedParts.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filteredAndSortedParts, page, rowsPerPage]);
  const totalPages = Math.ceil(filteredAndSortedParts.length / rowsPerPage);

  // Stats calculation
  const totalRetired = parts.length;
  const totalValueRetired = parts.reduce((acc, p) => acc + (p.equivalent_in_usd || 0), 0);
  const recentRetired = parts.filter(p => p.dispose_date && isAfter(new Date(p.dispose_date), subDays(new Date(), 30))).length;

  const renderCellContent = (part: SparePart, columnId: string) => {
    switch (columnId) {
      case 'image_url': return <Link href={`/asset/${part.id}`} className="flex justify-center"><div className="size-12 rounded-xl border bg-muted/20 flex items-center justify-center overflow-hidden transition-all hover:scale-105 shadow-sm"><img src={part.image_url || 'https://placehold.co/100'} className="h-full w-full object-cover" /></div></Link>;
      case 'item_code': return <Link href={`/asset/${part.id}`} className="font-bold text-foreground hover:text-primary transition-colors font-mono text-xs block text-center">{part.item_code}</Link>;
      case 'status': return (
        <div className="flex justify-center">
          <Badge variant="outline" className="border-destructive/20 bg-destructive/5 text-destructive text-[10px] font-bold uppercase rounded-md py-0.5 w-fit">
            <Trash2 className="mr-1 h-2.5 w-2.5" />
            Disposed
          </Badge>
        </div>
      );
      case 'dispose_date': return <span className="text-xs text-muted-foreground block text-center">{part.dispose_date ? format(new Date(part.dispose_date), 'MMM d, yyyy') : 'N/A'}</span>;
      case 'disposed_by': return (
        <div className="flex items-center justify-center gap-2">
          <div className="size-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold">
            {part.disposed_by?.substring(0, 1).toUpperCase()}
          </div>
          <span className="text-xs font-medium">{part.disposed_by || 'System'}</span>
        </div>
      );
      case 'category_name': return <span className="text-xs font-medium text-muted-foreground block text-center">{part.groups?.categories?.name}</span>;
      case 'group_name': return <span className="text-xs font-medium text-muted-foreground block text-center">{part.groups?.name}</span>;
      case 'type_name': return <div className="flex justify-center"><Badge variant="outline" className="text-[10px] uppercase font-bold tracking-tight bg-muted/30"> {part.types?.name}</Badge></div>;
      case 'location_name': return <span className="text-xs font-medium flex items-center justify-center gap-1"><MapPin className="h-3 w-3 text-muted-foreground" /> {part.locations?.name}</span>;
      case 'department_name': return <span className="text-xs block text-center">{part.departments?.name}</span>;
      case 'purchase_value': return <span className="font-mono text-xs block text-center">{formatCurrency(part.purchase_value, part.original_currency)}</span>;
      case 'equivalent_in_usd': return <span className="font-mono text-xs font-bold text-foreground block text-center">{formatCurrency(part.equivalent_in_usd, 'USD')}</span>;
      case 'serial_number': return <span className="font-mono text-xs text-muted-foreground block text-center">{part.serial_number}</span>;
      case 'notes': return <span className="text-xs italic text-muted-foreground max-w-[150px] truncate block mx-auto text-center">{part.notes || '-'}</span>;
      default: return <span className="text-xs block text-center">{(part as any)[columnId] || 'N/A'}</span>;
    }
  };

  if (loading || !session) return <AppLayout session={session}><AssetSkeleton /></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-serif font-bold text-slate-900 flex items-center gap-3">
              <div className="size-10 bg-destructive/10 rounded-xl flex items-center justify-center">
                <Recycle className="h-6 w-6 text-destructive" />
              </div>
              Retired Inventory
            </h1>
            <p className="text-slate-500 text-sm pl-1">Comprehensive trail of assets that have been decommissioned or disposed.</p>
          </div>
          <div className="flex items-center gap-2 w-full lg:w-auto">
            <Button variant="outline" onClick={handleExport} className="bg-white lg:flex-none shadow-sm rounded-xl h-11 px-4 border-slate-200">
              <Download className="mr-2 h-4 w-4" />Export Archive
            </Button>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="py-2.5 px-4 flex items-center gap-3">
              <div className="size-9 bg-destructive/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-destructive/10 shadow-inner">
                <Trash2 className="h-4.5 w-4.5 text-destructive" />
              </div>
              <div className="space-y-0 flex-1 min-w-0">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">Retired Assets</p>
                <h3 className="text-lg font-bold text-slate-900 leading-tight">{totalRetired}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="py-2.5 px-4 flex items-center gap-3">
              <div className="size-9 bg-amber-500/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-amber-500/10 shadow-inner">
                <Banknote className="h-4.5 w-4.5 text-amber-600" />
              </div>
              <div className="space-y-0 flex-1 min-w-0">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">Total Value</p>
                <h3 className="text-lg font-bold text-slate-900 leading-tight">{formatCurrency(totalValueRetired, 'USD')}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="py-2.5 px-4 flex items-center gap-3">
              <div className="size-9 bg-primary/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-primary/10 shadow-inner">
                <CalendarIcon className="h-4.5 w-4.5 text-primary" />
              </div>
              <div className="space-y-0 flex-1 min-w-0">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">Last 30 Days</p>
                <h3 className="text-lg font-bold text-primary leading-tight">{recentRetired}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Action & Filter Bar */}
        <div className="flex flex-col md:flex-row items-center gap-4">
            <div className="relative flex-1 w-full">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                <input 
                  placeholder="Search by ID, name, or serial..." 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="w-full pl-11 pr-4 h-12 bg-white border-none shadow-sm rounded-2xl focus-ring-2 focus:ring-primary/20 outline-none text-sm" 
                />
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto px-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="h-12 px-4 rounded-2xl bg-white border-none shadow-sm text-xs font-semibold">
                    <Columns className="mr-2 h-4 w-4 opacity-60" />
                    Columns
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="h-96 w-56 p-2 rounded-2xl shadow-xl">
                  <ScrollArea className="h-full">
                    <div className="px-2 py-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Toggle View</div>
                    {columns.map(col => (
                      <DropdownMenuCheckboxItem 
                        key={col.id} 
                        checked={col.visible} 
                        onCheckedChange={(v) => setColumns(prev => prev.map(c => c.id === col.id ? { ...c, visible: v } : c))} 
                        onSelect={(e) => e.preventDefault()}
                        className="rounded-lg text-xs"
                      >
                        {col.label}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </ScrollArea>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
        </div>

        {/* Main Table Card */}
        <Card className="rounded-[2.5rem] border-none shadow-sm bg-white/80 backdrop-blur-xl overflow-hidden">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
            <div className="overflow-x-auto">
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
                  {paginatedParts.length > 0 ? (
                    paginatedParts.map((part) => (
                      <TableRow key={part.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                        {visibleColumns.map(column => (
                          <TableCell key={column.id} className="py-4 h-20 text-center">
                            {renderCellContent(part, column.id)}
                          </TableCell>
                        ))}
                        <TableCell className="text-right pr-8 py-4">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                            <Button variant="ghost" size="icon" onClick={() => openEditDialog(part)} className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-sm"><Edit className="h-4 w-4" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow><TableCell colSpan={visibleColumns.length + 1} className="h-64 text-center text-muted-foreground italic">No disposed assets found in the archive.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </DndContext>
        </Card>

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground bg-white/40 p-6 rounded-[2rem] border border-white/60 shadow-sm">
          <div className="flex items-center gap-6">
            <span className="font-medium text-slate-600">Total: {filteredAndSortedParts.length} Retired Assets</span>
            <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Rows:</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-20 h-9 bg-white border-none shadow-sm rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl"><SelectItem value="10">10</SelectItem><SelectItem value="25">25</SelectItem><SelectItem value="50">50</SelectItem><SelectItem value="100">100</SelectItem></SelectContent>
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

      {selectedPart && (
        <Dialog 
          open={isEditDialogOpen} 
          onOpenChange={(open) => {
            setEditDialogOpen(open);
            if (!open) setSelectedPart(null);
          }}
        >
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold">Review Retired Asset: {selectedPart.item_name}</DialogTitle>
              <DialogDescription>Update archival metadata or technical details for this retired record.</DialogDescription>
            </DialogHeader>
            <EditPartForm
              part={selectedPart}
              onPartUpdated={handlePartUpdated}
              tableName="asset_parts"
            />
          </DialogContent>
        </Dialog>
      )}
    </AppLayout>
  );
}
