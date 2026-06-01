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
  Archive,
  Recycle,
  Banknote,
  Calendar as CalendarIcon,
  Filter,
  ChevronRight,
  ExternalLink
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
import { useLanguage } from '@/contexts/LanguageContext';

function AssetSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-5 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-[1.25rem]" />)}
      </div>
      <Skeleton className="h-[500px] w-full rounded-[2.5rem]" />
    </div>
  );
}

const SortableHeader = ({ id, label, onSort, sortable }: { id: string, label: string, onSort: (id: string) => void, sortable: boolean }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const { t } = useLanguage();

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative',
    zIndex: isDragging ? 10 : 0,
  };

  return (
    <TableHead ref={setNodeRef} style={style} {...attributes} className="h-14 px-2 bg-slate-50/50">
        <div className="relative flex items-center justify-center h-full w-full group">
            <span {...listeners} className="absolute left-0 cursor-grab p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <GripVertical className="h-3.5 w-3.5 text-slate-400" />
            </span>
            {sortable ? (
                <button 
                  onClick={() => onSort(id)} 
                  className="flex items-center justify-center w-full h-full px-6 transition-colors focus:outline-none group/btn"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 group-hover/btn:text-slate-900 text-center line-clamp-1">{t(label)}</span>
                  <ArrowUpDown className="absolute right-0 h-3 w-3 opacity-30 group-hover/btn:opacity-100 transition-opacity" />
                </button>
            ) : (
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-center">{t(label)}</span>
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

const COLUMN_STORAGE_KEY = 'disposalColumnsOrder_v3';

export default function DisposalPage() {
  const { t } = useLanguage();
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

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [sortColumn, setSortColumn] = useState<string | null>('dispose_date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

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
  const totalRetired = useMemo(() => parts.length, [parts]);
  const totalValueRetired = useMemo(() => parts.reduce((acc, p) => acc + (p.equivalent_in_usd || 0), 0), [parts]);
  const recentRetired = useMemo(() => parts.filter(p => p.dispose_date && isAfter(new Date(p.dispose_date), subDays(new Date(), 30))).length, [parts]);

  useEffect(() => {
    setIsInitialLoad(true);
    try {
      const savedCols = localStorage.getItem(COLUMN_STORAGE_KEY);
      if (savedCols) {
        const savedColumns = JSON.parse(savedCols);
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
      console.error("Failed to load configs", e);
    }
    setIsInitialLoad(false);
  }, []);

  useEffect(() => {
    if (!isInitialLoad) {
      localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(columns.map(({ id, visible }) => ({ id, visible }))));
    }
  }, [columns, isInitialLoad]);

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
        let val = (part as any)[col.id] || '';
        if (col.id === 'dispose_date' || col.id === 'purchase_date') {
            val = val ? format(new Date(val), 'dd/MM/yyyy') : '';
        }
        row[col.label] = val;
      });
      return row;
    });
    const csv = Papa.unparse({ fields: headers, data: csvData });
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', 'disposed_assets.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    else { setSortColumn(column); setSortDirection('asc'); }
  };

  const renderCellContent = (part: SparePart, columnId: string) => {
    switch (columnId) {
      case 'image_url': return <Link href={`/asset/${part.id}`} className="flex justify-center"><div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden transition-all hover:scale-105 shadow-sm"><img src={part.image_url || 'https://placehold.co/100'} className="h-full w-full object-cover" /></div></Link>;
      case 'item_code': return <Link href={`/asset/${part.id}`} className="font-bold text-foreground hover:text-primary transition-colors font-mono text-xs block text-center">{part.item_code}</Link>;
      case 'item_name': return <span className="font-semibold text-sm block text-center">{part.item_name || 'N/A'}</span>;
      case 'status': return (
        <div className="flex justify-center">
          <Badge variant="outline" className="border-destructive/20 bg-destructive/5 text-destructive text-[10px] font-bold uppercase rounded-md py-0.5 w-fit">
            <Trash2 className="mr-1 h-2.5 w-2.5" />
            {t('Disposed')}
          </Badge>
        </div>
      );
      case 'dispose_date': return <span className="text-xs text-muted-foreground block text-center">{part.dispose_date ? format(new Date(part.dispose_date), 'dd/MM/yyyy') : 'N/A'}</span>;
      case 'disposed_by': return (
        <div className="flex items-center justify-center gap-2">
          <div className="size-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 border border-slate-200">
            {part.disposed_by?.substring(0, 1).toUpperCase()}
          </div>
          <span className="text-xs font-medium text-slate-600">{part.disposed_by || 'System'}</span>
        </div>
      );
      case 'category_name': return <span className="text-xs font-medium text-muted-foreground block text-center">{part.groups?.categories?.name}</span>;
      case 'group_name': return <span className="text-xs font-medium text-muted-foreground block text-center">{part.groups?.name}</span>;
      case 'type_name': return <div className="flex justify-center"><Badge variant="outline" className="text-[10px] uppercase font-bold tracking-tight bg-muted/30"> {part.types?.name}</Badge></div>;
      case 'location_name': return <span className="text-xs font-medium flex items-center justify-center gap-1"><MapPin className="h-3 w-3 text-primary/40" /> {part.locations?.name}</span>;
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
      <div className="p-4 sm:p-8 space-y-1.5 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <span>{t('Assets')}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Disposal')}</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-4">
                {t('Asset Disposal')}
              </h1>
            </div>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-destructive/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-destructive/10 shadow-inner">
                <Trash2 className="h-4 w-4 text-destructive" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{t('Retired Assets')}</p>
                <h3 className="text-base font-bold text-slate-900">{totalRetired}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-amber-500/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-amber-500/10 shadow-inner">
                <Banknote className="h-4 w-4 text-amber-600" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{t('Total Value')}</p>
                <h3 className="text-base font-bold text-slate-900">{formatCurrency(totalValueRetired, 'USD')}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-primary/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-primary/10 shadow-inner">
                <CalendarIcon className="h-4 w-4 text-primary" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{t('Last 30 Days')}</p>
                <h3 className="text-base font-bold text-primary">{recentRetired}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Unified Search & Utility Bar */}
        <div className="flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
            <div className="relative flex-1 w-full lg:w-auto px-1 flex items-center">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input 
                  placeholder={t('Search by tag ID, name, or serial...')} 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-10 pr-48 h-8 bg-white border-none shadow-sm rounded-xl focus-visible:ring-primary/20 text-[10px] w-full placeholder:text-[10px]" 
                />
                <div className="absolute right-2 flex items-center gap-1">
                  <Button 
                    variant="outline" 
                    onClick={handleExport} 
                    className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600"
                  >
                    <Download className="mr-1.5 h-3 w-3 text-primary" />
                    {t('Export')}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 flex-1 lg:flex-none">
                        <Columns className="mr-1 h-3 w-3 text-primary" />
                        {t('Layout')}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="h-96 w-64 p-2 rounded-2xl shadow-xl border-none">
                      <ScrollArea className="h-full">
                        <div className="px-3 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 mb-2">{t('Visible Columns')}</div>
                        {columns.map(col => (
                          <DropdownMenuCheckboxItem 
                            key={col.id} 
                            checked={col.visible} 
                            onCheckedChange={(v) => setColumns(prev => prev.map(c => c.id === col.id ? { ...c, visible: v } : c))} 
                            onSelect={(e) => e.preventDefault()}
                            className="rounded-xl text-xs font-medium py-2.5"
                          >
                            {t(col.label)}
                          </DropdownMenuCheckboxItem>
                        ))}
                      </ScrollArea>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
            </div>
        </div>

        {/* Main Table Card */}
        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50 h-12">
                  <TableRow className="hover:bg-transparent border-b border-slate-100">
                    <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                      {visibleColumns.map((column) => (
                        <SortableHeader key={column.id} id={column.id} label={column.label} onSort={handleSort} sortable={column.sortable} />
                      ))}
                    </SortableContext>
                    <TableHead className="text-right pr-10 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50">{t('Actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedParts.length > 0 ? (
                    paginatedParts.map((part) => (
                      <TableRow key={part.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-24">
                        {visibleColumns.map(column => (
                          <TableCell key={column.id} className="py-5 h-24 px-4 text-center">
                            {renderCellContent(part, column.id)}
                          </TableCell>
                        ))}
                        <TableCell className="text-right pr-10 py-5">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                            <Button asChild variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Link href={`/asset/hardware/${part.id}/edit`}><Edit className="h-4 w-4 text-slate-600" /></Link></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow><TableCell colSpan={visibleColumns.length + 1} className="h-64 text-center text-muted-foreground italic">{t('No disposed assets found in the archive.')}</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </DndContext>
        </Card>

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2 px-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Archive Scope')}</span>
              <span className="font-bold text-slate-900 text-center">{filteredAndSortedParts.length} {t('Records')}</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Rows:')}</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[70px] h-8 bg-white border-none shadow-sm rounded-xl font-bold text-[10px]"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 25, 50, 100].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest">{t('Previous')}</Button>
            <div className="h-8 px-4 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-[10px] tracking-tighter shadow-inner">
              {t('Page')} {page} {t('of')} {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest">{t('Next')}</Button>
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
          <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
            <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
              <DialogHeader>
                <DialogTitle className="text-3xl font-serif font-bold text-slate-900">{t('Review Retired Asset')}</DialogTitle>
                <DialogDescription className="text-slate-500 font-medium pl-1">{t('Reviewing meta-data for:')} <span className="text-primary font-bold">{selectedPart.item_name}</span></DialogDescription>
              </DialogHeader>
            </div>
            <div className="p-8 overflow-y-auto flex-1">
              <EditPartForm
                part={selectedPart}
                onPartUpdated={handlePartUpdated}
                tableName="asset_parts"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </AppLayout>
  );
}
