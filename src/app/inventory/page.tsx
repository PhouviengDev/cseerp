'use client';

import { useEffect, useMemo, useState, useCallback, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, Project, Category, Group, PartType, Uom } from '@/types';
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
  Edit, 
  Trash2, 
  Upload, 
  Download, 
  Search, 
  ChevronRight, 
  Save, 
  List,
  ChevronDown,
  Loader2,
  CheckCircle2,
  ArrowUpDown,
  GripVertical,
  Columns,
  Package,
  History,
  Info,
  Hash,
  LayoutGrid,
  ExternalLink,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Filter as FilterIcon,
  FilterX,
  Tag,
  Check,
  ChevronsUpDown,
  MessageSquare,
  Boxes,
  X,
  Briefcase,
  Building,
  User,
  ArrowRightLeft,
  MoreVertical,
  ArrowUp,
  ArrowDown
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
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { CreateInventoryPartForm } from '@/components/CreateInventoryPartForm';
import { EditPartForm } from '@/components/EditPartForm';
import { ImportDialog } from '@/components/ImportDialog';
import { CreateTransactionForm } from '@/components/CreateTransactionForm';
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
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import Papa from 'papaparse';
import { format } from 'date-fns';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';

const COLUMN_STORAGE_KEY = 'inventoryColumnsOrder_v26';
const COLUMN_WIDTHS_KEY = 'inventoryColumnWidths_v26';
const COLUMN_TEMPLATES_KEY = 'inventoryColumnTemplates_v26';
const VIEW_MODE_KEY = 'inventoryViewMode_v26';

const initialColumnsList = [
    { id: 'image', label: 'Image', visible: true, sortable: true },
    { id: 'item_code', label: 'Item Code', visible: true, sortable: true },
    { id: 'item_name', label: 'Item Name', visible: true, sortable: true },
    { id: 'status', label: 'Status', visible: true, sortable: true },
    { id: 'stock_in_out', label: 'Stock In/Out', visible: true, sortable: true },
    { id: 'project_name', label: 'Project', visible: true, sortable: true },
    { id: 'opening_balance_quantity', label: 'Opening Balance', visible: true, sortable: true },
    { id: 'received_quantity', label: 'Received', visible: true, sortable: true },
    { id: 'issued_quantity', label: 'Issued', visible: true, sortable: true },
    { id: 'remaining_quantity', label: 'Remaining', visible: true, sortable: true },
    { id: 'recorded_by', label: 'Recorded By', visible: true, sortable: true },
    { id: 'record_date', label: 'Recorded Date', visible: true, sortable: true },
    { id: 'unit_of_measure', label: 'UoM', visible: true, sortable: true },
    { id: 'minimum_quantity', label: 'Threshold', visible: true, sortable: true },
    { id: 'category_name', label: 'Category', visible: true, sortable: true },
    { id: 'group_name', label: 'Group', visible: true, sortable: true },
    { id: 'unit_price_usd', label: 'Unit Cost', visible: true, sortable: true },
    { id: 'remaining_cost_usd', label: 'Remaining Cost', visible: true, sortable: true },
];

function InventorySkeleton() {
  return (
    <div className="p-3 sm:p-5 space-y-2 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="flex justify-between items-center">
        <Skeleton className="h-8 w-64 rounded-xl" />
        <Skeleton className="h-8 w-24 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-2xl" />)}
      </div>
      <Skeleton className="h-9 w-full rounded-[1.5rem]" />
      <Skeleton className="h-[450px] w-full rounded-[2rem]" />
    </div>
  );
}

const SortableHeader = ({ 
  id, 
  label, 
  onSort, 
  sortable, 
  width, 
  onResize,
  isSorted,
  sortDirection
}: { 
  id: string, 
  label: string, 
  onSort?: (id: string) => void, 
  sortable: boolean,
  width: number,
  onResize: (id: string, newWidth: number) => void,
  isSorted?: boolean,
  sortDirection?: 'asc' | 'desc'
}) => {
  const { t } = useLanguage();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative',
    zIndex: isDragging ? 10 : 0,
    width: `${width}px`,
    minWidth: `${width}px`,
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.pageX;
    const startWidth = width;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const currentWidth = startWidth + (moveEvent.pageX - startX);
      onResize(id, Math.max(50, currentWidth));
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  return (
    <TableHead 
      ref={setNodeRef} 
      style={style} 
      {...attributes} 
      className={cn(
        "h-10 px-2 border-none align-middle transition-colors select-none",
        isSorted ? "bg-primary/5 text-primary" : "bg-transparent text-slate-400"
      )}
    >
        <div className="relative flex items-center justify-center h-full w-full group">
            <span {...listeners} className="absolute left-0 cursor-grab p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <GripVertical className="h-3.5 w-3.5 text-slate-400" />
            </span>
            {sortable ? (
                <button 
                  type="button"
                  onClick={() => onSort?.(id)} 
                  className={cn(
                    "flex items-center justify-center gap-1.5 w-full h-full px-4 transition-colors focus:outline-none group/btn cursor-pointer",
                    isSorted ? "text-primary" : "text-slate-400 hover:text-slate-700"
                  )}
                >
                  <span className={cn(
                    "text-[10px] font-bold uppercase tracking-[0.2em] text-center whitespace-normal break-words leading-tight transition-colors",
                    isSorted ? "text-primary font-extrabold" : "text-slate-400 group-hover/btn:text-slate-700"
                  )}>
                    {t(label)}
                  </span>
                  {isSorted ? (
                    sortDirection === 'asc' ? (
                      <ArrowUp className="h-3 w-3 text-primary shrink-0" />
                    ) : (
                      <ArrowDown className="h-3 w-3 text-primary shrink-0" />
                    )
                  ) : (
                    <ArrowUpDown className="h-3 w-3 text-slate-300 opacity-0 group-hover/btn:opacity-100 transition-opacity shrink-0" />
                  )}
                </button>
            ) : (
                <div className="flex items-center justify-center gap-1.5 w-full h-full px-4 transition-colors group/btn">
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 group-hover/btn:text-slate-700 text-center whitespace-normal break-words leading-tight transition-colors">
                    {t(label)}
                  </span>
                </div>
            )}
            
            <div 
              onMouseDown={handleMouseDown}
              className="absolute right-0 top-1.5 bottom-1.5 w-1 cursor-col-resize opacity-0 group-hover:opacity-100 transition-opacity hover:bg-blue-500 bg-slate-300 rounded z-20"
              title="Drag to resize column"
            />
        </div>
    </TableHead>
  );
};

