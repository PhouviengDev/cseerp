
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
  History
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
import { format } from 'date-fns';


function AssetSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(15)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(15)].map((_, j) => (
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
    { id: 'notes', label: 'Notes', visible: true, sortable: true },
  ];

const COLUMN_STORAGE_KEY = 'disposalColumnsOrder_v1';

export default function DisposalPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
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

  const handleColumnVisibilityChange = (columnId: string, checked: boolean) => {
    setColumns(prev => prev.map(col => col.id === columnId ? { ...col, visible: checked } : col));
  };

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
          groups (name, category_id, categories (id, name)),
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

  const renderCellContent = (part: SparePart, columnId: string) => {
    switch (columnId) {
      case 'image_url': return <Link href={`/asset/${part.id}`}><img src={part.image_url || 'https://placehold.co/60'} className="w-10 h-10 object-cover rounded-md" /></Link>;
      case 'item_code': return <Link href={`/asset/${part.id}`} className="text-primary hover:underline">{part.item_code}</Link>;
      case 'status': return <Badge variant="destructive">Disposed</Badge>;
      case 'dispose_date': return part.dispose_date ? format(new Date(part.dispose_date), 'PPP') : 'N/A';
      case 'category_name': return part.groups?.categories?.name;
      case 'group_name': return part.groups?.name;
      case 'type_name': return part.types?.name;
      case 'location_name': return part.locations?.name;
      case 'department_name': return part.departments?.name;
      case 'purchase_value': return formatCurrency(part.purchase_value, part.original_currency);
      default: return (part as any)[columnId];
    }
  };

  if (loading || !session) return <AppLayout session={session}><AssetSkeleton /></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold flex items-center gap-2"><Trash2 className="h-6 w-6 text-destructive" /> Disposed Assets ({filteredAndSortedParts.length})</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleExport}><Download className="mr-2 h-4 w-4" /> Export</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline"><Columns className="mr-2 h-4 w-4" /> Columns</Button></DropdownMenuTrigger>
              <DropdownMenuContent className="h-96"><ScrollArea className="h-full">{columns.map(col => (<DropdownMenuCheckboxItem key={col.id} checked={col.visible} onCheckedChange={(v) => handleColumnVisibilityChange(col.id, v)} onSelect={e => e.preventDefault()}>{col.label}</DropdownMenuCheckboxItem>))}</ScrollArea></DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="mb-4 relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search disposed assets..." className="pl-10 max-w-md" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} /></div>
        <div className="rounded-md border bg-card">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>{visibleColumns.map(col => (<SortableHeader key={col.id} id={col.id} label={col.label} onSort={handleSort} sortable={col.sortable} />))}</SortableContext>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>{paginatedParts.map(part => (<TableRow key={part.id}>{visibleColumns.map(col => (<TableCell key={col.id}>{renderCellContent(part, col.id)}</TableCell>))}<TableCell className="text-right"><Button variant="ghost" size="icon" onClick={() => { setSelectedPart(part); setEditDialogOpen(true); }}><Edit className="h-4 w-4" /></Button></TableCell></TableRow>))}</TableBody>
            </Table>
          </DndContext>
        </div>
        <div className="flex justify-between items-center mt-4">
          <div className="text-sm text-muted-foreground">Page {page} of {totalPages}</div>
          <div className="flex gap-2"><Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Prev</Button><Button variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Next</Button></div>
        </div>
      </div>
      {selectedPart && <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}><DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Edit Disposed Asset</DialogTitle></DialogHeader><EditPartForm part={selectedPart} onPartUpdated={handlePartUpdated} tableName="asset_parts" /></DialogContent></Dialog>}
    </AppLayout>
  );
}
