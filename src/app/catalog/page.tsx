'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, PartType } from '@/types';
import { TransactionType } from '@/types';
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
  PlusCircle, 
  Upload, 
  Download, 
  Search, 
  Columns, 
  ArrowUpDown, 
  GripVertical, 
  Edit, 
  Trash2, 
  Boxes,
  Loader2,
  ChevronRight,
  Save,
  ArrowUpRight,
  ArrowDownLeft
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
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
import { Card, CardContent } from '@/components/ui/card';
import { CreatePartForm } from '@/components/CreatePartForm';
import { EditPartForm } from '@/components/EditPartForm';
import { ImportDialog } from '@/components/ImportDialog';
import { CreateTransactionForm } from '@/components/CreateTransactionForm';
import Papa from 'papaparse';
import { Input } from '@/components/ui/input';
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

function CatalogSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="flex justify-between items-center">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
      <Skeleton className="h-[500px] w-full rounded-[2.5rem]" />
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
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 group-hover/btn:text-slate-900 text-center line-clamp-1">{label}</span>
                  <ArrowUpDown className="absolute right-0 h-3 w-3 opacity-30 group-hover/btn:opacity-100 transition-opacity" />
                </button>
            ) : (
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-center px-4">{label}</span>
            )}
        </div>
    </TableHead>
  );
};