function InventoryPageContent() {
  const { t, language } = useLanguage();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isImportDialogOpen, setImportDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isCheckoutDialogOpen, setCheckoutDialogOpen] = useState(false);
  const [isCheckinDialogOpen, setCheckinDialogOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [sortColumn, setSortColumn] = useState<string>('item_code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [allProjects, setAllProjects] = useState<Project[]>([]);

  const [columns, setColumns] = useState(initialColumnsList);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({
      image: 80, item_code: 120, item_name: 200, status: 160, stock_in_out: 120,
      opening_balance_quantity: 120, unit_of_measure: 100, remaining_quantity: 100, remaining_cost_usd: 140, 
      minimum_quantity: 100, category_name: 150, group_name: 150, unit_price_usd: 120, project_name: 150,
      received_quantity: 100, issued_quantity: 100, recorded_by: 150, record_date: 120
  });

  const [savedViews, setSavedViews] = useState<any[]>([]);
  const [isSaveViewDialogOpen, setSaveViewDialogOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [selectedViewId, setSelectedViewId] = useState<string>('default');
  const [isLayoutOpen, setLayoutOpen] = useState(false);

  const router = useRouter();
  const { toast } = useToast();

  const getPartStatus = useCallback((part: SparePart): string => {
    const qty = part.remaining_quantity || 0;
    const min = part.minimum_quantity || 0;
    if (qty < 1) return 'Empty';
    if (min > 0 && qty < min) return 'Need to refill';
    return 'Available';
  }, []);

  const getStatusVariant = (status?: string | null): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' => {
    switch (status) {
      case 'Available': return 'success';
      case 'Need to refill': return 'warning';
      case 'Empty': return 'destructive';
      default: return 'outline';
    }
  };

  const fetchParts = async () => {
    try {
      setLoading(true);
      const [partsRes, transRes, projectsRes, categoriesRes, groupsRes] = await Promise.all([
        supabase.from('inventory_parts').select('*, groups(id, name, code, category_id, categories(id, name, code)), locations(id, name), uom(name)'),
        supabase.from('transactions').select('item_code, location_id, transaction_type, received_quantity, issued_quantity').eq('part_type', 'inventory_parts'),
        supabase.from('projects').select('id, name'),
        supabase.from('categories').select('id, name').eq('module', 'inventory_parts').order('name'),
        supabase.from('groups').select('id, name, category_id').order('name')
      ]);
      
      if (partsRes.error) throw partsRes.error;
      if (transRes.error) throw transRes.error;
      if (projectsRes.error) throw projectsRes.error;

      const transMap = new Map<string, { received: number, issued: number }>();
      (transRes.data || []).forEach((t: any) => {
        if (!t.item_code) return;
        const normalizedCode = String(t.item_code).trim();
        const key = `${normalizedCode}_${t.location_id || ''}`;
        const current = transMap.get(key) || { received: 0, issued: 0 };
        if (t.transaction_type === 'Receive') current.received += (t.received_quantity || 0);
        else if (t.transaction_type === 'Issue') current.issued += (t.issued_quantity || 0);
        transMap.set(key, current);
      });

      const projectMap = new Map((projectsRes.data || []).map((p: any) => [p.id, p.name as string]));
      
      setAllProjects(projectsRes.data || []);
      setAllCategories(categoriesRes.data || []);
      setAllGroups(groupsRes.data || []);

      const mergedParts = (partsRes.data || []).map((part: any) => {
        const normalizedCode = String(part.item_code).trim();
        const key = `${normalizedCode}_${part.location_id || ''}`;
        const aggregates = transMap.get(key) || { received: 0, issued: 0 };
        const remaining = (part.opening_balance_quantity || 0) + aggregates.received - aggregates.issued;
        return {
          ...part,
          received_quantity: aggregates.received,
          issued_quantity: aggregates.issued,
          remaining_quantity: remaining,
          total_quantity: (part.opening_balance_quantity || 0) + aggregates.received,
          project_name: part.project_id ? projectMap.get(part.project_id) || 'Unknown' : null
        };
      });
      setParts(mergedParts);
    } catch (error) {
      toast({ title: 'Error fetching parts', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleResize = useCallback((id: string, newWidth: number) => {
    setColumnWidths(prev => {
      const next = { ...prev, [id]: newWidth };
      if (typeof window !== 'undefined') localStorage.setItem(COLUMN_WIDTHS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const handleSortUI = (id: string) => {
    if (sortColumn === id) setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    else { setSortColumn(id); setSortDirection('asc'); }
  };

  const handleColumnDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setColumns((currentColumns) => {
        const oldIndex = currentColumns.findIndex((col) => col.id === active.id);
        const newIndex = currentColumns.findIndex((col) => col.id === over.id);
        return arrayMove(currentColumns, oldIndex, newIndex);
      });
      setSelectedViewId('custom');
    }
  };

  const filteredAndSortedParts = useMemo(() => {
    let filtered = parts.filter(part => {
      const query = searchQuery.toLowerCase();
      const searchMatch = (part.item_code?.toLowerCase().includes(query) || part.item_name?.toLowerCase().includes(query));
      const projectMatch = selectedProjects.length === 0 || selectedProjects.includes(part.project_id || '');
      const actualCategoryId = part.category_id || part.groups?.category_id || '';
      const categoryMatch = selectedCategories.length === 0 || selectedCategories.includes(actualCategoryId);
      const groupMatch = selectedGroups.length === 0 || selectedGroups.includes(part.group_id || '');
      return searchMatch && projectMatch && categoryMatch && groupMatch;
    });
    if (sortColumn) {
      filtered.sort((a, b) => {
        const getNestedValue = (part: SparePart, column: string) => {
          switch(column) {
            case 'category_name': return part.groups?.categories?.name;
            case 'group_name': return part.groups?.name;
            case 'project_name': return (part as any).project_name;
            case 'status': return getPartStatus(part);
            case 'unit_of_measure': return part.uom?.name || (part as any).unit_of_measure;
            case 'remaining_cost_usd': return (part.remaining_quantity || 0) * (part.unit_price_usd || 0);
            default: return (part as any)[column];
          }
        }
        let aVal = getNestedValue(a, sortColumn);
        let bVal = getNestedValue(b, sortColumn);
        if (aVal === bVal) return 0;
        if (!aVal) return 1; if (!bVal) return -1;
        const order = sortDirection === 'asc' ? 1 : -1;
        if (typeof aVal === 'number' && typeof bVal === 'number') return (aVal - bVal) * order;
        return String(aVal).localeCompare(String(bVal)) * order;
      });
    }
    return filtered;
  }, [parts, searchQuery, selectedProjects, selectedCategories, selectedGroups, sortColumn, sortDirection, getPartStatus]);

  const paginatedParts = useMemo(() => filteredAndSortedParts.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filteredAndSortedParts, page, rowsPerPage]);
  const totalPages = Math.ceil(filteredAndSortedParts.length / rowsPerPage);
  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleToggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(paginatedParts.map(p => p.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleToggleSelectRow = (id: string, checked: boolean) => {
    const next = new Set(selectedIds);
    if (checked) next.add(id);
    else next.delete(id);
    setSelectedIds(next);
  };

  const handleBulkProcess = () => {
    if (selectedIds.size === 0) {
      router.push('/inventory/bulk-process');
      return;
    }
    const idsStr = Array.from(selectedIds).join(',');
    router.push(`/inventory/bulk-process?ids=${idsStr}`);
  };

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      try {
        const savedCols = localStorage.getItem(COLUMN_STORAGE_KEY);
        if (savedCols) {
          const savedColumns = JSON.parse(savedCols);
          if (Array.isArray(savedColumns) && savedColumns.length > 0) {
              const defaultColumnMap = new Map(initialColumnsList.map(c => [c.id, c]));
              const savedColumnIds = new Set(savedColumns.map((c: any) => c.id));
              const newColumns = savedColumns.map((savedCol: any) => {
                  const defaultCol = defaultColumnMap.get(savedCol.id);
                  return defaultCol ? { ...defaultCol, visible: savedCol.visible } : null;
              }).filter(Boolean);
              initialColumnsList.forEach(initialCol => {
                  if (!savedColumnIds.has(initialCol.id)) newColumns.push(initialCol);
              });
              setColumns(newColumns as typeof initialColumnsList);
          }
        }
        const savedWidths = localStorage.getItem(COLUMN_WIDTHS_KEY);
        if (savedWidths) setColumnWidths(JSON.parse(savedWidths));
        const savedTmpl = localStorage.getItem(COLUMN_TEMPLATES_KEY);
        if (savedTmpl) setSavedViews(JSON.parse(savedTmpl));
        const savedViewMode = localStorage.getItem(VIEW_MODE_KEY);
        if (savedViewMode === 'grid' || savedViewMode === 'list') setViewMode(savedViewMode as 'list' | 'grid');
      } catch (e) { console.error(e); }
    }
  }, []);

  useEffect(() => {
    const getSessionAndData = async () => {
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        if (!currentSession) { router.push('/login'); return; }
        setSession(currentSession);
        await fetchParts();
      } catch (err) { console.error(err); }
    };
    if (mounted) getSessionAndData();
  }, [router, toast, mounted]);

  const handleActionComplete = () => { 
    fetchParts(); setCheckinDialogOpen(false); setCheckoutDialogOpen(false); setEditDialogOpen(false); setCreateDialogOpen(false); setSelectedPart(null); 
  };

  const handleDeleteConfirm = async () => {
    if (!selectedPart) return;
    try {
      const { error } = await supabase.from('inventory_parts').delete().eq('id', selectedPart.id);
      if (error) throw error;
      toast({ title: 'Success!', description: `Part "${selectedPart.item_name}" deleted.` });
      fetchParts();
    } catch (e) {
      toast({ title: 'Error', variant: 'destructive' });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedPart(null);
    }
  };

  const handleApplyView = (viewId: string) => {
    setSelectedViewId(viewId);
    if (viewId === 'default') {
      setColumns(initialColumnsList);
      toast({ title: 'Default Layout Applied' });
      return;
    }
    const view = savedViews.find(v => v.id === viewId);
    if (view) {
      const visibilityMap = new Map(view.columns.map((c: any) => [c.id, c.visible]));
      setColumns(prev => prev.map(c => ({
        ...c,
        visible: visibilityMap.has(c.id) ? Boolean(visibilityMap.get(c.id)) : c.visible
      })));
      if (view.widths) setColumnWidths(view.widths);
      toast({ title: 'View Template Applied', description: `Switched to "${view.name}".` });
    }
  };

  const handleSaveView = () => {
    if (!newViewName.trim()) return;
    const newView: any = {
      id: crypto.randomUUID(),
      name: newViewName.trim(),
      columns: columns.map(c => ({ id: c.id, visible: c.visible })),
      widths: columnWidths
    };
    const updated = [...savedViews, newView];
    setSavedViews(updated);
    if (typeof window !== 'undefined') localStorage.setItem(COLUMN_TEMPLATES_KEY, JSON.stringify(updated));
    setNewViewName('');
    setSaveViewDialogOpen(false);
    setSelectedViewId(newView.id);
    toast({ title: 'View Template Saved', description: `"${newView.name}" is now available.` });
  };

  const handleDeleteView = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = savedViews.filter(v => v.id !== id);
    setSavedViews(updated);
    if (typeof window !== 'undefined') localStorage.setItem(COLUMN_TEMPLATES_KEY, JSON.stringify(updated));
    if (selectedViewId === id) setSelectedViewId('default');
    toast({ title: 'Template Removed' });
  };

  const handleColumnVisibilityChange = (columnId: string, checked: boolean) => {
    setColumns(prev => prev.map(col => col.id === columnId ? { ...col, visible: checked } : col));
    setSelectedViewId('custom');
  };

  const renderCellContent = (part: SparePart, columnId: string) => {
    switch (columnId) {
      case 'image': 
        return (
          <div className="flex justify-center">
            {part.image_url ? (
              <Popover>
                <PopoverTrigger asChild>
                  <button 
                    type="button" 
                    className="h-11 w-13 rounded-xl border border-slate-200/80 bg-white p-1 flex items-center justify-center overflow-hidden transition-all duration-300 hover:scale-105 hover:border-primary/40 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.04)] hover:shadow-md group/img focus:outline-none cursor-pointer"
                    title={part.item_name || 'Preview Image'}
                  >
                    <img 
                      src={part.image_url} 
                      alt={part.item_name || ''} 
                      className="h-full w-full object-contain filter drop-shadow-xs transition-transform duration-300 group-hover/img:scale-105" 
                    />
                  </button>
                </PopoverTrigger>
                <PopoverContent side="right" align="center" className="w-64 p-2.5 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-100 space-y-2.5 z-50">
                  <div className="aspect-square w-full rounded-xl overflow-hidden bg-[#FAF9F7] border border-slate-100 flex items-center justify-center p-3">
                    <img 
                      src={part.image_url} 
                      alt={part.item_name || ''} 
                      className="h-full w-full object-contain filter drop-shadow-sm transition-transform duration-300 hover:scale-105" 
                    />
                  </div>
                  <div className="px-1 text-center">
                    <p className="text-xs font-bold text-slate-800 truncate">{part.item_name || 'Item'}</p>
                    <p className="text-[10px] font-mono text-slate-400 mt-0.5">{part.item_code || ''}</p>
                  </div>
                </PopoverContent>
              </Popover>
            ) : (
              <div className="h-11 w-13 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 flex items-center justify-center text-slate-300">
                <Package className="h-4 w-4" />
              </div>
            )}
          </div>
        );
      case 'item_code': 
        return (
          <div className="inline-flex justify-center">
            <span className="font-mono text-xs font-semibold tracking-tight text-slate-700 bg-slate-100/80 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all px-3 py-1 rounded-xl border border-slate-200/60 shadow-2xs">
              {part.item_code || 'N/A'}
            </span>
          </div>
        );
      case 'item_name': 
        return (
          <span className="font-semibold text-xs text-slate-900 block text-center truncate px-2 py-0.5 leading-relaxed">
            {part.item_name || 'N/A'}
          </span>
        );
      case 'project_name': 
        return <span className="text-xs font-semibold text-slate-800 block text-center truncate px-2">{(part as any).project_name || '—'}</span>;
      case 'opening_balance_quantity': 
        return <span className="text-xs font-mono font-bold text-slate-500 block text-center tabular-nums">{part.opening_balance_quantity || 0}</span>;
      case 'received_quantity': 
        return <span className="text-xs font-mono font-bold text-emerald-600 block text-center tabular-nums">+{part.received_quantity || 0}</span>;
      case 'issued_quantity': 
        return <span className="text-xs font-mono font-bold text-rose-600 block text-center tabular-nums">-{part.issued_quantity || 0}</span>;
      case 'category_name': 
        return <span className="text-xs font-medium text-slate-700 block text-center truncate px-2">{part.groups?.categories?.name || '—'}</span>;
      case 'group_name': 
        return <span className="text-xs font-medium text-slate-700 block text-center truncate px-2">{part.groups?.name || '—'}</span>;
      case 'remaining_quantity': 
        return <span className="text-xs font-mono font-bold text-slate-900 block text-center tabular-nums">{part.remaining_quantity || 0}</span>;
      case 'unit_of_measure': 
        return <span className="text-xs font-medium text-slate-700 block text-center truncate px-2">{part.uom?.name || (part as any).unit_of_measure || '—'}</span>;
      case 'minimum_quantity': 
        return <span className="text-xs font-mono font-bold text-amber-600 block text-center tabular-nums">{part.minimum_quantity || '—'}</span>;
      case 'unit_price_usd': 
        return <span className="font-mono text-xs font-semibold text-slate-700 block text-center tabular-nums">${part.unit_price_usd?.toFixed(2) || '0.00'}</span>;
      case 'remaining_cost_usd': {
        const cost = (part.remaining_quantity || 0) * (part.unit_price_usd || 0);
        return <span className="font-mono text-xs font-bold text-primary block text-center tabular-nums">${cost.toFixed(2)}</span>;
      }
      case 'recorded_by': 
        return <span className="text-xs font-semibold text-slate-800 block text-center truncate px-2">{part.recorded_by || '—'}</span>;
      case 'record_date': 
        return <span className="text-xs font-medium text-slate-600 block text-center whitespace-nowrap font-mono tabular-nums">{part.record_date ? format(new Date(part.record_date), 'dd/MM/yyyy') : '—'}</span>;
      case 'status': {
        const status = getPartStatus(part);
        if (status === 'Available') {
          return (
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50/90 text-emerald-700 border border-emerald-200/70 shadow-2xs">
                <span className="size-1.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
                {t('Available')}
              </span>
            </div>
          );
        }
        if (status === 'Need to refill') {
          return (
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50/90 text-amber-700 border border-amber-200/70 shadow-2xs">
                <span className="size-1.5 rounded-full bg-amber-500 ring-4 ring-amber-500/20" />
                {t('Need to refill')}
              </span>
            </div>
          );
        }
        return (
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50/90 text-rose-700 border border-rose-200/70 shadow-2xs">
              <span className="size-1.5 rounded-full bg-rose-600 ring-4 ring-rose-500/20" />
              {t('Empty')}
            </span>
          </div>
        );
      }
      case 'stock_in_out':
        return (
          <div className="flex justify-center gap-1.5">
            <Button 
              variant="outline"
              size="sm"
              onClick={() => { setSelectedPart(part); setCheckinDialogOpen(true); }}
              className="h-7 px-2.5 rounded-lg border-blue-200 bg-blue-50/80 text-blue-700 hover:bg-blue-100 font-semibold text-[11px] shadow-none active:scale-95 transition-all"
            >
              <ArrowDownLeft className="h-3 w-3 mr-1" /> {t('In')}
            </Button>
            <Button 
              variant="outline"
              size="sm"
              onClick={() => { setSelectedPart(part); setCheckoutDialogOpen(true); }}
              disabled={(part.remaining_quantity || 0) <= 0}
              className="h-7 px-2.5 rounded-lg border-emerald-200 bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100 font-semibold text-[11px] shadow-none disabled:opacity-40 active:scale-95 transition-all"
            >
              <ArrowUpRight className="h-3 w-3 mr-1" /> {t('Out')}
            </Button>
          </div>
        );
      default: return <span className="text-xs text-slate-600 block text-center whitespace-normal break-words px-2 leading-tight">{(part as any)[columnId] || '—'}</span>;
    }
  };

  const handleExportCSV = () => {
    if (!filteredAndSortedParts.length) {
      toast({ title: 'No Data', description: 'No records to export.', variant: 'destructive' });
      return;
    }
    const exportData = filteredAndSortedParts.map(part => {
      const obj: Record<string, any> = {};
      const activeCols = columns.filter(c => c.visible && c.id !== 'image' && c.id !== 'actions');
      activeCols.forEach(col => {
        let val: any = (part as any)[col.id];
        if (col.id === 'category_name') val = part.groups?.categories?.name;
        if (col.id === 'group_name') val = part.groups?.name;
        if (col.id === 'project_name') val = (part as any).project_name; // Use project_name from mergedParts
        if (col.id === 'location_name') val = part.locations?.name;
        // if (col.id === 'type_name') val = part.types?.name; // 'types' not in SparePart type
        // if (col.id === 'department_id') val = part.departments?.name; // 'departments' not in SparePart type
        // if (col.id === 'floor_id') val = part.floors?.name; // 'floors' not in SparePart type
        // if (col.id === 'color_name') val = (part as any).colors?.name; // 'colors' not in SparePart type
        if (col.id === 'status') val = getPartStatus(part); // Use the derived status
        if (col.id === 'unit_of_measure') val = part.uom?.name || (part as any).unit_of_measure; // Use the derived UoM

        const lowerId = col.id.toLowerCase();
        if (val && (lowerId.includes('date') || lowerId === 'created_at' || lowerId === 'updated_at')) {
          try { val = format(new Date(val), 'dd/MM/yyyy'); } catch (e) {}
        }

        obj[col.label] = val ?? '';
      });
      return obj;
    });

    const csv = Papa.unparse(exportData);
    const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `Inventory_Export_${new Date().toISOString().slice(0, 19).replace(/[:-]/g, '')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful', description: 'Inventory data exported to CSV.' });
  };

  if (!mounted || loading || !session) return <AppLayout session={null}><InventorySkeleton /></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-3 sm:p-5 space-y-2 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">
            <span>{t('Inventory')}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Inventory Register')}</span>
          </div>
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-2">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                {t('Bulk Consumables')}
              </h1>
            </div>
            <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto">
              <Button 
                onClick={handleBulkProcess}
                variant="outline" 
                className={cn(
                  "h-8 px-3.5 rounded-xl font-bold text-[10px] uppercase tracking-widest shadow-sm flex items-center gap-1.5 transition-all border-none active:scale-95",
                  selectedIds.size > 0 
                    ? "bg-primary text-white hover:bg-primary/90" 
                    : "bg-white text-slate-700 hover:bg-slate-50"
                )}
              >
                <ArrowRightLeft className={cn("h-3.5 w-3.5", selectedIds.size > 0 ? "text-white" : "text-primary")} /> 
                <span>{t('Multi-In/Out')}</span> 
                {selectedIds.size > 0 && (
                  <span className="ml-1 bg-white/20 text-white rounded-md px-1.5 py-0.2 text-[9px] font-bold">
                    {selectedIds.size}
                  </span>
                )}
              </Button>

              <div className="flex items-center gap-1 p-0.5 bg-white/50 rounded-xl border border-white/60 shadow-sm">
                <Button 
                  variant="ghost" 
                  size="icon"
                  onClick={() => setImportDialogOpen(true)} 
                  className="size-7 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-all shadow-none" 
                  title={language === 'lo' ? 'ນຳເຂົ້າ CSV' : "Import CSV"}
                >
                  <Upload className="h-3.5 w-3.5" />
                </Button>

                <Button 
                  variant="ghost" 
                  size="icon"
                  onClick={handleExportCSV} 
                  className="size-7 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-all shadow-none" 
                  title={language === 'lo' ? 'ສົ່ງອອກ CSV' : "Export CSV"}
                >
                  <Download className="h-3.5 w-3.5" />
                </Button>
              </div>

              <Button 
                onClick={() => setCreateDialogOpen(true)} 
                className="shadow-md rounded-xl h-8 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] uppercase tracking-widest active:scale-95 transition-all"
              >
                <PlusCircle className="mr-2 h-4 w-4" /> {t('New Entry')}
              </Button>
            </div>
          </div>
        </div>

        {/* Analytical Stats Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Card className="rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] bg-white/80 backdrop-blur-sm overflow-hidden group hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
            <CardContent className="py-2 px-3.5 flex items-center gap-3">
              <div className="size-9 bg-primary/10 rounded-xl flex items-center justify-center transition-colors group-hover:bg-primary/15 shadow-inner">
                <Package className="h-4.5 w-4.5 text-primary" />
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Total SKU Count')}</p>
                <h3 className="text-2xl font-bold text-slate-900 tracking-tight leading-tight">{filteredAndSortedParts.length}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] bg-white/80 backdrop-blur-sm overflow-hidden group hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
            <CardContent className="py-2 px-3.5 flex items-center gap-3">
              <div className="size-9 bg-emerald-50 rounded-xl flex items-center justify-center transition-colors group-hover:bg-emerald-100/80 shadow-inner">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Available Items')}</p>
                <h3 className="text-2xl font-bold text-emerald-600 tracking-tight leading-tight">
                  {filteredAndSortedParts.reduce((acc, p) => acc + (p.remaining_quantity || 0), 0).toLocaleString()}
                </h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] bg-white/80 backdrop-blur-sm overflow-hidden group hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
            <CardContent className="py-2 px-3.5 flex items-center gap-3">
              <div className="size-9 bg-amber-50 rounded-xl flex items-center justify-center transition-colors group-hover:bg-amber-100/80 shadow-inner">
                <History className="h-4.5 w-4.5 text-amber-600" />
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Low Stock Alert')}</p>
                <h3 className="text-2xl font-bold text-slate-900 tracking-tight leading-tight">
                  {filteredAndSortedParts.filter(p => (p.minimum_quantity || 0) > 0 && (p.remaining_quantity || 0) < (p.minimum_quantity || 0)).length}
                </h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Unified Search & Utility Bar */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-1.5 bg-white/60 p-1.5 rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] backdrop-blur-md">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            <Input 
              placeholder={language === 'lo' ? "ຄົ້ນຫາລະຫັດສິນຄ້າ ຫຼື ຊື່..." : t("Search item code or name...")} 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
              className="pl-9 pr-8 h-8.5 bg-white border border-slate-200/50 shadow-2xs rounded-xl focus-visible:ring-2 focus-visible:ring-primary/15 text-xs font-medium w-full placeholder:text-slate-400" 
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded transition-colors"
                title={language === 'lo' ? 'ລ້າງການຄົ້ນຫາ' : 'Clear search'}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Action Tools & View Switch */}
          <div className="flex items-center justify-between lg:justify-end gap-1.5 flex-wrap sm:flex-nowrap shrink-0 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1 shrink-0">
              {/* Popover Layout & Views */}
              <Popover open={isLayoutOpen} onOpenChange={setLayoutOpen}>
                <PopoverTrigger asChild>
                  <Button 
                    variant="outline" 
                    className={cn(
                      "h-7.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/60 shadow-2xs text-[10px] font-bold uppercase tracking-wider text-slate-600 hover:text-slate-900 transition-all active:scale-95 shrink-0",
                      selectedViewId !== 'default' && "text-primary font-extrabold border-primary/30"
                    )}
                  >
                    <Columns className="mr-1.5 h-3 w-3 text-primary" />
                    {t('Layout')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-80 p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden bg-white">
                  <div className="bg-slate-50 p-4 border-b border-slate-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                        <List className="h-3.5 w-3.5 text-blue-600" />
                        <span>{language === 'lo' ? 'ມຸມມອງ (View)' : 'Saved Views'}</span>
                      </span>
                      {selectedViewId !== 'default' && (
                        <button 
                          type="button" 
                          onClick={() => handleApplyView('default')} 
                          className="text-[11px] text-blue-600 hover:text-blue-700 font-semibold hover:underline"
                        >
                          {language === 'lo' ? 'ຄືນຄ່າເລີ່ມຕົ້ນ' : 'Reset to Default'}
                        </button>
                      )}
                    </div>

                    <Select value={selectedViewId} onValueChange={(v) => handleApplyView(v)}>
                      <SelectTrigger className="h-9 bg-white border border-slate-200 rounded-xl text-xs font-medium px-3 text-slate-800">
                        <SelectValue placeholder={t('Default View')} />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border border-slate-100 shadow-xl">
                        <SelectItem value="default" className="text-xs font-medium cursor-pointer">
                          {language === 'lo' ? 'ມຸມມອງເລີ່ມຕົ້ນ (Default View)' : 'Default View'}
                        </SelectItem>
                        {selectedViewId === 'custom' && (
                          <SelectItem value="custom" disabled className="text-xs italic text-slate-400">
                            {language === 'lo' ? 'ມຸມມອງກຳນົດເອງ (ຍັງບໍ່ທັນບັນທຶກ)*' : 'Unsaved Custom View*'}
                          </SelectItem>
                        )}
                        {savedViews.map(view => (
                          <SelectItem key={view.id} value={view.id} className="text-xs font-medium cursor-pointer">
                            {view.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <div className="flex items-center gap-1.5 pt-0.5">
                      <Input 
                        placeholder={language === 'lo' ? 'ຕັ້ງຊື່ມຸມມອງໃໝ່...' : 'Save view as...'} 
                        value={newViewName} 
                        onChange={(e) => setNewViewName(e.target.value)} 
                        onKeyDown={(e) => { if (e.key === 'Enter') handleSaveView(); }}
                        className="h-8 text-xs bg-white rounded-lg border-slate-200 px-2.5 flex-1 shadow-none focus-visible:ring-1 focus-visible:ring-blue-500"
                      />
                      <Button 
                        size="sm" 
                        onClick={handleSaveView} 
                        disabled={!newViewName.trim()} 
                        className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0 shadow-xs flex items-center gap-1.5 disabled:opacity-40 transition-all"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{language === 'lo' ? 'ບັນທຶກ' : 'Save'}</span>
                      </Button>
                    </div>

                    {savedViews.length > 0 && (
                      <div className="pt-1 space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                          {language === 'lo' ? 'ລາຍການມຸມມອງທີ່ບັນທຶກ' : 'Manage Saved Views'}
                        </div>
                        <div className="space-y-1 max-h-24 overflow-y-auto">
                          {savedViews.map(view => (
                            <div key={view.id} className="flex items-center justify-between px-2 py-1 bg-white rounded-lg border border-slate-100 text-xs">
                              <span className="truncate font-medium text-slate-700 flex-1">{view.name}</span>
                              <div className="flex items-center gap-1">
                                <button 
                                  type="button" 
                                  onClick={() => handleApplyView(view.id)} 
                                  className="text-[10px] text-blue-600 hover:underline px-1"
                                >
                                  {language === 'lo' ? 'ເລືອກ' : 'Apply'}
                                </button>
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  className="h-6 w-6 text-rose-500 hover:bg-rose-50 rounded"
                                  onClick={(e) => handleDeleteView(e, view.id)}
                                  title="Delete view"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="px-4 pt-3 pb-1.5 flex items-center justify-between border-b border-slate-50">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      {language === 'lo' ? 'ຖັນທີ່ສະແດງ' : 'Visible Columns'} ({columns.filter(c => c.visible).length}/{columns.length})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button 
                        type="button" 
                        onClick={() => {
                          setColumns(prev => prev.map(c => ({ ...c, visible: true })));
                          setSelectedViewId('custom');
                        }} 
                        className="text-[11px] text-blue-600 hover:underline font-semibold"
                      >
                        {language === 'lo' ? 'ເລືອກທັງໝົດ' : 'Select All'}
                      </button>
                      <span className="text-slate-300 text-xs">•</span>
                      <button 
                        type="button" 
                        onClick={() => handleApplyView('default')} 
                        className="text-[11px] text-slate-500 hover:underline font-semibold"
                      >
                        {language === 'lo' ? 'ຄືນຄ່າ' : 'Reset'}
                      </button>
                    </div>
                  </div>

                  <ScrollArea className="h-64 px-2 py-1.5">
                    <div className="space-y-0.5">
                      {columns.map(col => (
                        <label 
                          key={col.id} 
                          className="flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 rounded-xl cursor-pointer transition-colors text-xs font-medium text-slate-700 select-none"
                        >
                          <Checkbox 
                            checked={col.visible} 
                            onCheckedChange={(checked) => handleColumnVisibilityChange(col.id, !!checked)} 
                            className="rounded-md border-slate-300 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                          />
                          <span className="truncate flex-1">{t(col.label)}</span>
                        </label>
                      ))}
                    </div>
                  </ScrollArea>
                </PopoverContent>
              </Popover>

              {/* Filter Popover */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button 
                    variant="outline" 
                    className={cn(
                      "h-7.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/60 shadow-2xs text-[10px] font-bold uppercase tracking-wider text-slate-600 hover:text-slate-900 transition-all active:scale-95 flex items-center gap-1 shrink-0",
                      (selectedCategories.length > 0 || selectedGroups.length > 0 || selectedProjects.length > 0) && "text-primary font-extrabold border-primary/30"
                    )}
                  >
                    <FilterIcon className="h-3 w-3 text-primary mr-1" />
                    <span>{t('Filter')}</span>
                    {(selectedCategories.length > 0 || selectedGroups.length > 0 || selectedProjects.length > 0) && (
                      <span className="size-1.5 rounded-full bg-primary ml-0.5" />
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden bg-white" align="end">
                  <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">{t('Refine Results')}</h3>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => { setSelectedCategories([]); setSelectedGroups([]); setSelectedProjects([]); }} 
                      className="h-7 px-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg"
                    >
                      <FilterX className="h-3 w-3 mr-1" /> {t('Reset')}
                    </Button>
                  </div>
                  <div className="p-5 space-y-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-600 ml-0.5">{t('Allocated Project')}</Label>
                      <Select value={selectedProjects[0] || 'all'} onValueChange={(v) => setSelectedProjects(v === 'all' ? [] : [v])}>
                        <SelectTrigger className="h-10 bg-slate-50 border border-slate-200 rounded-xl font-medium px-3 text-xs">
                          <SelectValue placeholder={t("All Projects")} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border border-slate-100 shadow-xl">
                          <SelectItem value="all" className="text-xs">{t('All Projects')}</SelectItem>
                          {allProjects.map(p => <SelectItem key={p.id} value={p.id} className="text-xs">{p.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-600 ml-0.5">{t('Category')}</Label>
                      <Select value={selectedCategories[0] || 'all'} onValueChange={(v) => setSelectedCategories(v === 'all' ? [] : [v])}>
                        <SelectTrigger className="h-10 bg-slate-50 border border-slate-200 rounded-xl font-medium px-3 text-xs">
                          <SelectValue placeholder={t("All Categories")} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border border-slate-100 shadow-xl">
                          <SelectItem value="all" className="text-xs">{t('All Categories')}</SelectItem>
                          {allCategories.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-600 ml-0.5">{t('Technical Group')}</Label>
                      <Select value={selectedGroups[0] || 'all'} onValueChange={(v) => setSelectedGroups(v === 'all' ? [] : [v])}>
                        <SelectTrigger className="h-10 bg-slate-50 border border-slate-200 rounded-xl font-medium px-3 text-xs">
                          <SelectValue placeholder={t("All Groups")} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border border-slate-100 shadow-xl">
                          <SelectItem value="all" className="text-xs">{t('All Groups')}</SelectItem>
                          {allGroups.filter(g => selectedCategories.length === 0 || selectedCategories.includes((g as any).category_id!)).map(g => <SelectItem key={g.id} value={g.id} className="text-xs">{g.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            {/* List / Grid Segmented Toggle */}
            <div className="flex items-center shrink-0">
              <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as any)} className="w-auto">
                <TabsList className="bg-white hover:bg-slate-50 border border-slate-200/60 shadow-2xs h-7.5 p-0.5 rounded-xl gap-0.5">
                  <TabsTrigger 
                    value="list" 
                    className="rounded-lg h-6.5 px-2.5 data-[state=active]:bg-slate-100 data-[state=active]:text-slate-900 text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-900 transition-all"
                  >
                    <List className="h-3 w-3 mr-1 text-slate-600" /> {t('List')}
                  </TabsTrigger>
                  <TabsTrigger 
                    value="grid" 
                    className="rounded-lg h-6.5 px-2.5 data-[state=active]:bg-slate-100 data-[state=active]:text-slate-900 text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-900 transition-all"
                  >
                    <LayoutGrid className="h-3 w-3 mr-1 text-slate-400" /> {t('Grid')}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
        </div>

        {/* Table / Content */}
        {viewMode === 'list' ? (
          <Card className="rounded-[1.75rem] border border-black/[0.04] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.04)] bg-white overflow-hidden">
            <DndContext id="inventory-column-reorder" sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
              <Table 
                className="table-fixed w-full"
                containerClassName="overflow-x-auto w-full [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-300/70 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400 [&::-webkit-scrollbar-thumb]:rounded-full"
              >
                <TableHeader className="bg-[#FAF9F7] h-11 border-b border-slate-100/80">
                  <TableRow className="hover:bg-transparent border-b border-slate-100/80">
                    <TableHead className="w-[50px] px-4 text-center">
                      <Checkbox 
                        onCheckedChange={handleToggleSelectAll} 
                        checked={selectedIds.size > 0 && selectedIds.size === paginatedParts.length}
                        className="rounded-full border-slate-300 data-[state=checked]:bg-primary data-[state=checked]:border-primary transition-all"
                      />
                    </TableHead>
                    <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                      {visibleColumns.map((column) => (
                        <SortableHeader 
                          key={column.id} 
                          id={column.id} 
                          label={column.label} 
                          onSort={handleSortUI} 
                          sortable={column.sortable} 
                          width={columnWidths[column.id] || 150} 
                          onResize={handleResize} 
                          isSorted={sortColumn === column.id}
                          sortDirection={sortColumn === column.id ? sortDirection : undefined}
                        />
                      ))}
                    </SortableContext>
                    <TableHead className="text-right pr-6 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase w-[90px]">
                      {language === 'lo' ? 'ຈັດການ' : 'Actions'}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedParts.length > 0 ? (
                    paginatedParts.map((part) => (
                      <TableRow key={part.id} className="group transition-colors duration-150 hover:bg-[#F9F8F5] border-b border-slate-100/70 last:border-0 h-16">
                        <TableCell className="px-4 py-1.5 text-center">
                          <Checkbox 
                            checked={selectedIds.has(part.id)} 
                            onCheckedChange={(checked) => handleToggleSelectRow(part.id, !!checked)} 
                            className="rounded-full border-slate-300 data-[state=checked]:bg-primary data-[state=checked]:border-primary transition-all"
                          />
                        </TableCell>
                        {visibleColumns.map(column => (
                          <TableCell key={column.id} className="py-1 align-middle border-none text-center">
                            {renderCellContent(part, column.id)}
                          </TableCell>
                        ))}
                        <TableCell className="text-right pr-4 py-1 align-middle">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              onClick={() => { setSelectedPart(part); setEditDialogOpen(true); }} 
                              className="h-7.5 w-7.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-800 transition-all active:scale-95" 
                              title="Edit Record"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              onClick={() => { setSelectedPart(part); setDeleteDialogOpen(true); }} 
                              className="h-7.5 w-7.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all active:scale-95" 
                              title="Delete Part"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={visibleColumns.length + 2} className="h-64 text-center">
                        <div className="flex flex-col items-center justify-center gap-3">
                          <div className="size-16 bg-slate-50 rounded-3xl flex items-center justify-center">
                            <Package className="h-8 w-8 text-slate-200" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-bold text-slate-900">{t('No parts found matching your criteria.')}</p>
                            <p className="text-xs text-slate-400 max-w-[240px] mx-auto">{t('No assets matching current criteria.')}</p>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </DndContext>
          </Card>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,210px),225px))] gap-3">
            {filteredAndSortedParts.length > 0 ? (
              paginatedParts.map((part) => (
                <Card key={part.id} className="rounded-xl border border-slate-200/60 shadow-2xs bg-white overflow-hidden group hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 flex flex-col">
                  {/* Hero Showcase Image Area - Minimized height to keep space */}
                  <div className="relative w-full h-20 sm:h-22 bg-gradient-to-b from-slate-50/90 to-slate-100/50 flex items-center justify-center p-1.5 overflow-hidden border-b border-slate-100">
                    {/* Top Right: Status Badge & Actions Dropdown */}
                    <div className="absolute top-1.5 right-1.5 z-10 flex items-center gap-1">
                      <Badge variant={getStatusVariant(getPartStatus(part))} className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 border-none shadow-2xs backdrop-blur-md leading-none">
                        {getPartStatus(part)}
                      </Badge>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-5.5 w-5.5 rounded bg-white/90 backdrop-blur-md text-slate-500 hover:text-slate-800 shadow-2xs border border-white/80 hover:bg-white">
                            <MoreVertical className="h-3 w-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-xl border border-slate-100 shadow-xl w-40 p-1.5">
                          <DropdownMenuItem onClick={() => { setSelectedPart(part); setEditDialogOpen(true); }} className="rounded-lg text-xs py-2 cursor-pointer">
                            <Edit className="h-3.5 w-3.5 mr-2" />{t('Edit Catalog Record')}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator className="bg-slate-100 my-1" />
                          <DropdownMenuItem onClick={() => { setSelectedPart(part); setDeleteDialogOpen(true); }} className="rounded-lg text-xs py-2 text-destructive hover:bg-destructive/5 cursor-pointer">
                            <Trash2 className="h-3.5 w-3.5 mr-2" />{t('Delete Permanently')}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {/* Compact, Clear Image */}
                    {part.image_url ? (
                      <img src={part.image_url} alt="" className="h-full w-full object-contain filter drop-shadow-xs group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-0.5 text-slate-300 group-hover:text-slate-400 transition-colors">
                        <Package className="h-7 w-7 stroke-[1.25]" />
                        <span className="text-[9px] font-medium tracking-wider uppercase text-slate-400">{t('No Photo')}</span>
                      </div>
                    )}
                  </div>
                  
                  <CardContent className="p-2.5 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="text-center">
                      <h3 className="font-bold text-slate-900 leading-tight group-hover:text-primary transition-colors line-clamp-1 text-[13px]">{part.item_name}</h3>
                      <p className="text-[9.5px] text-slate-400 font-semibold uppercase tracking-wider">{part.groups?.name || t('General Inventory')}</p>
                    </div>
                    <div className="space-y-1 bg-slate-50/80 px-2 py-1.5 rounded-lg border border-slate-100 text-xs">
                      <div className="flex justify-between items-center text-[9.5px] font-medium text-slate-400">
                        <span className="flex items-center gap-1"><Hash className="h-2.5 w-2.5" /> {t('Code')}</span>
                        <span className="text-slate-800 font-mono font-medium">{part.item_code}</span>
                      </div>
                      <div className="flex justify-between items-center text-[9.5px] font-medium text-slate-400">
                        <span className="flex items-center gap-1"><CheckCircle2 className="h-2.5 w-2.5" /> {t('Stock')}</span>
                        <span className="text-slate-800 font-medium">{part.remaining_quantity} {part.uom?.name || t('Units')}</span>
                      </div>
                    </div>
                    <div className="pt-0.5 mt-auto flex gap-2">
                      <Button variant="outline" className="flex-1 h-7 rounded-lg border-blue-200 bg-blue-50/50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 font-bold text-[10px] uppercase tracking-wider shadow-none active:scale-95 transition-all" onClick={() => { setSelectedPart(part); setCheckinDialogOpen(true); }}>
                        <ArrowDownLeft className="h-3 w-3 mr-1.5" /> {t('In')}
                      </Button>
                      <Button className="flex-1 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] uppercase tracking-wider shadow-none active:scale-95 transition-all" onClick={() => { setSelectedPart(part); setCheckoutDialogOpen(true); }} disabled={(part.remaining_quantity || 0) <= 0}>
                        <ArrowUpRight className="h-3 w-3 mr-1.5" /> {t('Out')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <div className="col-span-full h-64 flex flex-col items-center justify-center bg-white/50 rounded-[2.5rem] border border-dashed border-slate-200"><Package className="h-10 w-10 text-slate-200 mb-2" /><p className="text-sm font-medium text-slate-400">{t('No parts matching current filters.')}</p></div>
            )}
          </div>
        )}

        {/* Clean Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 bg-white/70 backdrop-blur-md py-2 px-5 rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)]">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Inventory Scope')}</span>
              <span className="font-bold text-slate-900 text-xs">{filteredAndSortedParts.length} {t('Records')}</span>
            </div>
            <div className="h-3.5 w-px bg-slate-200 hidden sm:block" />
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Rows:')}</span>
              <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                <SelectTrigger className="w-[58px] h-7 bg-white border border-slate-200/60 shadow-2xs rounded-xl font-bold text-[10px] px-2"><SelectValue /></SelectTrigger>
                <SelectContent className="rounded-xl border border-slate-100 shadow-2xl">
                  {[10, 20, 25, 50, 100].map(v => <SelectItem key={v} value={String(v)} className="rounded-lg text-xs">{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-7 px-3.5 rounded-xl bg-white border border-slate-200/60 shadow-2xs font-bold text-[10px] uppercase tracking-wider text-slate-600 hover:bg-slate-50 active:scale-95 transition-all disabled:opacity-40" suppressHydrationWarning>{t('Previous')}</Button>
            <div className="h-7 px-3.5 flex items-center justify-center bg-primary/5 text-primary border border-primary/10 rounded-xl font-bold text-[10px] tracking-wider">
              {t('Page')} {page} {t('of')} {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-7 px-3.5 rounded-xl bg-white border border-slate-200/60 shadow-2xs font-bold text-[10px] uppercase tracking-wider text-slate-600 hover:bg-slate-50 active:scale-95 transition-all disabled:opacity-40" suppressHydrationWarning>{t('Next')}</Button>
          </div>
        </div>
      </div>

      <Dialog open={isSaveViewDialogOpen} onOpenChange={setSaveViewDialogOpen}>
        <DialogContent className="rounded-[2rem] border-none shadow-2xl p-8">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Save Current View</DialogTitle>
            <DialogDescription className="font-medium text-slate-500">
              Preserve your current column selection and scaling as a reusable template.
            </DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-2">
            <Label htmlFor="viewName" className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">View Label</Label>
            <Input 
              id="viewName" 
              placeholder="e.g. Audit Ready View" 
              value={newViewName} 
              onChange={(e) => setNewViewName(e.target.value)} 
              className="h-12 rounded-xl bg-slate-50 border-slate-100"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setSaveViewDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase tracking-widest">Cancel</Button>
            <Button onClick={handleSaveView} disabled={!newViewName.trim()} className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase px-8 h-12 shadow-lg">Save View</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-5xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED] [&>button]:hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>{t('New Inventory Entry')}</DialogTitle>
          </DialogHeader>
          <CreateInventoryPartForm onPartCreated={handleActionComplete} onClose={() => setCreateDialogOpen(false)} />
        </DialogContent>
      </Dialog>

      {selectedPart && (
        <>
          <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">{t('Edit Inventory Item')}</DialogTitle><DialogDescription className="text-slate-500 font-medium">{t('Update metadata for')} "{selectedPart?.item_name}".</DialogDescription></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1"><EditPartForm part={selectedPart} onPartUpdated={handleActionComplete} tableName="inventory_parts" /></div>
            </DialogContent>
          </Dialog>
          <Dialog open={isCheckoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">{t('Stock-out / Issue')}</DialogTitle></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1"><CreateTransactionForm transactionType={TransactionType.Issue} onTransactionCreated={handleActionComplete} initialPart={{...selectedPart, part_type: 'inventory_parts'} as any} /></div>
            </DialogContent>
          </Dialog>
          <Dialog open={isCheckinDialogOpen} onOpenChange={setCheckinDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">{t('Stock-in / Receive')}</DialogTitle></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1"><CreateTransactionForm transactionType={TransactionType.Receive} onTransactionCreated={handleActionComplete} initialPart={{...selectedPart, part_type: 'inventory_parts'} as any} /></div>
            </DialogContent>
          </Dialog>
          <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogContent className="rounded-[2.5rem] border-none shadow-2xl p-10">
              <AlertDialogHeader className="space-y-4">
                <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
                  <Trash2 className="h-8 w-8 text-destructive" />
                </div>
                <div className="space-y-2">
                  <AlertDialogTitle className="text-2xl font-bold text-slate-900">{t('Delete Part Record?')}</AlertDialogTitle>
                  <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                    {t('This will permanently remove')} <strong>"{selectedPart?.item_name}"</strong> {t('from the catalog. All historical data for this item will be lost.')}
                  </AlertDialogDescription>
                </div>
              </AlertDialogHeader>
              <AlertDialogFooter className="mt-10 gap-3">
                <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200 transition-colors">{t('Keep Record')}</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg shadow-destructive/20">{t('Delete Permanently')}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}

      <ImportDialog isOpen={isImportDialogOpen} onOpenChange={setImportDialogOpen} onImported={handleActionComplete} tableName="inventory_parts" templateFileName="inventory_parts_template.csv" columns={visibleColumns} />
    </AppLayout>
  );
}

export default function Page() {
    return (
        <Suspense fallback={null}>
            <InventoryPageContent />
        </Suspense>
    );
}
