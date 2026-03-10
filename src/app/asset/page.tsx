'use client';

import { useEffect, useMemo, useState, useCallback, useRef, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, Project, Category, Group, Type, Color, Floor, Department, PartType } from '@/types';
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
  ArrowUpRight, 
  Package, 
  User, 
  MapPin, 
  Save, 
  List,
  X,
  ChevronDown,
  Loader2,
  Archive,
  CheckCircle2,
  Filter as FilterIcon,
  Layers,
  ShieldCheck,
  Briefcase,
  LayoutGrid,
  MoreVertical,
  ArrowDownLeft,
  Check,
  ChevronsUpDown,
  Hash,
  FilterX,
  ExternalLink,
  ScanLine,
  RotateCcw,
  FileDown,
  ArrowUpDown,
  GripVertical,
  Columns,
  ArrowRight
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
import { CreatePartForm } from '@/components/CreatePartForm';
import { EditPartForm } from '@/components/EditPartForm';
import { ImportDialog } from '@/components/ImportDialog';
import { CheckoutForm } from '@/components/CheckoutForm';
import { CheckinForm } from '@/components/CheckinForm';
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
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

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

const SortableHeader = ({ 
  id, 
  label, 
  onSort, 
  sortable, 
  width, 
  onResize 
}: { 
  id: string, 
  label: string, 
  onSort: (id: string) => void, 
  sortable: boolean,
  width: number,
  onResize: (id: string, newWidth: number) => void
}) => {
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
      className="h-14 px-2 bg-slate-50/50 group/header relative border-none align-middle"
    >
        <div className="relative flex items-center justify-center h-full w-full group">
            <span {...listeners} className="absolute left-0 cursor-grab p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <GripVertical className="h-3.5 w-3.5 text-slate-400" />
            </span>
            {sortable ? (
                <button 
                  onClick={() => onSort(id)} 
                  className="flex items-center justify-center w-full h-full px-6 transition-colors focus:outline-none group/btn"
                >
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 group-hover/btn:text-slate-900 text-center whitespace-normal break-words leading-tight">
                    {label}
                  </span>
                  <ArrowUpDown className="absolute right-2 h-3 w-3 opacity-0 group-hover/btn:opacity-100 transition-opacity" />
                </button>
            ) : (
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center px-4 whitespace-normal break-words leading-tight">
                  {label}
                </span>
            )}
            
            <div 
              onMouseDown={handleMouseDown}
              className="absolute right-0 top-0 h-full w-1 cursor-col-resize opacity-0 group-hover/header:opacity-100 transition-opacity hover:bg-primary/50 bg-slate-200 z-20"
            />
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

const initialColumnsList = [
    { id: 'image_url', label: 'Image', visible: true, sortable: false },
    { id: 'item_code', label: 'Item Code', visible: true, sortable: true },
    { id: 'item_name', label: 'Item Name', visible: true, sortable: true },
    { id: 'status', label: 'Status', visible: true, sortable: true },
    { id: 'checkout_in', label: 'Checkout/In', visible: true, sortable: false },
    { id: 'useful_life', label: 'Useful Life', visible: true, sortable: true },
    { id: 'project_name', label: 'Project', visible: true, sortable: true },
    { id: 'serial_number', label: 'Serial', visible: true, sortable: true },
    { id: 'purchase_date', label: 'Purchase Date', visible: true, sortable: true },
    { id: 'purchase_value', label: 'Purchase Cost', visible: true, sortable: true },
    { id: 'exchange_rate', label: 'Exchange Rate', visible: true, sortable: true },
    { id: 'equivalent_in_usd', label: 'COST USD', visible: true, sortable: true },
    { id: 'warranty_period', label: 'Warranty Period (Months)', visible: true, sortable: true },
    { id: 'warranty_expiry', label: 'Warranty Expiry', visible: true, sortable: true },
    { id: 'type_name', label: 'Type', visible: true, sortable: true },
    { id: 'category_name', label: 'Category', visible: true, sortable: true },
    { id: 'group_name', label: 'Group', visible: true, sortable: true },
    { id: 'manufacturer', label: 'Manufacturer', visible: true, sortable: true },
    { id: 'asset_po_number', label: 'Asset PO Number', visible: true, sortable: true },
    { id: 'receive_date', label: 'Receive Date', visible: true, sortable: true },
    { id: 'color_name', label: 'Color', visible: true, sortable: true },
    { id: 'size', label: 'Size', visible: true, sortable: true },
    { id: 'license_plate', label: 'License Plate', visible: true, sortable: true },
    { id: 'engine_no', label: 'Engine No', visible: true, sortable: true },
    { id: 'vin', label: 'VIN', visible: true, sortable: true },
    { id: 'brand', label: 'Brand', visible: true, sortable: true },
    { id: 'vehicle_model', label: 'Model', visible: true, sortable: true },
    { id: 'year', label: 'Year', visible: true, sortable: true },
    { id: 'mileage', label: 'Mileage', visible: true, sortable: true },
    { id: 'location_name', label: 'Location', visible: true, sortable: true },
    { id: 'location_details', label: 'Location Details', visible: true, sortable: true },
    { id: 'notes', label: 'NOTES', visible: true, sortable: true },
    { id: 'model_number', label: 'Model Number', visible: true, sortable: true },
    { id: 'cpu', label: 'CPU', visible: true, sortable: true },
    { id: 'gpu', label: 'GPU', visible: true, sortable: true },
    { id: 'operating_system', label: 'OS', visible: true, sortable: true },
    { id: 'ram', label: 'RAM', visible: true, sortable: true },
    { id: 'screen_size', label: 'Screen Size', visible: true, sortable: true },
    { id: 'storage_size', label: 'Storage', visible: true, sortable: true },
    { id: 'floor_name', label: 'Floor', visible: true, sortable: true },
    { id: 'department_name', label: 'Department', visible: true, sortable: true },
    { id: 'condition', label: 'Condition', visible: true, sortable: true },
    { id: 'owner', label: 'Owner', visible: true, sortable: true },
  ];

const COLUMN_STORAGE_KEY = 'assetColumnsOrder_v5';
const COLUMN_WIDTHS_KEY = 'assetColumnWidths_v3';
const COLUMN_TEMPLATES_KEY = 'assetColumnTemplates_v4';
const VIEW_MODE_KEY = 'assetViewMode_v3';

type ColumnTemplate = {
  id: string;
  name: string;
  columns: { id: string; visible: boolean }[];
  widths: Record<string, number>;
};

function AssetPageContent() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [parts, setAllParts] = useState<SparePart[]>([]);
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isImportDialogOpen, setImportDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isCheckoutDialogOpen, setCheckoutDialogOpen] = useState(false);
  const [isCheckinDialogOpen, setCheckinOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const router = useRouter();
  const { toast } = useToast();

  const [columns, setColumns] = useState(initialColumnsList);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(() => {
    return {
      image_url: 80, item_code: 120, item_name: 200, status: 160, checkout_in: 120,
      useful_life: 100, project_name: 150, serial_number: 150, purchase_date: 150,
      purchase_value: 120, exchange_rate: 100, equivalent_in_usd: 120,
      warranty_period: 150, warranty_expiry: 150, type_name: 150, category_name: 150,
      group_name: 150, manufacturer: 150, asset_po_number: 150, receive_date: 150,
      color_name: 100, size: 100, license_plate: 120, engine_no: 150, vin: 150,
      brand: 120, vehicle_model: 120, year: 100, mileage: 120, location_name: 150,
      location_details: 200, notes: 250, model_number: 150, cpu: 150, gpu: 150,
      operating_system: 150, ram: 120, screen_size: 120, storage_size: 120,
      floor_name: 120, department_name: 150, condition: 120, owner: 150,
      id: 100, created_at: 150,
    };
  });

  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [savedViews, setSavedViews] = useState<ColumnTemplate[]>([]);
  const [isSaveViewDialogOpen, setSaveViewDialogOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [selectedViewId, setSelectedViewId] = useState<string>('default');

  const [isMultiScannerOpen, setIsMultiScannerOpen] = useState(false);
  const [scannedCodes, setScannedCodes] = useState<Set<string>>(new Set());
  const videoRef = useRef<HTMLVideoElement>(null);
  const codeReader = useRef(new BrowserMultiFormatReader());
  const controlsRef = useRef<IScannerControls | null>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleResize = useCallback((id: string, newWidth: number) => {
    setColumnWidths(prev => {
      const next = { ...prev, [id]: newWidth };
      if (typeof window !== 'undefined') localStorage.setItem(COLUMN_WIDTHS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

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

  useEffect(() => {
    setMounted(true);
    setIsInitialLoad(true);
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
        if (savedViewMode === 'grid' || savedViewMode === 'list') setViewMode(savedViewMode as any);
      } catch (e) {
        console.error(e);
      }
    }
    setIsInitialLoad(false);
  }, []);

  useEffect(() => {
    if (!isInitialLoad && mounted && typeof window !== 'undefined') {
      localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(columns.map(({ id, visible }) => ({ id, visible }))));
      localStorage.setItem(VIEW_MODE_KEY, viewMode);
    }
  }, [columns, viewMode, isInitialLoad, mounted]);

  const handleSaveView = () => {
    if (!newViewName.trim()) return;
    const newView: ColumnTemplate = {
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
        visible: visibilityMap.has(c.id) ? visibilityMap.get(c.id)! : c.visible
      })));
      if (view.widths) setColumnWidths(view.widths);
      toast({ title: 'View Template Applied', description: `Switched to "${view.name}".` });
    }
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

  const fetchParts = async () => {
    try {
      const { data, error } = await supabase
        .from('asset_parts')
        .select(`
          *,
          image_url,
          groups (
            id,
            name,
            useful_life,
            category_id,
            categories (
              id,
              name
            )
          ),
          locations (name),
          types (name),
          departments (name),
          colors (name),
          projects(name),
          floors(name)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setAllParts(data);
    } catch (error) {
      toast({ title: 'Error fetching parts', description: (error as Error).message, variant: 'destructive' });
    }
  };
  
  useEffect(() => {
    const getSessionAndData = async () => {
      setLoading(true);
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
        return;
      }
      await Promise.all([
        fetchParts(),
        supabase.from('locations').select('*').order('name').then(({data}) => setAllLocations(data || [])),
        supabase.from('projects').select('*').order('name').then(({data}) => setAllProjects(data || [])),
        supabase.from('categories').select('*').order('name').then(({data}) => setAllCategories(data || [])),
        supabase.from('groups').select('*').order('name').then(({data}) => setAllGroups(data || [])),
      ]);
      setLoading(false);
    };
    getSessionAndData();
  }, [router, toast]);
  
  const handleSort = (column: string) => {
    if (sortColumn === column) setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    else { setSortColumn(column); setSortDirection('asc'); }
  };

  const filteredAndSortedParts = useMemo(() => {
    let filtered = parts.filter(part => {
      const query = searchQuery.toLowerCase();
      const searchMatch = (
        part.item_code?.toLowerCase().includes(query) ||
        part.item_name?.toLowerCase().includes(query) ||
        part.owner?.toLowerCase().includes(query) ||
        part.location_details?.toLowerCase().includes(query)
      );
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
            case 'location_name': return part.locations?.name;
            case 'type_name': return part.types?.name;
            case 'color_name': return (part as any).colors?.name;
            case 'department_name': return part.departments?.name;
            case 'project_name': return part.projects?.name;
            case 'floor_name': return part.floors?.name;
            case 'status': return part.owner ? 'Deployed' : (part.status || 'Ready to Deploy');
            case 'useful_life': return part.useful_life || part.groups?.useful_life || 0;
            default: return (part as any)[column];
          }
        }
        let aVal = getNestedValue(a, sortColumn);
        let bVal = getNestedValue(b, sortColumn);
        if (aVal === bVal) return 0;
        if (!aVal) return 1; if (!bVal) return -1;
        const order = sortDirection === 'asc' ? 1 : -1;
        if (typeof aVal === 'number' && typeof bValue === 'number') return (aVal - bVal) * order;
        return String(aVal).localeCompare(String(bVal)) * order;
      });
    }
    return filtered;
  }, [parts, searchQuery, selectedProjects, selectedCategories, selectedGroups, sortColumn, sortDirection]);
  
  const paginatedParts = useMemo(() => {
    const start = (page - 1) * rowsPerPage;
    return filteredAndSortedParts.slice(start, start + rowsPerPage);
  }, [filteredAndSortedParts, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedParts.length / rowsPerPage);

  const renderCellContent = (part: SparePart, columnId: string) => {
    switch (columnId) {
      case 'image_url': return <Link href={`/asset/${part.id}`} className="flex justify-center"><div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden transition-all hover:scale-105 shadow-sm"><img src={part.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" /></div></Link>;
      case 'item_code': return <Link href={`/asset/${part.id}`} className="font-bold text-foreground hover:text-primary transition-colors font-mono text-[10px] block text-center truncate">{part.item_code || 'N/A'}</Link>;
      case 'item_name': return <span className="font-bold text-[11px] block text-center whitespace-normal break-words leading-tight px-2">{part.item_name || 'N/A'}</span>;
      case 'category_name': return <span className="text-[10px] font-medium text-muted-foreground block text-center">{part.groups?.categories?.name || 'N/A'}</span>;
      case 'group_name': return <span className="text-[10px] block text-center truncate px-2">{part.groups?.name || '—'}</span>;
      case 'type_name': return <span className="text-[10px] block text-center truncate px-2">{part.types?.name || '—'}</span>;
      case 'project_name': return <span className="text-[10px] block text-center truncate px-2">{part.projects?.name || '—'}</span>;
      case 'floor_name': return <span className="text-[10px] block text-center truncate px-2">{part.floors?.name || '—'}</span>;
      case 'useful_life': return <span className="text-[10px] block text-center px-2">{part.useful_life || part.groups?.useful_life || '—'}</span>;
      case 'status': {
        const { owner, status } = part;
        if (owner) return <div className="flex justify-center"><Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary text-[9px] font-bold uppercase rounded-md py-0.5">Deployed</Badge></div>;
        if (status === 'Disposed') return <div className="flex justify-center"><Badge variant="outline" className="text-[9px] font-bold uppercase rounded-md py-0.5 bg-destructive/5 text-destructive border-destructive/20">Disposed</Badge></div>;
        return <div className="flex justify-center"><Badge variant="outline" className="text-[9px] font-bold uppercase rounded-md py-0.5 bg-success/5 text-success border-success/20">{status || 'Ready'}</Badge></div>;
      }
      case 'checkout_in': {
        if (part.status === 'Disposed') return <div className="flex justify-center"><span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter italic">Retired</span></div>;
        return (
          <div className="flex justify-center gap-1">
            {part.owner ? (
              <Button variant="outline" size="sm" onClick={() => openCheckinDialog(part)} className="h-7 px-2 rounded-lg border-blue-200 bg-blue-50/50 text-blue-600 font-bold text-[9px] uppercase tracking-tighter">In</Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => openCheckoutDialog(part)} className="h-7 px-2 rounded-lg border-green-200 bg-green-50/50 text-green-600 font-bold text-[9px] uppercase tracking-tighter">Out</Button>
            )}
          </div>
        );
      }
      case 'purchase_value': return <span className="font-mono text-[10px] block text-center">{part.purchase_value !== null ? formatCurrency(part.purchase_value, part.original_currency) : 'N/A'}</span>;
      case 'equivalent_in_usd': return <span className="font-mono text-[10px] font-bold text-foreground block text-center">{part.equivalent_in_usd !== null ? formatCurrency(part.equivalent_in_usd, 'USD') : 'N/A'}</span>;
      case 'owner': return <span className="text-[10px] font-bold text-primary block text-center truncate px-2">{part.owner || '—'}</span>;
      case 'location_name': return <span className="text-[10px] font-medium flex items-center justify-center gap-1 truncate px-2"><MapPin className="h-3 w-3 text-muted-foreground" /> {part.locations?.name || 'N/A'}</span>;
      case 'department_name': return <span className="text-[10px] font-medium text-slate-600 block text-center truncate px-2">{part.departments?.name || '—'}</span>;
      case 'color_name': return <span className="text-[10px] font-medium text-slate-600 block text-center truncate px-2">{(part as any).colors?.name || '—'}</span>;
      default: return <span className="text-[10px] block text-center whitespace-normal break-words px-2 leading-tight">{(part as any)[columnId] || '—'}</span>;
    }
  };

  const startMultiScan = async () => {
    setIsMultiScannerOpen(true);
    setScannedCodes(new Set());
    setTimeout(async () => {
        if (!videoRef.current) return;
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            setHasCameraPermission(true);
            const controls = await codeReader.current.decodeFromStream(stream, videoRef.current!, (result) => {
                if (result) {
                    const code = result.getText();
                    setScannedCodes(prev => {
                        if (prev.has(code)) return prev;
                        const next = new Set(prev);
                        next.add(code);
                        setTimeout(() => toast({ title: 'Captured', description: code }), 0);
                        return next;
                    });
                }
            });
            controlsRef.current = controls;
        } catch (err) {
            setHasCameraPermission(false);
        }
    }, 150);
  };

  const stopMultiScan = () => {
    if (controlsRef.current) controlsRef.current.stop();
    setIsMultiScannerOpen(false);
  };

  const handleDoneScanning = () => {
    if (scannedCodes.size === 0) { stopMultiScan(); return; }
    const codesStr = Array.from(scannedCodes).join(',');
    stopMultiScan();
    router.push(`/asset/bulk-process?codes=${codesStr}`);
  };

  const handleExport = () => {
    if (filteredAndSortedParts.length === 0) {
      toast({ title: 'No data to export', description: 'There are no assets matching your current filters.' });
      return;
    }

    const exportData = filteredAndSortedParts.map(part => {
      const row: any = {};
      visibleColumns.forEach(col => {
        let val: any;
        switch(col.id) {
          case 'category_name': val = part.groups?.categories?.name; break;
          case 'group_name': val = part.groups?.name; break;
          case 'location_name': val = part.locations?.name; break;
          case 'type_name': val = part.types?.name; break;
          case 'color_name': val = (part as any).colors?.name; break;
          case 'department_name': val = part.departments?.name; break;
          case 'project_name': val = part.projects?.name; break;
          case 'floor_name': val = part.floors?.name; break;
          case 'status':
            if (part.owner) val = 'Deployed';
            else val = part.status || 'Ready to Deploy';
            break;
          case 'useful_life': 
            val = part.useful_life || part.groups?.useful_life || 0;
            break;
          case 'purchase_date':
          case 'receive_date':
          case 'warranty_expiry':
          case 'end_of_life_date':
            val = (part as any)[col.id] ? format(new Date((part as any)[col.id]), 'yyyy-MM-dd') : '';
            break;
          case 'image_url':
            val = part.image_url;
            break;
          case 'checkout_in':
            val = part.owner ? 'In' : 'Out';
            break;
          default:
            val = (part as any)[col.id];
        }
        row[col.label] = val ?? '';
      });
      return row;
    });

    const csv = Papa.unparse(exportData);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `fixed_assets_${format(new Date(), 'yyyyMMdd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful', description: 'Inventory data has been downloaded.' });
  };

  const handleActionComplete = () => { fetchParts(); setCheckinOpen(false); setCheckoutDialogOpen(false); setEditDialogOpen(false); setSelectedPart(null); };
  const openCheckinDialog = (p: SparePart) => { setSelectedPart(p); setCheckinOpen(true); };
  const openCheckoutDialog = (p: SparePart) => { setSelectedPart(p); setCheckoutDialogOpen(true); };
  const openEditDialog = (p: SparePart) => { setSelectedPart(p); setEditDialogOpen(true); };
  const openDeleteDialog = (p: SparePart) => { setSelectedPart(p); setDeleteDialogOpen(true); };

  const handleDeleteConfirm = async () => {
    if (!selectedPart) return;
    try {
      const { error } = await supabase.from('asset_parts').delete().eq('id', selectedPart.id);
      if (error) throw error;
      toast({ title: 'Success!' });
      fetchParts();
    } catch (e) {
      toast({ title: 'Error', variant: 'destructive' });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedPart(null);
    }
  };

  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

  if (loading || !session || !mounted) return <AssetSkeleton />;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-1.5 bg-[#F5F2ED] min-h-full">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <span>Assets</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Inventory</span>
          </div>
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">Physical Assets</h1>
            <div className="flex items-center gap-2 w-full lg:w-auto">
              <Button onClick={startMultiScan} variant="outline" className="flex-1 lg:flex-none h-8 px-4 rounded-xl border-slate-200 bg-white text-slate-600 font-bold text-[10px] uppercase tracking-widest transition-all">
                <ScanLine className="mr-2 h-3.5 w-3.5 text-primary" /> Scan
              </Button>
              <Button onClick={() => setCreateDialogOpen(true)} className="flex-1 lg:flex-none h-8 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] uppercase tracking-widest">
                <PlusCircle className="mr-2 h-4 w-4" /> New
              </Button>
              <Button variant="outline" onClick={() => setImportDialogOpen(true)} className="bg-white h-8 px-3 rounded-xl border-slate-200" title="Import CSV"><Upload className="h-3.5 w-3.5 text-slate-400" /></Button>
              <Button variant="outline" onClick={handleExport} className="bg-white h-8 px-3 rounded-xl border-slate-200" title="Export CSV"><Download className="h-3.5 w-3.5 text-slate-400" /></Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-1">
          <Card className="rounded-xl border-none shadow-sm bg-white p-1 px-3 flex items-center gap-2.5">
            <div className="size-6 bg-primary/5 rounded-lg flex items-center justify-center"><Archive className="h-3.5 w-3.5 text-primary" /></div>
            <div className="flex-1"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Total Assets</p><h3 className="text-sm font-bold text-slate-900">{parts.length}</h3></div>
          </Card>
          <Card className="rounded-xl border-none shadow-sm bg-white p-1 px-3 flex items-center gap-2.5">
            <div className="size-6 bg-success/5 rounded-lg flex items-center justify-center"><CheckCircle2 className="h-3.5 w-3.5 text-success" /></div>
            <div className="flex-1"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Available</p><h3 className="text-sm font-bold text-success">{parts.filter(p => !p.owner).length}</h3></div>
          </Card>
          <Card className="rounded-xl border-none shadow-sm bg-white p-1 px-3 flex items-center gap-2.5">
            <div className="size-6 bg-primary/5 rounded-lg flex items-center justify-center"><User className="h-3.5 w-3.5 text-primary" /></div>
            <div className="flex-1"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Deployments</p><h3 className="text-sm font-bold text-primary">{parts.filter(p => !!p.owner).length}</h3></div>
          </Card>
        </div>

        <div className="flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
            <div className="relative flex-1 w-full flex items-center px-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input 
                  placeholder="Search by tag, name, serial or locations..." 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-10 pr-24 h-8 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-[10px] w-full" 
                />
                <div className="absolute right-2 flex items-center gap-1">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="h-8 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-primary">
                        <Columns className="mr-1 h-3 w-3 text-primary" /> Layout
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="h-96 w-64 p-2 rounded-2xl shadow-xl border-none">
                      <ScrollArea className="h-full">
                        <div className="px-3 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 mb-2">Visible Columns</div>
                        {columns.map(col => (
                          <DropdownMenuCheckboxItem 
                            key={col.id} 
                            checked={col.visible} 
                            onCheckedChange={(v) => handleColumnVisibilityChange(col.id, v)} 
                            onSelect={(e) => e.preventDefault()}
                            className="rounded-xl text-xs font-medium py-2.5"
                          >
                            {col.label}
                          </DropdownMenuCheckboxItem>
                        ))}
                      </ScrollArea>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="h-8 px-2 rounded-lg bg-white/50 border-none shadow-sm min-w-[80px] justify-between text-[10px] font-bold uppercase tracking-widest text-primary">
                        <div className="flex items-center">
                          <List className="h-3 w-3 mr-1 text-primary" />
                          <span className="truncate">
                            {selectedViewId === 'default' ? 'Default View' : 
                             selectedViewId === 'custom' ? 'Custom View' : 
                             savedViews.find(v => v.id === selectedViewId)?.name || 'View'}
                          </span>
                        </div>
                        <ChevronDown className="h-2.5 w-2.5 opacity-50 ml-1" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-[240px] p-2 rounded-2xl shadow-xl border-none">
                      <DropdownMenuItem onClick={() => handleApplyView('default')} className="rounded-xl text-xs py-2.5 font-semibold">
                        Restore Default View
                      </DropdownMenuItem>
                      {selectedViewId === 'custom' && (
                        <DropdownMenuItem disabled className="text-[10px] italic text-muted-foreground px-3 py-1">
                          Unsaved Custom View
                        </DropdownMenuItem>
                      )}
                      {savedViews.length > 0 && <DropdownMenuSeparator className="bg-slate-50" />}
                      {savedViews.map(view => (
                        <div key={view.id} className="flex items-center justify-between group px-1 py-0.5">
                          <DropdownMenuItem 
                            onClick={() => handleApplyView(view.id)} 
                            className="flex-1 rounded-xl text-xs py-2.5 font-semibold"
                          >
                            {view.name}
                          </DropdownMenuItem>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive/5 rounded-lg"
                            onClick={(e) => { e.stopPropagation(); handleDeleteView(e, view.id); }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                      <DropdownMenuSeparator className="bg-slate-50" />
                      <DropdownMenuItem onClick={() => setSaveViewDialogOpen(true)} className="rounded-xl text-xs py-3 text-primary font-bold">
                        <Save className="h-4 w-4 mr-2" /> Save Current View
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto px-1">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn(
                    "h-8 px-3 rounded-xl bg-white border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 flex-1 lg:flex-none",
                    (selectedCategories.length > 0 || selectedGroups.length > 0 || selectedProjects.length > 0) && "text-primary bg-primary/5"
                  )}>
                    <FilterIcon className="mr-1.5 h-3.5 w-3.5 text-primary" /> Filter
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-0 border-none shadow-2xl rounded-[2rem] overflow-hidden" align="end">
                  <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="font-bold text-sm text-slate-900">Refine Results</h3>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => { setSelectedCategories([]); setSelectedGroups([]); setSelectedProjects([]); }}
                      className="h-7 px-2 text-[10px] font-bold text-primary hover:bg-primary/5 rounded-lg"
                    >
                      <FilterX className="h-3 w-3 mr-1.5" /> Reset
                    </Button>
                  </div>
                  <div className="p-6 space-y-6">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Allocated Project</Label>
                      <Select value={selectedProjects[0] || 'all'} onValueChange={(v) => setSelectedProjects(v === 'all' ? [] : [v])}>
                        <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl font-bold px-4 text-xs">
                          <SelectValue placeholder="All Projects" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                          <SelectItem value="all" className="text-xs">All Projects</SelectItem>
                          {allProjects.map(p => <SelectItem key={p.id} value={p.id} className="text-xs">{p.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Category</Label>
                      <Select value={selectedCategories[0] || 'all'} onValueChange={(v) => setSelectedCategories(v === 'all' ? [] : [v])}>
                        <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl font-bold px-4 text-xs">
                          <SelectValue placeholder="All Categories" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                          <SelectItem value="all" className="text-xs">All Categories</SelectItem>
                          {allCategories.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Hardware Group</Label>
                      <Select value={selectedGroups[0] || 'all'} onValueChange={(v) => setSelectedGroups(v === 'all' ? [] : [v])}>
                        <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl font-bold px-4 text-xs">
                          <SelectValue placeholder="All Groups" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                          <SelectItem value="all" className="text-xs">All Groups</SelectItem>
                          {allGroups.map(g => <SelectItem key={g.id} value={g.id} className="text-xs">{g.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              <div className="flex items-center gap-1.5 bg-white/50 p-1 rounded-xl border border-slate-200/50 flex-1 lg:flex-none">
                <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as any)} className="w-full">
                  <TabsList className="bg-transparent h-8 p-0 gap-1 w-full">
                    <TabsTrigger value="list" className="rounded-lg h-7 px-2.5 flex-1 data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] font-bold uppercase tracking-widest">
                      <List className="h-3 w-3 mr-1.5" /> List
                    </TabsTrigger>
                    <TabsTrigger value="grid" className="rounded-lg h-7 px-2.5 flex-1 data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] font-bold uppercase tracking-widest">
                      <LayoutGrid className="h-3 w-3 mr-1.5" /> Grid
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </div>
        </div>

        {viewMode === 'list' ? (
          <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
              <div className="overflow-x-auto">
                <Table className="table-fixed w-full">
                  <TableHeader className="bg-slate-50/50">
                    <TableRow className="hover:bg-transparent border-b border-slate-100">
                      <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                        {visibleColumns.map((column) => (
                          <SortableHeader 
                            key={column.id} 
                            id={column.id} 
                            label={column.label} 
                            onSort={handleSort} 
                            sortable={column.sortable} 
                            width={columnWidths[column.id] || 150}
                            onResize={handleResize}
                          />
                        ))}
                      </SortableContext>
                      <TableHead className="text-right pr-10 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 w-[100px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAndSortedParts.length > 0 ? (
                      paginatedParts.map((part) => (
                        <TableRow key={part.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-24">
                          {visibleColumns.map(column => (
                            <TableCell key={column.id} className="py-4 align-middle border-none">
                              {renderCellContent(part, column.id)}
                            </TableCell>
                          ))}
                          <TableCell className="text-right pr-10 py-4 align-middle">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                              <Button variant="ghost" size="icon" onClick={() => openEditDialog(part)} className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-sm transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(part)} className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/10 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow><TableCell colSpan={visibleColumns.length + 1} className="h-64 text-center text-muted-foreground italic">No assets found matching current criteria.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </DndContext>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredAndSortedParts.length > 0 ? (
              paginatedParts.map((part) => {
                return (
                  <Card key={part.id} className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden group hover:shadow-xl transition-all duration-500 hover:-translate-y-1 flex flex-col">
                    <div className="p-4 pb-3 flex justify-between items-start border-b border-slate-50">
                      <div className="size-12 rounded-2xl border bg-white shadow-sm flex items-center justify-center overflow-hidden shrink-0 group-hover:scale-110 transition-transform duration-500">
                        {part.image_url ? (
                          <img src={part.image_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Package className="h-6 w-6 text-slate-200" />
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <Badge 
                          variant={part.status === 'Disposed' ? 'destructive' : part.owner ? 'default' : 'success'} 
                          className="text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 border-none shadow-sm"
                        >
                          {part.status === 'Disposed' ? 'Disposed' : part.owner ? 'Deployed' : (part.status || 'Ready')}
                        </Badge>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg opacity-40 hover:opacity-100">
                              <MoreVertical className="h-3.5 w-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-xl border-none shadow-2xl w-40 p-1.5">
                            <DropdownMenuItem onClick={() => openEditDialog(part)} className="rounded-lg text-xs py-2"><Edit className="h-3.5 w-3.5 mr-2" />Edit Record</DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-slate-50" />
                            <DropdownMenuItem onClick={() => openDeleteDialog(part)} className="rounded-lg text-xs py-2 text-destructive hover:bg-destructive/5"><Trash2 className="h-3.5 w-3.5 mr-2" />Delete Asset</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                    
                    <CardContent className="p-4 space-y-4 flex-1 flex flex-col">
                      <div className="space-y-1">
                        <h3 className="font-bold text-slate-900 leading-tight group-hover:text-primary transition-colors line-clamp-1 text-sm text-center">
                          <Link href={`/asset/${part.id}`}>{part.item_name}</Link>
                        </h3>
                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider text-center">{part.groups?.name || 'General Asset'}</p>
                      </div>

                      <div className="space-y-2 bg-slate-50/50 p-3 rounded-xl border border-slate-100/50">
                        <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-widest text-slate-400">
                          <span className="flex items-center gap-1"><Hash className="h-2.5 w-2.5" /> Tag</span>
                          <span className="text-slate-900 font-mono">{part.item_code}</span>
                        </div>
                        <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-widest text-slate-400">
                          <span className="flex items-center gap-1"><User className="h-2.5 w-2.5" /> Owner</span>
                          <span className="text-slate-900 truncate max-w-[100px]">{part.owner || '—'}</span>
                        </div>
                      </div>

                      <div className="pt-1 mt-auto">
                        {part.status === 'Disposed' ? (
                          <Button 
                            disabled
                            variant="outline"
                            className="w-full h-9 rounded-xl border-slate-100 bg-slate-50 text-slate-300 font-bold text-[9px] uppercase tracking-widest shadow-none"
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-1.5 opacity-40" /> Asset Retired
                          </Button>
                        ) : part.owner ? (
                          <Button 
                            variant="outline"
                            className="w-full h-9 rounded-xl border-blue-200 bg-blue-50/50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 font-bold text-[9px] uppercase tracking-widest shadow-sm active:scale-95 transition-all"
                            onClick={() => openCheckinDialog(part)}
                          >
                            <ArrowDownLeft className="h-3.5 w-3.5 mr-1.5" /> Return Asset
                          </Button>
                        ) : (
                          <Button 
                            className="w-full h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[9px] uppercase tracking-widest shadow-lg active:scale-95 transition-all"
                            onClick={() => openCheckoutDialog(part)}
                          >
                            <ArrowUpRight className="h-3.5 w-3.5 mr-1.5" /> Deploy Asset
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            ) : (
              <div className="col-span-full h-64 flex flex-col items-center justify-center bg-white/50 rounded-[2.5rem] border border-dashed border-slate-200">
                <Package className="h-10 w-10 text-slate-200 mb-2" />
                <p className="text-sm font-medium text-slate-400">No assets matching current filters.</p>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2 px-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Inventory Scope</span>
              <span className="font-bold text-slate-900 text-center">{filteredAndSortedParts.length} Records</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Rows:</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[60px] h-8 bg-white border-none shadow-sm rounded-xl font-bold text-[10px]"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 20, 50, 100].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest" suppressHydrationWarning>Previous</Button>
            <div className="h-8 px-4 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-[10px] tracking-widest shadow-inner">
              Page {page} of {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest" suppressHydrationWarning>Next &gt;</Button>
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
              placeholder="e.g. IT Audit Workspace" 
              value={newViewName} 
              onChange={(e) => setNewViewName(e.target.value)} 
              className="h-12 rounded-xl bg-slate-50 border-slate-100"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setSaveViewDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase tracking-widest">Cancel</Button>
            <Button onClick={handleSaveView} disabled={!newViewName.trim()} className="rounded-xl px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest h-12 shadow-lg">Save View</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
            <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
              <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">New Asset</DialogTitle></DialogHeader>
            </div>
            <div className="p-8 overflow-y-auto flex-1">
              <CreatePartForm onPartCreated={handleActionComplete} tableName="asset_parts" />
            </div>
          </DialogContent>
      </Dialog>

      <Dialog open={isMultiScannerOpen} onOpenChange={stopMultiScan}>
        <DialogContent className="max-w-3xl rounded-[2.5rem] border-none shadow-2xl p-8 space-y-8">
          <div className="text-center space-y-2">
            <div className="size-16 rounded-[2rem] bg-primary/10 flex items-center justify-center mx-auto mb-4 text-primary animate-pulse"><ScanLine className="h-8 w-8" /></div>
            <DialogTitle className="text-2xl font-serif font-bold text-slate-900">High-Precision Scanner</DialogTitle>
          </div>
          <div className="relative aspect-video rounded-[2.5rem] overflow-hidden bg-slate-900 border-8 border-slate-50 shadow-2xl">
            <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
            <div className="absolute inset-0 pointer-events-none p-12 border-4 border-primary/20 rounded-[2rem]">
                <div className="w-full h-full relative border-2 border-white/10 rounded-2xl overflow-hidden">
                    <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-primary/40 animate-bounce shadow-[0_0_20px_rgba(59,130,246,0.5)]" />
                </div>
            </div>
            <div className="absolute bottom-6 right-6 z-30">
              <div className="size-14 rounded-full bg-primary text-white flex items-center justify-center text-xl font-bold shadow-2xl border-4 border-white animate-in zoom-in duration-300" key={scannedCodes.size}>
                {scannedCodes.size}
              </div>
            </div>
          </div>
          <div className="flex justify-center gap-3">
            <Button variant="outline" onClick={stopMultiScan} className="rounded-xl h-14 px-8 font-bold text-xs uppercase tracking-widest text-slate-600 border-slate-200">Cancel</Button>
            <Button onClick={handleDoneScanning} disabled={scannedCodes.size === 0} className="rounded-xl h-14 px-10 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-xl active:scale-95 transition-all">
              Analyze {scannedCodes.size} Items <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ImportDialog isOpen={isImportDialogOpen} onOpenChange={setImportDialogOpen} onImported={handleActionComplete} tableName="asset_parts" templateFileName="template.csv" columns={visibleColumns} />

      {selectedPart && (
        <>
          <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">Edit Asset</DialogTitle></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <EditPartForm part={selectedPart} onPartUpdated={handleActionComplete} tableName="asset_parts" />
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isCheckoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">Deploy Asset</DialogTitle></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <CheckoutForm part={selectedPart} onCheckout={handleActionComplete} tableName="asset_parts" />
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isCheckinDialogOpen} onOpenChange={setCheckinOpen}>
            <DialogContent className="max-w-3xl max-h-[90vh] rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-2xl font-serif font-bold text-slate-900">Return Asset</DialogTitle></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <CheckinForm part={selectedPart} onCheckin={handleActionComplete} tableName="asset_parts" />
              </div>
            </DialogContent>
          </Dialog>

          <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
              <AlertDialogHeader className="space-y-4">
                <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0"><Trash2 className="h-8 w-8 text-destructive" /></div>
                <div className="space-y-2">
                  <AlertDialogTitle className="text-2xl font-bold text-slate-900">Delete Asset?</AlertDialogTitle>
                  <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">This will remove <strong>"{selectedPart.item_name}"</strong> from the database. This action is final.</AlertDialogDescription>
                </div>
              </AlertDialogHeader>
              <AlertDialogFooter className="mt-10 gap-3">
                <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg shadow-destructive/20">Confirm Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </AppLayout>
  );
}

export default function AssetPage() {
    return (
        <Suspense fallback={<AssetSkeleton />}>
            <AssetPageContent />
        </Suspense>
    );
}

function renderCellContent(part: SparePart, columnId: string, openCheckinDialog: any, openCheckoutDialog: any) {
    switch (columnId) {
      case 'image_url': return <Link href={`/asset/${part.id}`} className="flex justify-center"><div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden transition-all hover:scale-105 shadow-sm"><img src={part.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" /></div></Link>;
      case 'item_code': return <Link href={`/asset/${part.id}`} className="font-bold text-foreground hover:text-primary transition-colors font-mono text-[10px] block text-center truncate">{part.item_code || 'N/A'}</Link>;
      case 'item_name': return <span className="font-bold text-[11px] block text-center whitespace-normal break-words leading-tight px-2">{part.item_name || 'N/A'}</span>;
      case 'category_name': return <span className="text-[10px] font-medium text-muted-foreground block text-center">{part.groups?.categories?.name || 'N/A'}</span>;
      case 'group_name': return <span className="text-[10px] block text-center truncate px-2">{part.groups?.name || '—'}</span>;
      case 'type_name': return <span className="text-[10px] block text-center truncate px-2">{part.types?.name || '—'}</span>;
      case 'project_name': return <span className="text-[10px] block text-center truncate px-2">{part.projects?.name || '—'}</span>;
      case 'floor_name': return <span className="text-[10px] block text-center truncate px-2">{part.floors?.name || '—'}</span>;
      case 'useful_life': return <span className="text-[10px] block text-center px-2">{part.useful_life || part.groups?.useful_life || '—'}</span>;
      case 'status': {
        const { owner, status } = part;
        if (owner) return <div className="flex justify-center"><Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary text-[9px] font-bold uppercase rounded-md py-0.5">Deployed</Badge></div>;
        if (status === 'Disposed') return <div className="flex justify-center"><Badge variant="outline" className="text-[9px] font-bold uppercase rounded-md py-0.5 bg-destructive/5 text-destructive border-destructive/20">Disposed</Badge></div>;
        return <div className="flex justify-center"><Badge variant="outline" className="text-[9px] font-bold uppercase rounded-md py-0.5 bg-success/5 text-success border-success/20">{status || 'Ready'}</Badge></div>;
      }
      case 'checkout_in': {
        if (part.status === 'Disposed') return <div className="flex justify-center"><span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter italic">Retired</span></div>;
        return (
          <div className="flex justify-center gap-1">
            {part.owner ? (
              <Button variant="outline" size="sm" onClick={() => openCheckinDialog(part)} className="h-7 px-2 rounded-lg border-blue-200 bg-blue-50/50 text-blue-600 font-bold text-[9px] uppercase tracking-tighter">In</Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => openCheckoutDialog(part)} className="h-7 px-2 rounded-lg border-green-200 bg-green-50/50 text-green-600 font-bold text-[9px] uppercase tracking-tighter">Out</Button>
            )}
          </div>
        );
      }
      case 'purchase_value': return <span className="font-mono text-[10px] block text-center">{part.purchase_value !== null ? formatCurrency(part.purchase_value, part.original_currency) : 'N/A'}</span>;
      case 'equivalent_in_usd': return <span className="font-mono text-[10px] font-bold text-foreground block text-center">{part.equivalent_in_usd !== null ? formatCurrency(part.equivalent_in_usd, 'USD') : 'N/A'}</span>;
      case 'owner': return <span className="text-[10px] font-bold text-primary block text-center truncate px-2">{part.owner || '—'}</span>;
      case 'location_name': return <span className="text-[10px] font-medium flex items-center justify-center gap-1 truncate px-2"><MapPin className="h-3 w-3 text-muted-foreground" /> {part.locations?.name || 'N/A'}</span>;
      case 'department_name': return <span className="text-[10px] font-medium text-slate-600 block text-center truncate px-2">{part.departments?.name || '—'}</span>;
      case 'color_name': return <span className="text-[10px] font-medium text-slate-600 block text-center truncate px-2">{(part as any).colors?.name || '—'}</span>;
      default: return <span className="text-[10px] block text-center whitespace-normal break-words px-2 leading-tight">{(part as any)[columnId] || '—'}</span>;
    }
}