export default function CatalogPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isImportDialogOpen, setImportDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isCheckoutDialogOpen, setCheckoutDialogOpen] = useState(false);
  const [isCheckinDialogOpen, setCheckinDialogOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const router = useRouter();
  const { toast } = useToast();
  
  const [columns, setColumns] = useState([
    { id: 'image', label: 'Image', visible: true, sortable: false },
    { id: 'category_name', label: 'Category Name', visible: true, sortable: true },
    { id: 'group_name', label: 'Group Name', visible: true, sortable: true },
    { id: 'item_code', label: 'Item Code', visible: true, sortable: true },
    { id: 'item_name', label: 'Item Name', visible: true, sortable: true },
    { id: 'location_name', label: 'Location Name', visible: true, sortable: true },
    { id: 'stock_name', label: 'Stock', visible: true, sortable: true },
    { id: 'received_quantity', label: 'Received', visible: true, sortable: true },
    { id: 'issued_quantity', label: 'Issued', visible: true, sortable: true },
    { id: 'remaining_quantity', label: 'Remaining', visible: true, sortable: true },
    { id: 'status', label: 'Status', visible: true, sortable: true },
    { id: 'stock_in_out', label: 'Stock In/Out', visible: true, sortable: false },
    { id: 'opening_balance_quantity', label: 'Opening Balance', visible: false, sortable: true },
    { id: 'opening_balance_value', label: 'Opening Balance Value', visible: false, sortable: true },
    { id: 'total_quantity', label: 'Total', visible: false, sortable: true },
    { id: 'unit_of_measure', label: 'UoM', visible: false, sortable: true },
    { id: 'original_currency', label: 'Currency', visible: false, sortable: true },
    { id: 'monthly_received_value', label: 'Monthly Received Value', visible: false, sortable: true },
    { id: 'cumulative_received_value', label: 'Cumulative Received Value', visible: false, sortable: true },
    { id: 'exchange_rate', label: 'Exchange Rate', visible: false, sortable: true },
    { id: 'equivalent_in_usd', label: 'Equivalent in USD', visible: false, sortable: true },
    { id: 'unit_price_usd', label: 'Unit Price (USD)', visible: false, sortable: true },
    { id: 'issued_value_usd', label: 'Issued Value (USD)', visible: false, sortable: true },
    { id: 'remaining_value_usd', label: 'Remaining Value (USD)', visible: false, sortable: true },
    { id: 'item_barcode', label: 'Barcode', visible: false, sortable: true },
    { id: 'recorded_by', label: 'Recorded By', visible: false, sortable: true },
    { id: 'record_date', label: 'Record Date', visible: false, sortable: true },
    { id: 'notes', label: 'Notes', visible: false, sortable: true },
  ]);

  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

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

  // Pagination state
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Sorting state
  const [sortColumn, setSortColumn] = useState<string | null>('created_at');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const getPartStatus = (remainingQuantity: number | null | undefined): string => {
    const qty = remainingQuantity || 0;
    if (qty < 1) {
      return 'Empty';
    }
    if (qty < 10) {
      return 'Need to refill';
    }
    return 'Available';
  };

  const fetchParts = async () => {
    try {
      setLoading(true);
      
      const [partsRes, transRes] = await Promise.all([
        supabase
          .from('spare_parts')
          .select(`
            *,
            image_url,
            groups (
              name,
              code,
              categories (
                name,
                code
              )
            ),
            locations (name),
            stocks (name, code),
            uom (name)
          `),
        supabase
          .from('transactions')
          .select('item_code, location_id, transaction_type, received_quantity, issued_quantity')
          .eq('part_type', 'spare_parts')
      ]);

      if (partsRes.error) throw partsRes.error;
      if (transRes.error) throw transRes.error;

      const transMap = new Map<string, { received: number, issued: number }>();
      (transRes.data || []).forEach(t => {
        if (!t.item_code) return;
        const normalizedCode = String(t.item_code).trim();
        const key = `${normalizedCode}_${t.location_id || ''}`;
        const current = transMap.get(key) || { received: 0, issued: 0 };
        if (t.transaction_type === 'Receive') {
          current.received += (t.received_quantity || 0);
        } else if (t.transaction_type === 'Issue') {
          current.issued += (t.issued_quantity || 0);
        }
        transMap.set(key, current);
      });

      const mergedParts = (partsRes.data || []).map(part => {
        const normalizedCode = String(part.item_code).trim();
        const key = `${normalizedCode}_${part.location_id || ''}`;
        const aggregates = transMap.get(key) || { received: 0, issued: 0 };
        const openingQty = part.opening_balance_quantity || 0;
        const received = aggregates.received;
        const issued = aggregates.issued;
        const remaining = openingQty + received - issued;
        
        return {
          ...part,
          received_quantity: received,
          issued_quantity: issued,
          remaining_quantity: remaining,
          total_quantity: openingQty + received
        };
      });

      setParts(mergedParts);
    } catch (error) {
      toast({
        title: 'Error fetching parts',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };
  
  const fetchLocations = async () => {
    try {
      const { data, error } = await supabase.from('locations').select('*').order('name', { ascending: true });
      if (error) throw error;
      setAllLocations(data || []);
    } catch (error) {
      toast({ title: 'Error fetching locations', description: (error as Error).message, variant: 'destructive' });
    }
  }


  useEffect(() => {
    const getSessionAndData = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      
      if (!session) {
        router.push('/login');
        return;
      }

      await Promise.all([
        fetchParts(),
        fetchLocations()
      ]);

      setLoading(false);
    };

    getSessionAndData();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        if (!session) {
          router.push('/login');
        }
      }
    );

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [router, toast]);
  
  const handlePartCreated = () => {
    fetchParts();
    setCreateDialogOpen(false);
  }

  const handlePartUpdated = () => {
    fetchParts();
    setEditDialogOpen(false);
    setSelectedPart(null);
  }
  
  const handlePartsImported = () => {
    fetchParts();
    setImportDialogOpen(false);
  };

  const handleActionComplete = () => {
    fetchParts();
    setCheckinDialogOpen(false);
    setCheckoutDialogOpen(false);
    setEditDialogOpen(false);
    setCreateDialogOpen(false);
    setSelectedPart(null);
  };
  
  const handleExport = () => {
    if (parts.length === 0) {
      toast({ title: 'No data to export', description: 'There are no parts in the catalog.' });
      return;
    }
    const orderedHeaders = [
      "category_code", "category_name", "group_code", "group_name", "item_code", "item_name",
      "image_url", "location_code", "location_name", "stock_name", "stock_code",
      "opening_balance_quantity", "opening_balance_value", "received_quantity", "total_quantity",
      "unit_of_measure", "original_currency", "monthly_received_value", "cumulative_received_value",
      "exchange_rate", "equivalent_in_usd", "unit_price_usd", "issued_quantity", "issued_value_usd",
      "remaining_quantity", "remaining_value_usd", "status", "item_barcode", "recorded_by", "record_date", "notes"
    ];
    const csvData = parts.map(part => {
        const row: any = {};
        orderedHeaders.forEach(header => {
            row[header] = (part as any)[header];
        });
        return row;
    });

    const csv = Papa.unparse(csvData, { columns: orderedHeaders });
    // Add BOM for UTF-8 compatibility with Excel
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', 'spare_parts_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful', description: 'Spare parts data has been exported.' });
  };

  const openEditDialog = (part: SparePart) => {
    setSelectedPart(part);
    setEditDialogOpen(true);
  };

  const openDeleteDialog = (part: SparePart) => {
    setSelectedPart(part);
    setDeleteDialogOpen(true);
  };

  const openCheckinDialog = (p: SparePart) => { setSelectedPart(p); setCheckinDialogOpen(true); };
  const openCheckoutDialog = (p: SparePart) => { setSelectedPart(p); setCheckoutDialogOpen(true); };

  const handleDeleteConfirm = async () => {
    if (!selectedPart) return;

    try {
      const { error } = await supabase
        .from('spare_parts')
        .delete()
        .eq('id', selectedPart.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Part "${selectedPart.item_name}" has been deleted.`,
      });
      fetchParts();
    } catch (error) {
      toast({
        title: 'Error deleting part',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedPart(null);
    }
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const filteredAndSortedParts = useMemo(() => {
    let filtered = parts.filter(part => {
      const query = searchQuery.toLowerCase();
      const searchMatch = (
        part.item_code?.toLowerCase().includes(query) ||
        part.item_name?.toLowerCase().includes(query)
      );

      const locationMatch = locationFilter === 'all' || part.location_id === locationFilter;
      
      const partStatus = getPartStatus(part.remaining_quantity);
      const statusMatch = statusFilter === 'all' || partStatus === statusFilter;

      return searchMatch && locationMatch && statusMatch;
    });

    if (sortColumn) {
      filtered.sort((a, b) => {
        let aValue: any;
        let bValue: any;

        const getNestedValue = (part: SparePart, column: string) => {
          switch(column) {
            case 'category_name': return part.groups?.categories?.name;
            case 'group_name': return part.groups?.name;
            case 'location_name': return part.locations?.name;
            case 'stock_name': return part.stock_name || (part.stocks ? `${part.stocks.name} (${part.stocks.code})` : 'N/A');
            case 'uom_name': return part.uom?.name;
            case 'status': return getPartStatus(part.remaining_quantity);
            default: return (part as any)[column];
          }
        }

        aValue = getNestedValue(a, sortColumn);
        bValue = getNestedValue(b, sortColumn);

        if (aValue === null || aValue === undefined) return sortDirection === 'asc' ? 1 : -1;
        if (bValue === null || bValue === undefined) return sortDirection === 'asc' ? -1 : 1;

        if (typeof aValue === 'number' && typeof bValue === 'number') {
          return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
        }

        if (typeof aValue === 'string' && typeof bValue === 'string') {
          return sortDirection === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
        }
        
        if (['record_date', 'created_at'].includes(sortColumn)) {
            const dateA = new Date(aValue).getTime();
            const dateB = new Date(bValue).getTime();
            return sortDirection === 'asc' ? dateA - dateB : dateB - dateA;
        }

        return 0;
      });
    }

    return filtered;
  }, [parts, searchQuery, locationFilter, statusFilter, sortColumn, sortDirection]);

  // Pagination logic
  const paginatedParts = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAndSortedParts.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAndSortedParts, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedParts.length / rowsPerPage);

  const getStatusVariant = (status?: string | null): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' => {
    switch (status) {
      case 'Available':
        return 'success';
      case 'Need to refill':
        return 'warning';
      case 'Empty':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  const renderCellContent = (part: SparePart, columnId: string) => {
    switch (columnId) {
      case 'image': return <img src={part.image_url || 'https://placehold.co/60'} alt={part.item_name || 'Part image'} className="w-10 h-10 object-cover rounded-md" />;
      case 'category_name': return part.groups?.categories?.name || 'N/A';
      case 'group_name': return part.groups?.name || 'N/A';
      case 'item_code': return part.item_code || 'N/A';
      case 'item_name': return <span className="font-medium">{part.item_name || 'N/A'}</span>;
      case 'location_name': return part.locations?.name || 'N/A';
      case 'stock_name': return part.stock_name || (part.stocks ? `${part.stocks.name} (${part.stocks.code})` : 'N/A');
      case 'opening_balance_quantity': return part.opening_balance_quantity || 0;
      case 'opening_balance_value': return part.opening_balance_value || 0;
      case 'received_quantity': return <span className="text-success font-bold">+{part.received_quantity || 0}</span>;
      case 'total_quantity': return part.total_quantity || 0;
      case 'unit_of_measure': return part.uom?.name || 'N/A';
      case 'original_currency': return part.original_currency || 'N/A';
      case 'monthly_received_value': return part.monthly_received_value || 0;
      case 'cumulative_received_value': return part.cumulative_received_value || 0;
      case 'exchange_rate': return part.exchange_rate || 0;
      case 'equivalent_in_usd': return part.equivalent_in_usd || 0;
      case 'unit_price_usd': return `$${(part.unit_price_usd || 0).toFixed(2)}`;
      case 'issued_quantity': return <span className="text-destructive font-bold">-{part.issued_quantity || 0}</span>;
      case 'remaining_quantity': return <span className="font-bold">{part.remaining_quantity || 0}</span>;
      case 'remaining_value_usd': return part.remaining_value_usd || 0;
      case 'item_barcode': return part.item_barcode || 'N/A';
      case 'recorded_by': return part.recorded_by || 'N/A';
      case 'record_date': return part.record_date ? new Date(part.record_date).toLocaleDateString() : 'N/A';
      case 'notes': return part.notes || '-';
      case 'status':
        const status = getPartStatus(part.remaining_quantity);
        const variant = getStatusVariant(status);
        return <Badge variant={variant}>{status}</Badge>;
      case 'stock_in_out':
        return (
          <div className="flex justify-center gap-1">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => openCheckoutDialog(part)} 
              disabled={(part.remaining_quantity || 0) <= 0}
              className="h-7 px-2 rounded-lg border-green-200 bg-green-50/50 text-green-600 font-bold text-[9px] uppercase tracking-tighter hover:bg-green-100"
            >
              Out
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => openCheckinDialog(part)} 
              className="h-7 px-2 rounded-lg border-blue-200 bg-blue-50/50 text-blue-600 font-bold text-[9px] uppercase tracking-tighter hover:bg-blue-100"
            >
              In
            </Button>
          </div>
        );
      default: return null;
    }
  };


  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <CatalogSkeleton />
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <span>Inventory</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Catalog</span>
          </div>
          <div className="flex flex-col lg:flex-row justify-between items-center mb-4 gap-4">
            <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">Spare Parts Catalog</h1>
            <div className="flex items-center gap-2">
              <Button onClick={() => setCreateDialogOpen(true)} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
                <PlusCircle className="mr-2 h-4 w-4" /> New Part
              </Button>
              <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
                  <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                    <DialogHeader>
                      <DialogTitle className="text-3xl font-serif font-bold text-slate-900">Add Spare Part</DialogTitle>
                      <DialogDescription className="text-slate-500 font-medium">Register a technical component into the primary catalog.</DialogDescription>
                    </DialogHeader>
                  </div>
                  <div className="p-8 overflow-y-auto flex-1">
                    <CreatePartForm onPartCreated={handlePartCreated} tableName="spare_parts" />
                  </div>
                </DialogContent>
              </Dialog>
              <Button variant="outline" onClick={() => setImportDialogOpen(true)} className="rounded-xl h-12 px-5 border-slate-200 bg-white hover:bg-slate-50 shadow-sm font-bold text-xs uppercase tracking-widest">
                <Upload className="mr-2 h-4 w-4" /> Import
              </Button>
              <ImportDialog 
                  isOpen={isImportDialogOpen} 
                  onOpenChange={setImportDialogOpen} 
                  onImported={handlePartsImported}
                  tableName="spare_parts"
                  templateFileName="spare_parts_template.csv"
                  columns={visibleColumns}
              />
              <Button variant="outline" onClick={handleExport} className="rounded-xl h-12 px-5 border-slate-200 bg-white hover:bg-slate-50 shadow-sm font-bold text-xs uppercase tracking-widest">
                <Download className="mr-2 h-4 w-4" /> Export
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="rounded-xl h-12 px-5 border-slate-200 bg-white hover:bg-slate-50 shadow-sm font-bold text-xs uppercase tracking-widest">
                    <Columns className="mr-2 h-4 w-4" /> Layout
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="h-96 w-56 rounded-xl shadow-xl border-none p-2">
                  <ScrollArea className="h-full">
                    <div className="px-3 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Active Columns</div>
                    {columns.map(col => (
                      <DropdownMenuCheckboxItem
                        key={col.id}
                        checked={col.visible}
                        onCheckedChange={(value) => handleColumnVisibilityChange(col.id, value)}
                        onSelect={(e) => e.preventDefault()}
                        className="rounded-lg text-xs font-medium py-2"
                      >
                        {col.label}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </ScrollArea>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 mb-4 bg-white/40 p-2 rounded-2xl border border-white/60 shadow-sm backdrop-blur-sm">
            <div className="relative flex-1 min-w-[240px]">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                    placeholder="Search by part name or item code..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-11 h-12 bg-white border-none shadow-sm rounded-xl focus-visible:ring-primary/20 text-sm font-medium"
                />
            </div>
            <div className="w-[200px]">
              <Select value={locationFilter} onValueChange={setLocationFilter}>
                  <SelectTrigger className="h-12 bg-white border-none shadow-sm rounded-xl font-bold text-[10px] uppercase tracking-widest text-slate-600">
                      <SelectValue placeholder="All Sites" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-2xl">
                      <SelectItem value="all">All Locations</SelectItem>
                      {allLocations.map(loc => (
                          <SelectItem key={loc.id} value={loc.id} className="text-xs">
                              {loc.name}
                          </SelectItem>
                      ))}
                  </SelectContent>
              </Select>
            </div>
             <div className="w-[180px]">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-12 bg-white border-none shadow-sm rounded-xl font-bold text-[10px] uppercase tracking-widest text-slate-600">
                      <SelectValue placeholder="Availability" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-2xl">
                      <SelectItem value="all" className="text-xs">All Statuses</SelectItem>
                      <SelectItem value="Available" className="text-xs">Available</SelectItem>
                      <SelectItem value="Need to refill" className="text-xs">Low Stock</SelectItem>
                      <SelectItem value="Empty" className="text-xs">Out of Stock</SelectItem>
                  </SelectContent>
              </Select>
            </div>
        </div>

        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
          <CardContent className="p-0">
            <DndContext id="spare-parts-dnd" sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="hover:bg-transparent border-b border-slate-100 h-14">
                    <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                      {visibleColumns.map((column) => (
                        <SortableHeader key={column.id} id={column.id} label={column.label} onSort={handleSort} sortable={column.sortable} />
                      ))}
                    </SortableContext>
                    <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Management</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={visibleColumns.length + 1} className="h-64 text-center">
                        <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/40" />
                      </TableCell>
                    </TableRow>
                  ) : paginatedParts.length > 0 ? (
                    paginatedParts.map((part) => (
                      <TableRow key={part.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                        {visibleColumns.map(column => (
                          <TableCell key={column.id} className="py-4 text-center">
                            {renderCellContent(part, column.id)}
                          </TableCell>
                        ))}
                        <TableCell className="text-right pr-10">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                            <Button variant="ghost" size="icon" onClick={() => openEditDialog(part)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                            <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(part)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={visibleColumns.length + 1} className="h-64 text-center text-muted-foreground italic">
                        No spare parts found in the catalog.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </DndContext>
          </CardContent>
        </Card>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Inventory Scope</span>
              <span className="font-bold text-slate-900">{filteredAndSortedParts.length} Records</span>
            </div>
            <div className="h-4 w-px bg-slate-200 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Rows:</span>
                <Select
                    value={String(rowsPerPage)}
                    onValueChange={(value) => {
                        setRowsPerPage(Number(value));
                        setPage(1);
                    }}
                >
                    <SelectTrigger className="w-[60px] h-8 bg-white border-none shadow-sm rounded-xl font-bold text-[10px]">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                        <SelectItem value="10" className="text-xs">10</SelectItem>
                        <SelectItem value="25" className="text-xs">25</SelectItem>
                        <SelectItem value="50" className="text-xs">50</SelectItem>
                        <SelectItem value="100" className="text-xs">100</SelectItem>
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest"
                >
                  Previous
                </Button>
                <div className="h-8 px-4 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-[10px] tracking-widest shadow-inner">
                  Page {page} of {totalPages || 1}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest"
                >
                  Next
                </Button>
          </div>
        </div>
      </div>
       
      {selectedPart && (
        <>
          <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader>
                  <DialogTitle className="text-3xl font-serif font-bold text-slate-900">Edit Spare Part</DialogTitle>
                  <DialogDescription className="text-slate-500 font-medium">Modify technical metadata for: <span className="text-primary font-bold">{selectedPart.item_name}</span></DialogDescription>
                </DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <EditPartForm
                  part={selectedPart}
                  onPartUpdated={handleActionComplete}
                  tableName="spare_parts"
                />
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isCheckoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">Stock-out / Issue</DialogTitle></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <CreateTransactionForm
                  key={`checkout-${selectedPart.id}`}
                  transactionType="Issue"
                  onTransactionCreated={handleActionComplete}
                  initialPart={{...selectedPart, part_type: 'spare_parts'} as any}
                />
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isCheckinDialogOpen} onOpenChange={setCheckinDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">Stock-in / Receive</DialogTitle></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <CreateTransactionForm
                  key={`checkin-${selectedPart.id}`}
                  transactionType="Receive"
                  onTransactionCreated={handleActionComplete}
                  initialPart={{...selectedPart, part_type: 'spare_parts'} as any}
                />
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Delete Part Record?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This will permanently remove <strong>"{selectedPart?.item_name}"</strong> from the catalog. All historical balance data for this SKU will be lost.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200 transition-colors">Keep Record</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg shadow-destructive/20">Confirm Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
