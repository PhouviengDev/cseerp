
'use client';

import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, Project, Category, Group, Type, Color, Floor, Department } from '@/types';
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
  Edit, 
  Trash2, 
  PlusCircle, 
  Upload, 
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
  CheckCircle2,
  Filter as FilterIcon,
  Layers,
  ShieldCheck,
  Briefcase,
  ChevronRight,
  LayoutGrid,
  MoreVertical,
  ArrowUpRight,
  Package,
  ArrowDownLeft,
  Check,
  ChevronsUpDown,
  Hash,
  FilterX,
  ExternalLink,
  ScanLine,
  RotateCcw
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';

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
  onResize: (id: string, width: number) => void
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

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const currentDelta = moveEvent.pageX - startX;
      onResize(id, startWidth + currentDelta);
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  return (
    <TableHead ref={setNodeRef} style={style} {...attributes} className="py-4 px-2 bg-slate-50/50 group/header relative border-r border-transparent last:border-r-0 align-middle">
        <div className="relative flex items-center justify-center w-full">
            <span {...listeners} className="absolute left-0 cursor-grab p-1 opacity-0 group-hover/header:opacity-100 transition-opacity">
                <GripVertical className="h-3.5 w-3.5 text-slate-400" />
            </span>
            {sortable ? (
                <button 
                  onClick={() => onSort(id)} 
                  className="flex items-center justify-center w-full px-6 transition-colors focus:outline-none group/btn"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 group-hover/btn:text-slate-900 text-center whitespace-normal break-words">{label}</span>
                  <ArrowUpDown className="absolute right-0 h-3 w-3 opacity-30 group-hover/btn:opacity-100 transition-opacity" />
                </button>
            ) : (
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 text-center whitespace-normal break-words px-2">{label}</span>
            )}
        </div>
        <div
          onMouseDown={handleMouseDown}
          className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-primary/50 z-20 bg-transparent group-hover/header:bg-slate-200 transition-colors"
        />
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
    { id: 'color_id', label: 'Color', visible: true, sortable: true },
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
    { id: 'department_id', label: 'Department', visible: true, sortable: true },
    { id: 'condition', label: 'Condition', visible: true, sortable: true },
    { id: 'owner', label: 'Owner', visible: true, sortable: true },
  ];

const COLUMN_STORAGE_KEY = 'assetColumnsOrder_v3';
const COLUMN_TEMPLATES_KEY = 'assetColumnTemplates_v2';
const VIEW_MODE_KEY = 'assetViewMode_v1';

type ColumnTemplate = {
  id: string;
  name: string;
  columns: { id: string; visible: boolean }[];
};

export default function AssetPage() {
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
  
  // Column Width Management
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(() => {
    const widths: Record<string, number> = {};
    initialColumns.forEach(col => {
      let w = 150;
      if (col.id === 'image_url') w = 80;
      if (col.id === 'item_code') w = 120;
      if (col.id === 'item_name') w = 250;
      if (col.id === 'status') w = 180;
      if (col.id === 'checkout_in') w = 120;
      widths[col.id] = w;
    });
    return widths;
  });

  const handleResize = useCallback((id: string, newWidth: number) => {
    setColumnWidths(prev => ({
      ...prev,
      [id]: Math.max(60, newWidth)
    }));
  }, []);

  // Multi-select filter states
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [optionsSearchQuery, setOptionsSearchQuery] = useState('');

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const router = useRouter();
  const { toast } = useToast();

  const [columns, setColumns] = useState(initialColumns);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  const [savedReports, setSavedReports] = useState<any[]>([]);
  const [isSaveTemplateDialogOpen, setSaveTemplateDialogOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('default');

  // Multi-scan state
  const [isMultiScannerOpen, setIsMultiScannerOpen] = useState(false);
  const [scannedCodes, setScannedCodes] = useState<Set<string>>(new Set());
  const videoRef = useRef<HTMLVideoElement>(null);
  const codeReader = useRef(new BrowserMultiFormatReader());
  const controlsRef = useRef<IScannerControls | null>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);

  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

  useEffect(() => {
    setMounted(true);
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

      const savedTmpl = localStorage.getItem(COLUMN_TEMPLATES_KEY);
      if (savedTmpl) {
        setSavedReports(JSON.parse(savedTmpl));
      }

      const savedViewMode = localStorage.getItem(VIEW_MODE_KEY);
      if (savedViewMode === 'grid' || savedViewMode === 'list') {
        setViewMode(savedViewMode);
      }
    } catch (e) {
      console.error("Failed to load columns config from localStorage", e);
    }
    setIsInitialLoad(false);
  }, []);

  useEffect(() => {
    if (!isInitialLoad && mounted) {
      try {
        localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(columns.map(({ id, visible }) => ({ id, visible }))));
        localStorage.setItem(VIEW_MODE_KEY, viewMode);
      } catch(e) {
        console.error("Failed to save columns config", e);
      }
    }
  }, [columns, viewMode, isInitialLoad, mounted]);

  const handleSaveTemplate = () => {
    if (!newTemplateName.trim()) return;
    const newTemplate: ColumnTemplate = {
      id: crypto.randomUUID(),
      name: newTemplateName.trim(),
      columns: columns.map(c => ({ id: c.id, visible: c.visible }))
    };
    const updated = [...savedReports, newTemplate];
    setSavedReports(updated);
    localStorage.setItem(COLUMN_TEMPLATES_KEY, JSON.stringify(updated));
    setNewTemplateName('');
    setSaveTemplateDialogOpen(false);
    setSelectedTemplateId(newTemplate.id);
    toast({ title: 'Template Saved', description: `"${newTemplateName}" has been created.` });
  };

  const handleApplyTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    if (templateId === 'default') {
      setColumns(initialColumns);
      toast({ title: 'Default View Applied' });
      return;
    }
    const template = savedReports.find(t => t.id === templateId);
    if (template) {
      const templateVisibilityMap = new Map(template.columns.map(c => [c.id, c.visible]));
      setColumns(prev => prev.map(c => ({
        ...c,
        visible: templateVisibilityMap.has(c.id) ? templateVisibilityMap.get(c.id)! : c.visible
      })));
      toast({ title: 'Template Applied', description: `Applied "${template.name}" view.` });
    }
  };

  const handleDeleteTemplate = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = savedReports.filter(t => t.id !== id);
    setSavedReports(updated);
    localStorage.setItem(COLUMN_TEMPLATES_KEY, JSON.stringify(updated));
    if (selectedTemplateId === id) setSelectedTemplateId('default');
    toast({ title: 'Template Deleted' });
  };

  const handleColumnVisibilityChange = (columnId: string, checked: boolean) => {
    setColumns(prev => prev.map(col => col.id === columnId ? { ...col, visible: checked } : col));
    setSelectedTemplateId('custom');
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
      setSelectedTemplateId('custom');
    }
  };

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  const [sortColumn, setSortColumn] = useState<string | null>('created_at');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const getPartStatus = (part: SparePart): string => {
    if (part.owner) return 'Deployed';
    if (part.status) return part.status;
    return 'Ready to Deploy';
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
          stocks (name, code),
          types (name),
          departments (name),
          colors (name),
          projects(name),
          uom (name),
          floors(name)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setAllParts(data);
    } catch (error) {
      toast({
        title: 'Error fetching parts',
        description: (error as Error).message,
        variant: 'destructive',
      });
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

  const fetchProjects = async () => {
    try {
      const { data, error } = await supabase.from('projects').select('*').order('name', { ascending: true });
      if (error) throw error;
      setAllProjects(data || []);
    } catch (error) {
      toast({ title: 'Error fetching projects', description: (error as Error).message, variant: 'destructive' });
    }
  }

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase.from('categories').select('*').order('name', { ascending: true });
      if (error) throw error;
      setAllCategories(data || []);
    } catch (error) {
      toast({ title: 'Error fetching categories', description: (error as Error).message, variant: 'destructive' });
    }
  }

  const fetchGroups = async () => {
    try {
      const { data, error } = await supabase.from('groups').select('*').order('name', { ascending: true });
      if (error) throw error;
      setAllGroups(data || []);
    } catch (error) {
      toast({ title: 'Error fetching groups', description: (error as Error).message, variant: 'destructive' });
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
        fetchLocations(),
        fetchProjects(),
        fetchCategories(),
        fetchGroups(),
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
  
  const handleCheckout = () => {
    fetchParts();
    setCheckoutDialogOpen(false);
    setSelectedPart(null);
  }
  
  const handleCheckin = () => {
    fetchParts();
    setCheckinOpen(false);
    setSelectedPart(null);
  };
  
  const handlePartsImported = () => {
    fetchParts();
    setImportDialogOpen(false);
  };
  
  const handleExport = () => {
    if (filteredAndSortedParts.length === 0) {
      toast({ title: 'No data to export', description: 'There are no assets matching the current filters.' });
      return;
    }
    
    const columnsToExport = visibleColumns.filter(c => c.id !== 'checkout_in');
    const headers = columnsToExport.map(col => col.label);

    const csvData = filteredAndSortedParts.map(part => {
      const row: { [key: string]: any } = {};
      columnsToExport.forEach(col => {
        let value: any;
         switch(col.id) {
            case 'image_url': value = part.image_url || ''; break;
            case 'category_name': value = part.groups?.categories?.name; break;
            case 'group_name': value = part.groups?.name; break;
            case 'type_name': value = part.types?.name; break;
            case 'color_id': value = (part as any).colors?.name; break;
            case 'department_id': value = part.departments?.name; break;
            case 'location_name': value = part.locations?.name; break;
            case 'stock_name': value = part.stocks ? `${part.stocks.name} (${part.stocks.code})` : ''; break;
            case 'project_name': value = part.projects?.name; break;
            case 'floor_name': value = part.floors?.name; break;
            case 'status': value = getPartStatus(part); break;
            case 'purchase_value': value = part.purchase_value ? formatCurrency(part.purchase_value, part.original_currency) : ''; break;
            case 'exchange_rate': value = part.exchange_rate ? part.exchange_rate.toLocaleString('en-US') : ''; break;
            case 'equivalent_in_usd': value = part.equivalent_in_usd ? formatCurrency(part.equivalent_in_usd, 'USD') : ''; break;
            case 'purchase_date': value = part.purchase_date ? new Date(part.purchase_date).toLocaleDateString() : ''; break;
            case 'receive_date': value = part.receive_date ? new Date(part.receive_date).toLocaleDateString() : ''; break;
            case 'warranty_period': value = part.warranty_period ? `${part.warranty_period} Months` : ''; break;
            case 'warranty_expiry': value = part.warranty_expiry ? new Date(part.warranty_expiry).toLocaleDateString() : ''; break;
            case 'useful_life': {
              const life = part.useful_life || part.groups?.useful_life;
              if (life) {
                value = `${life} Years`;
              } else {
                value = 'N/A';
              }
              break;
            }
            case 'license_plate': value = part.license_plate; break;
            case 'engine_no': value = part.engine_no; break;
            case 'vin': value = part.vin; break;
            case 'brand': value = part.brand; break;
            case 'vehicle_model': value = part.vehicle_model; break;
            case 'year': value = part.year; break;
            case 'mileage': value = part.mileage ? `${part.mileage.toLocaleString()} km` : ''; break;
            default: value = (part as any)[col.id];
        }
        row[col.label] = value ?? '';
      });
      return row;
    });

    const csv = Papa.unparse({
      fields: headers,
      data: csvData
    });

    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', 'asset_parts_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful', description: `${filteredAndSortedParts.length} asset parts have been exported.` });
  };

  const openEditDialog = (part: SparePart) => {
    setSelectedPart(part);
    setEditDialogOpen(true);
  };

  const openDeleteDialog = (part: SparePart) => {
    setSelectedPart(part);
    setDeleteDialogOpen(true);
  };
  
  const openCheckoutDialog = (part: SparePart) => {
    setSelectedPart(part);
    setCheckoutDialogOpen(true);
  };

  const openCheckinDialog = (part: SparePart) => {
    setSelectedPart(part);
    setCheckinOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedPart) return;

    try {
      const { error } = await supabase
        .from('asset_parts')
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
        part.item_name?.toLowerCase().includes(query) ||
        part.types?.name?.toLowerCase().includes(query) ||
        part.owner?.toLowerCase().includes(query) ||
        part.departments?.name?.toLowerCase().includes(query) ||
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
        let aValue: any;
        let bValue: any;

        const getNestedValue = (part: SparePart, column: string) => {
          switch(column) {
            case 'category_name': return part.groups?.categories?.name;
            case 'group_name': return part.groups?.name;
            case 'location_name': return part.locations?.name;
            case 'stock_name': return part.stocks ? `${part.stocks.name} (${part.stocks.code})` : 'N/A';
            case 'type_name': return part.types?.name;
            case 'uom_name': return part.uom?.name;
            case 'color_id': return (part as any).colors?.name;
            case 'department_id': return part.departments?.name;
            case 'project_name': return part.projects?.name;
            case 'floor_name': return part.floors?.name;
            case 'status': return getPartStatus(part);
            case 'useful_life': return part.useful_life || part.groups?.useful_life || 0;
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
        
        if (['record_date', 'created_at', 'purchase_date', 'receive_date', 'expire_date', 'warranty_expiry'].includes(sortColumn)) {
            const dateA = aValue ? new Date(aValue).getTime() : 0;
            const dateB = bValue ? new Date(bValue).getTime() : 0;
            return sortDirection === 'asc' ? dateA - dateB : dateB - dateA;
        }

        return 0;
      });
    }

    return filtered;
  }, [parts, searchQuery, selectedProjects, selectedCategories, selectedGroups, sortColumn, sortDirection]);
  
  const activeFilterCount = selectedProjects.length + selectedCategories.length + selectedGroups.length;

  const filterOptions = useMemo(() => {
    const search = optionsSearchQuery.toLowerCase();
    return {
      projects: allProjects
        .filter(p => p.name.toLowerCase().includes(search))
        .map(p => ({ label: p.name, value: p.id })),
      categories: allCategories
        .filter(c => c.name.toLowerCase().includes(search) || allGroups.some(g => g.category_id === c.id && g.name.toLowerCase().includes(search)))
        .map(c => ({ label: c.name, value: c.id })),
      groups: allGroups
        .filter(g => g.name.toLowerCase().includes(search))
        .map(g => ({ label: g.name, value: g.id, category_id: g.category_id })),
    };
  }, [allProjects, allCategories, allGroups, optionsSearchQuery]);

  const paginatedParts = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAndSortedParts.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAndSortedParts, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedParts.length / rowsPerPage);
  
  const renderCellContent = (part: SparePart, columnId: string) => {
    switch (columnId) {
      case 'image_url': return <Link href={`/asset/${part.id}`} className="flex justify-center"><div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden transition-all hover:scale-105 shadow-sm"><img src={part.image_url || 'https://placehold.co/100'} alt={part.item_name} className="h-full w-full object-cover" /></div></Link>;
      case 'item_code': return <Link href={`/asset/${part.id}`} className="font-bold text-foreground hover:text-primary transition-colors font-mono text-xs block text-center break-words">{part.item_code || 'N/A'}</Link>;
      case 'item_name': return <span className="font-semibold text-sm block text-center break-words">{part.item_name || 'N/A'}</span>;
      case 'category_name': return <span className="text-xs font-medium text-muted-foreground block text-center break-words">{part.groups?.categories?.name || 'N/A'}</span>;
      case 'group_name': return <span className="text-xs font-medium text-muted-foreground block text-center break-words">{part.groups?.name || 'N/A'}</span>;
      case 'type_name': return <div className="flex justify-center"><Badge variant="outline" className="text-[10px] uppercase font-bold tracking-tight bg-muted/30">{part.types?.name || 'N/A'}</Badge></div>;
      case 'color_id': return <span className="text-xs block text-center">{ (part as any).colors?.name || 'N/A' }</span>;
      case 'department_id': return <span className="text-xs block text-center">{part.departments?.name || 'N/A'}</span>;
      case 'owner': return <span className="text-xs font-medium text-primary block text-center break-words">{part.owner || 'N/A'}</span>;
      case 'location_details': return <span className="text-xs italic text-muted-foreground block text-center mx-auto break-words">{part.location_details || 'N/A'}</span>;
      case 'location_name': return <span className="text-xs font-medium flex items-center justify-center gap-1"><MapPin className="h-3 w-3 text-muted-foreground" /> {part.locations?.name || 'N/A'}</span>;
      case 'stock_name': return <span className="text-xs block text-center">{part.stocks ? `${part.stocks.name} (${part.stocks.code})` : 'N/A'}</span>;
      case 'exchange_rate': return <span className="font-mono text-xs block text-center">{(part.exchange_rate !== null && part.exchange_rate !== undefined) ? part.exchange_rate.toLocaleString('en-US') : 'N/A'}</span>;
      case 'equivalent_in_usd': return <span className="font-mono text-xs font-bold text-foreground block text-center">{part.equivalent_in_usd !== null ? formatCurrency(part.equivalent_in_usd, 'USD') : 'N/A'}</span>;
      case 'purchase_value': return <span className="font-mono text-xs block text-center">{part.purchase_value !== null ? formatCurrency(part.purchase_value, part.original_currency) : 'N/A'}</span>;
      case 'purchase_date': return <span className="text-xs text-muted-foreground block text-center">{part.purchase_date ? format(new Date(part.purchase_date), 'MMM d, yyyy') : 'N/A'}</span>;
      case 'receive_date': return <span className="text-xs text-muted-foreground block text-center">{part.receive_date ? format(new Date(part.receive_date), 'MMM d, yyyy') : 'N/A'}</span>;
      case 'useful_life': return <span className="text-xs font-bold block text-center">{part.useful_life || part.groups?.useful_life ? `${part.useful_life || part.groups?.useful_life} Yrs` : 'N/A'}</span>;
      case 'serial_number': return <span className="font-mono text-xs text-muted-foreground block text-center break-words">{part.serial_number || 'N/A'}</span>;
      case 'warranty_expiry': return <span className="text-xs font-medium block text-center">{part.warranty_expiry ? format(new Date(part.warranty_expiry), 'MMM d, yyyy') : 'N/A'}</span>;
      case 'project_name': return <span className="text-xs font-bold text-muted-foreground uppercase block text-center break-words">{part.projects?.name || 'N/A'}</span>;
      case 'floor_name': return <span className="text-xs block text-center">{part.floors?.name || 'N/A'}</span>;
      case 'checkout_in': {
        if (part.owner) {
          return (
            <div className="flex justify-center">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => openCheckinDialog(part)}
                className="h-8 px-3 rounded-full border-blue-200 bg-blue-50/50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 font-bold text-[10px] transition-all active:scale-95 shadow-sm"
              >
                Check in
              </Button>
            </div>
          );
        }
        const isNotDeployable = ['Being Repaired', 'Broken', 'Lost or Stolen', 'Disposed'].includes(part.status || '');
        return (
          <div className="flex justify-center">
            <Button 
              variant="outline" 
                size="sm" 
              onClick={() => openCheckoutDialog(part)} 
              disabled={isNotDeployable}
              className="h-8 px-3 rounded-full border-green-200 bg-green-50/50 text-green-600 hover:bg-green-100 hover:text-green-700 font-bold text-[10px] transition-all active:scale-95 shadow-sm"
            >
              Check out
            </Button>
          </div>
        );
      }
      case 'status': {
        const { owner, status } = part;
        if (owner) {
          const isLocation = allLocations.some(loc => loc.name === owner);
          return (
            <div className="flex justify-center">
              <Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary text-[10px] font-bold uppercase rounded-md py-0.5">
                {isLocation ? <MapPin className="mr-1 h-2.5 w-2.5" /> : <User className="mr-1 h-2.5 w-2.5" />}
                Deployed: {owner}
              </Badge>
            </div>
          );
        }
        
        const assetStatus = status || 'Ready to Deploy';
        const statusColors: Record<string, string> = {
          'Lost or Stolen': 'bg-destructive/10 text-destructive border-destructive/20',
          'Being Repaired': 'bg-amber-100 text-amber-700 border-amber-200',
          'Broken': 'bg-destructive/10 text-destructive border-destructive/20',
          'Disposed': 'bg-muted text-muted-foreground border-muted-foreground/20',
          'Ready to Deploy': 'bg-success/10 text-success border-success/20',
        };

        return (
          <div className="flex justify-center">
            <Badge variant="outline" className={cn("text-[10px] font-bold uppercase rounded-md py-0.5", statusColors[assetStatus] || 'bg-success/10 text-success border-success/20')}>
              {assetStatus}
            </Badge>
          </div>
        );
      }
      default: return <span className="text-xs block text-center">{(part as any)[columnId] || 'N/A'}</span>;
    }
  };

  const analyticsStats = useMemo(() => {
    const total = filteredAndSortedParts.length;
    const available = filteredAndSortedParts.filter(part => !part.owner).length;
    const deployed = total - available;
    return { total, available, deployed };
  }, [filteredAndSortedParts]);

  // Multi-scan logic
  const startMultiScan = async () => {
    setIsMultiScannerOpen(true);
    setScannedCodes(new Set());
    setHasCameraPermission(null);
    
    // Tiny delay to ensure video element is mounted if inside a dialog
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
                        // Using setTimeout to defer the toast call ensures we are not triggering a state update
                        // during the render cycle of another component, resolving the React warning.
                        setTimeout(() => {
                            toast({ title: 'Code Captured', description: code });
                        }, 0);
                        return next;
                    });
                }
            });
            controlsRef.current = controls;
        } catch (err) {
            console.error("Camera access error:", err);
            setHasCameraPermission(false);
        }
    }, 150);
  };

  const stopMultiScan = () => {
    if (controlsRef.current && typeof (controlsRef.current as any).stop === 'function') {
        (controlsRef.current as any).stop();
        controlsRef.current = null;
    }
    setIsMultiScannerOpen(false);
  };

  const handleDoneScanning = () => {
    if (scannedCodes.size === 0) {
        stopMultiScan();
        return;
    }
    const codesStr = Array.from(scannedCodes).join(',');
    stopMultiScan();
    router.push(`/asset/bulk-process?codes=${codesStr}`);
  };

  if (loading || !session || !mounted) return <AssetSkeleton />;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-1.5 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <span>Assets</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Inventory</span>
          </div>
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-4">
                Physical Assets
              </h1>
            </div>
            <div className="flex items-center gap-2 w-full lg:w-auto">
              <Button onClick={startMultiScan} variant="outline" className="flex-1 lg:flex-none shadow-sm rounded-xl h-10 px-5 border-slate-200 bg-white text-slate-600 font-bold text-[10px] uppercase tracking-widest hover:bg-slate-50 hover:text-primary transition-all">
                <ScanLine className="mr-2 h-3.5 w-3.5 text-primary" /> Scan
              </Button>
              <Button onClick={() => setCreateDialogOpen(true)} className="flex-1 lg:flex-none shadow-md rounded-xl h-10 px-5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] uppercase tracking-widest" suppressHydrationWarning>
                <PlusCircle className="mr-2 h-3.5 w-3.5" /> New
              </Button>
              <Button variant="outline" onClick={() => setImportDialogOpen(true)} className="bg-white lg:flex-none shadow-sm rounded-xl h-10 px-4 border-slate-200" suppressHydrationWarning>
                <Upload className="h-3.5 w-3.5 text-slate-400" />
              </Button>
            </div>
          </div>
        </div>

        {/* Analytical Stats Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-1">
          <Card className="rounded-xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-0.5 px-2.5 flex items-center gap-2">
              <div className="size-6 bg-primary/5 rounded-lg flex items-center justify-center transition-colors group-hover:bg-primary/10 shadow-inner">
                <Archive className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Total Assets</p>
                <h3 className="text-sm font-bold text-slate-900">{analyticsStats.total}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-0.5 px-2.5 flex items-center gap-2">
              <div className="size-6 bg-success/5 rounded-lg flex items-center justify-center transition-colors group-hover:bg-success/10 shadow-inner">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Available</p>
                <h3 className="text-sm font-bold text-success">{analyticsStats.available}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-0.5 px-2.5 flex items-center gap-2">
              <div className="size-6 bg-primary/5 rounded-lg flex items-center justify-center transition-colors group-hover:bg-primary/10 shadow-inner">
                <User className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Deployments</p>
                <h3 className="text-sm font-bold text-primary">{analyticsStats.deployed}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Unified Search & Utility Bar */}
        <div className="flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
            <div className="relative flex-1 w-full flex items-center px-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input 
                  placeholder="Search by tag, name, serial or locations..." 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-10 pr-64 h-8 bg-white border-none shadow-sm rounded-xl focus-visible:ring-primary/20 text-xs font-medium w-full placeholder:text-[10px]" 
                  suppressHydrationWarning
                />
                
                <div className="absolute right-2 flex items-center gap-1">
                  <Button 
                    variant="outline" 
                    onClick={handleExport} 
                    className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[9px] font-bold uppercase tracking-widest text-slate-600"
                  >
                    <Download className="mr-1.5 h-3 w-3 text-primary" />
                    Export
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[9px] font-bold uppercase tracking-widest text-primary" suppressHydrationWarning>
                        <Columns className="mr-1 h-3 w-3" />
                        Layout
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
                      <Button variant="outline" className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm min-w-[80px] justify-between text-[9px] font-bold uppercase tracking-widest text-slate-600" suppressHydrationWarning>
                        <div className="flex items-center">
                          <List className="h-3 w-3 mr-1 text-primary" />
                          <span className="truncate">
                            {selectedTemplateId === 'default' ? 'D-View' : 
                             selectedTemplateId === 'custom' ? 'Custom' : 
                             savedReports.find(t => t.id === selectedTemplateId)?.name || 'View'}
                          </span>
                        </div>
                        <ChevronDown className="h-2.5 w-2.5 opacity-50" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-[240px] p-2 rounded-2xl shadow-xl border-none">
                      <DropdownMenuItem onClick={() => handleApplyTemplate('default')} className="rounded-xl text-xs py-2.5 font-semibold">
                        D-View
                      </DropdownMenuItem>
                      {selectedTemplateId === 'custom' && (
                        <DropdownMenuItem disabled className="text-[10px] italic text-muted-foreground px-3 py-1">
                          Unsaved Custom View
                        </DropdownMenuItem>
                      )}
                      {savedReports.length > 0 && <DropdownMenuSeparator className="bg-slate-50" />}
                      {savedReports.map(tmpl => (
                        <div key={tmpl.id} className="flex items-center justify-between group px-1 py-0.5">
                          <DropdownMenuItem 
                            onClick={() => handleApplyTemplate(tmpl.id)} 
                            className="flex-1 rounded-xl text-xs py-2.5 font-semibold"
                          >
                            {tmpl.name}
                          </DropdownMenuItem>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive/5 rounded-lg"
                            onClick={(e) => { e.stopPropagation(); handleDeleteTemplate(e, tmpl.id); }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                      <DropdownMenuSeparator className="bg-slate-50" />
                      <DropdownMenuItem onClick={() => setSaveTemplateDialogOpen(true)} className="rounded-xl text-xs py-3 text-primary font-bold">
                        <Save className="h-4 w-4 mr-2" /> Save View
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto px-1">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn(
                    "h-8 px-3 rounded-xl bg-white border-none shadow-sm text-xs font-bold uppercase tracking-widest text-slate-600 flex-1 lg:flex-none",
                    activeFilterCount > 0 && "text-primary bg-primary/5"
                  )} suppressHydrationWarning>
                    <FilterIcon className="mr-1.5 h-3.5 w-3.5 text-primary" />
                    Filter
                    {activeFilterCount > 0 && (
                      <Badge variant="secondary" className="ml-1.5 rounded-full px-1 h-4 min-w-4 text-[9px] bg-primary text-white border-none flex items-center justify-center">
                        {activeFilterCount}
                      </Badge>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent 
                  className="w-80 p-0 border-none shadow-2xl rounded-[2rem] overflow-hidden" 
                  align="start" 
                  side="bottom"
                  sideOffset={8}
                  collisionPadding={20}
                >
                  <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="font-bold text-sm text-slate-900">Narrow Results</h3>
                    {activeFilterCount > 0 && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => {
                          setSelectedProjects([]);
                          setSelectedCategories([]);
                          setSelectedGroups([]);
                          setOptionsSearchQuery('');
                        }}
                        className="h-7 px-2 text-[10px] font-bold text-primary hover:bg-primary/5 rounded-lg"
                      >
                        <FilterX className="h-3 w-3 mr-1.5" />
                        Clear All
                      </Button>
                    )}
                  </div>
                  
                  <div className="p-4 border-b border-slate-50">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-300" />
                      <Input 
                        placeholder="Quick filter options..." 
                        value={optionsSearchQuery}
                        onChange={(e) => setOptionsSearchQuery(e.target.value)}
                        className="h-9 pl-9 rounded-xl bg-slate-50 border-slate-100 focus:bg-white text-xs font-medium transition-all"
                      />
                    </div>
                  </div>

                  <ScrollArea className="h-[450px]">
                    <div className="p-4 space-y-4">
                      <div className="space-y-2 pb-1">
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 border-b border-slate-50 pb-1 flex-1 text-left">Active Projects</h4>
                        <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
                          {filterOptions.projects.map((opt) => (
                            <div key={opt.value} className="flex items-center space-x-2 group">
                              <Checkbox 
                                id={`project-${opt.value}`} 
                                checked={selectedProjects.includes(opt.value)}
                                onCheckedChange={(checked) => {
                                  setSelectedProjects(prev => checked ? [...prev, opt.value] : prev.filter(v => v !== opt.value));
                                }}
                                className="size-4 rounded border-slate-200 data-[state=checked]:bg-primary data-[state=checked]:border-primary transition-all"
                              />
                              <label htmlFor={`project-${opt.value}`} className="text-xs font-bold text-slate-600 group-hover:text-slate-900 cursor-pointer transition-colors select-none">
                                {opt.label}
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 border-b border-slate-50 pb-1 flex-1 text-left">Categories</h4>
                        <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
                          {filterOptions.categories.map((cat) => {
                            const groupOptions = filterOptions.groups.filter(g => g.category_id === cat.value);
                            const groupIds = groupOptions.map(g => g.value);
                            const isAllGroupsSelected = groupIds.length > 0 && groupIds.every(id => selectedGroups.includes(id));

                            return (
                              <div key={cat.value} className="flex items-center space-x-2 group">
                                <Checkbox 
                                  id={`cat-${cat.value}`} 
                                  checked={selectedCategories.includes(cat.value) || isAllGroupsSelected}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      setSelectedCategories(prev => Array.from(new Set([...prev, cat.value])));
                                      setSelectedGroups(prev => Array.from(new Set([...prev, ...groupIds])));
                                    } else {
                                      setSelectedCategories(prev => prev.filter(v => v !== cat.value));
                                      setSelectedGroups(prev => prev.filter(v => !groupIds.includes(v)));
                                    }
                                  }}
                                  className="size-4 rounded border-slate-200 data-[state=checked]:bg-primary data-[state=checked]:border-primary transition-all"
                                />
                                <label htmlFor={`cat-${cat.value}`} className="text-xs font-bold text-slate-600 group-hover:text-slate-900 cursor-pointer transition-colors select-none uppercase tracking-tight">
                                  {cat.label}
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </ScrollArea>
                </PopoverContent>
              </Popover>

              <div className="flex items-center gap-1.5 bg-white/50 p-1 rounded-xl border border-slate-200/50 flex-1 lg:flex-none">
                <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as any)} className="w-full">
                  <TabsList className="bg-transparent h-7 p-0 gap-1 w-full">
                    <TabsTrigger value="list" className="rounded-lg h-6 px-2.5 flex-1 data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] font-bold uppercase tracking-widest">
                      <List className="h-3 w-3 mr-1.5" /> List
                    </TabsTrigger>
                    <TabsTrigger value="grid" className="rounded-lg h-6 px-2.5 flex-1 data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] font-bold uppercase tracking-widest">
                      <LayoutGrid className="h-3 w-3 mr-1.5" /> Grid
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </div>
        </div>

        {/* Conditional View Rendering */}
        {viewMode === 'list' ? (
          <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
              <div className="overflow-x-auto">
                <Table className="table-fixed w-auto min-w-full">
                  <TableHeader className="bg-slate-50/50 h-12">
                    <TableRow className="hover:bg-transparent border-b border-slate-100">
                      <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                        {visibleColumns.map((column) => (
                          <SortableHeader 
                            key={column.id} 
                            id={column.id} 
                            label={column.label} 
                            onSort={handleSort} 
                            sortable={column.sortable} 
                            width={columnWidths[column.id]}
                            onResize={handleResize}
                          />
                        ))}
                      </SortableContext>
                      <TableHead 
                        style={{ width: '120px', minWidth: '120px' }}
                        className="text-right pr-10 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50"
                      >
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow><TableCell colSpan={visibleColumns.length + 1} className="h-24 text-center py-8"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/40"/></TableCell></TableRow>
                    ) : paginatedParts.length > 0 ? (
                      paginatedParts.map((part) => (
                        <TableRow key={part.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0">
                          {visibleColumns.map(column => (
                            <TableCell 
                              key={column.id} 
                              className="py-4 px-4 text-center border-r border-transparent last:border-r-0 overflow-hidden align-middle"
                              style={{ 
                                width: columnWidths[column.id], 
                                minWidth: columnWidths[column.id],
                                maxWidth: columnWidths[column.id]
                              }}
                            >
                              <div className="break-words whitespace-normal w-full text-center">
                                {renderCellContent(part, column.id)}
                              </div>
                            </TableCell>
                          ))}
                          <TableCell className="text-right pr-10 py-5" style={{ width: '120px', minWidth: '120px' }}>
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                              <Button variant="ghost" size="icon" onClick={() => openEditDialog(part)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(part)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow><TableCell colSpan={visibleColumns.length + 1} className="h-64 text-center text-muted-foreground italic">No assets found matching your criteria.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </DndContext>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {paginatedParts.length > 0 ? (
              paginatedParts.map((part) => {
                const partStatus = getPartStatus(part);
                const isDeployed = !!part.owner;
                const isLocationOwner = allLocations.some(loc => loc.name === part.owner);

                return (
                  <Card key={part.id} className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden group hover:shadow-xl transition-all duration-500 hover:-translate-y-1 flex flex-col">
                    <div className="p-4 pb-3 flex justify-between items-start border-b border-slate-50">
                      <Link href={`/asset/${part.id}`}>
                        <div className="size-14 rounded-2xl border bg-white shadow-sm flex items-center justify-center overflow-hidden shrink-0 group-hover:scale-110 transition-transform duration-500">
                          {part.image_url ? (
                            <img src={part.image_url} alt={part.item_name} className="h-full w-full object-cover" />
                          ) : (
                            <Package className="h-6 w-6 text-slate-200" />
                          )}
                        </div>
                      </Link>
                      <div className="flex flex-col items-end gap-1.5">
                        {isDeployed ? (
                          <Badge variant="default" className="bg-primary/5 text-primary border-none shadow-none text-[8px] font-bold uppercase tracking-widest px-2 py-0.5">
                            {isLocationOwner ? <MapPin className="mr-1 h-2.5 w-2.5" /> : <User className="mr-1 h-2.5 w-2.5" />}
                            Deployed
                          </Badge>
                        ) : (
                          <Badge variant="outline" className={cn(
                            "text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 border-none shadow-sm",
                            partStatus === 'Ready to Deploy' ? "bg-success/5 text-success" : "bg-amber-50 text-amber-700"
                          )}>
                            {partStatus}
                          </Badge>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg opacity-40 hover:opacity-100">
                              <MoreVertical className="h-3.5 w-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-xl border-none shadow-2xl w-40 p-1.5">
                            <DropdownMenuItem onClick={() => openEditDialog(part)} className="rounded-lg text-xs py-2"><Edit className="h-3.5 w-3.5 mr-2" />Edit Record</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => part.owner ? openCheckinDialog(part) : openCheckoutDialog(part)} className="rounded-lg text-xs py-2">
                              <ArrowUpRight className="h-3.5 w-3.5 mr-2" />
                              {part.owner ? 'Return Asset' : 'Deploy Asset'}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-slate-50" />
                            <DropdownMenuItem onClick={() => openDeleteDialog(part)} className="rounded-lg text-xs py-2 text-destructive hover:bg-destructive/5"><Trash2 className="h-3.5 w-3.5 mr-2" />Delete Asset</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                    
                    <CardContent className="p-4 space-y-4 flex-1 flex flex-col">
                      <div className="space-y-1 text-center">
                        <Link href={`/asset/${part.id}`}>
                          <h3 className="font-bold text-slate-900 leading-tight group-hover:text-primary transition-colors line-clamp-1 text-sm">{part.item_name}</h3>
                        </Link>
                        <div className="flex items-center gap-2 justify-center">
                          <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {part.item_code}</span>
                          <span className="text-[9px] text-slate-300">|</span>
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">{part.groups?.categories?.name || 'Asset'}</span>
                        </div>
                      </div>

                      <div className="space-y-2 bg-slate-50/50 p-3 rounded-xl border border-slate-100/50">
                        <div className="flex items-center gap-2.5">
                          <div className="size-7 rounded-lg bg-white shadow-sm flex items-center justify-center shrink-0 border border-slate-100">
                            <MapPin className="h-3.5 w-3.5 text-primary/40" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-[7px] font-bold uppercase tracking-widest text-slate-400 leading-none mb-0.5">Location</span>
                            <span className="text-[10px] font-bold text-slate-700 truncate">{part.locations?.name || 'Main Vault'}</span>
                          </div>
                        </div>
                        {part.owner && (
                          <div className="flex items-center gap-2.5">
                            <div className="size-7 rounded-lg bg-white shadow-sm flex items-center justify-center shrink-0 border border-slate-100">
                              {isLocationOwner ? <MapPin className="h-3.5 w-3.5 text-primary/40" /> : <User className="h-3.5 w-3.5 text-primary/40" />}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="text-[7px] font-bold uppercase tracking-widest text-slate-400 leading-none mb-0.5">Possession</span>
                              <span className="text-[10px] font-bold text-primary truncate">{part.owner}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                        <div className="space-y-0.5 text-center">
                          <p className="flex items-center gap-1 justify-center"><ShieldCheck className="h-3 w-3 opacity-60" /> Serial</p>
                          <p className="text-slate-900 truncate font-mono">{part.serial_number || 'N/A'}</p>
                        </div>
                        <div className="space-y-0.5 text-center">
                          <p className="flex items-center gap-1 justify-center"><Briefcase className="h-3 w-3 opacity-60" /> Project</p>
                          <p className="text-slate-900 truncate">{part.projects?.name || 'General'}</p>
                        </div>
                      </div>

                      <div className="pt-1 mt-auto">
                        {part.owner ? (
                          <Button 
                            variant="outline"
                            className="w-full h-9 rounded-xl bg-white border-slate-200 text-slate-700 hover:bg-primary hover:text-white font-bold text-[9px] uppercase tracking-widest shadow-sm active:scale-95 transition-all"
                            onClick={() => openCheckinDialog(part)}
                          >
                            <ArrowDownLeft className="h-3 w-3 mr-1.5" /> Check-in
                          </Button>
                        ) : (
                          <Button 
                            className="w-full h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[9px] uppercase tracking-widest shadow-lg active:scale-95 transition-all"
                            onClick={() => openCheckoutDialog(part)}
                            disabled={['Being Repaired', 'Broken', 'Lost or Stolen', 'Disposed'].includes(part.status || '')}
                          >
                            <ArrowUpRight className="h-3 w-3 mr-1.5" /> Deploy Asset
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            ) : (
              <div className="col-span-full h-64 flex flex-col items-center justify-center bg-white/50 rounded-[2.5rem] border border-dashed border-slate-200">
                <Archive className="h-10 w-10 text-slate-200 mb-2" />
                <p className="text-sm font-medium text-slate-400">No assets matching current filters.</p>
              </div>
            )}
          </div>
        )}

        {/* Clean Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2 px-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Inventory Scope</span>
              <span className="font-bold text-slate-900 text-center">{filteredAndSortedParts.length} Records</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Rows:</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[70px] h-9 bg-white border-none shadow-sm rounded-xl font-bold text-xs" suppressHydrationWarning><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 20, 50, 100].map(v => <SelectItem key={v} value={String(v)} className="rounded-lg">{v}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs" suppressHydrationWarning>Previous</Button>
            <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">
              Page {page} of {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs" suppressHydrationWarning>Next</Button>
          </div>
        </div>
      </div>

      {/* Multi-Scan Dialog */}
      <Dialog open={isMultiScannerOpen} onOpenChange={stopMultiScan}>
        <DialogContent className="max-w-3xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden bg-slate-950">
            <DialogHeader className="sr-only">
                <DialogTitle>Multi-Asset QR Scanner</DialogTitle>
                <DialogDescription>Scan multiple asset QR codes to process them in bulk.</DialogDescription>
            </DialogHeader>
            <div className="relative aspect-video w-full">
                <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                
                {/* Visual Scanner Overlay */}
                <div className="absolute inset-0 pointer-events-none p-12">
                    <div className="w-full h-full border-2 border-white/20 rounded-[2rem] relative overflow-hidden">
                        <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-primary/40 animate-bounce shadow-[0_0_20px_rgba(var(--primary),0.5)]" />
                    </div>
                </div>

                {/* UI Overlay */}
                <div className="absolute top-6 left-6 z-20">
                    <Badge className="bg-slate-900/80 backdrop-blur-md text-white border-white/10 px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 shadow-2xl">
                        <ScanLine className="h-3 text-primary animate-pulse" />
                        Multi-Scan Active
                    </Badge>
                </div>

                {/* Done button bottom left */}
                <div className="absolute bottom-6 left-6 z-30">
                    <Button 
                        onClick={handleDoneScanning} 
                        disabled={scannedCodes.size === 0}
                        size="lg" 
                        className="rounded-2xl px-10 shadow-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs uppercase tracking-[0.2em] active:scale-95 transition-all h-14"
                    >
                        Done
                    </Button>
                </div>
                
                {/* Counter bottom right */}
                <div className="absolute bottom-6 right-6 z-30">
                    <div 
                        className="size-16 rounded-full bg-primary text-white flex items-center justify-center text-2xl font-bold shadow-2xl border-4 border-white animate-in zoom-in duration-300"
                        key={scannedCodes.size}
                    >
                        {scannedCodes.size}
                    </div>
                </div>

                <div className="absolute top-6 right-6 z-20">
                    <Button variant="ghost" size="icon" onClick={stopMultiScan} className="h-10 w-10 rounded-full bg-black/20 hover:bg-black/40 text-white border border-white/10">
                        <X className="h-5 w-5" />
                    </Button>
                </div>
            </div>
            
            {!hasCameraPermission && hasCameraPermission !== null && (
                <div className="p-8 text-center text-white space-y-4">
                    <p className="text-sm font-medium opacity-80">Camera access is required for scanning.</p>
                    <Button variant="outline" onClick={startMultiScan} className="rounded-xl border-white/20 text-white">
                        <RotateCcw className="mr-2 h-4 w-4" /> Retry Permission
                    </Button>
                </div>
            )}
        </DialogContent>
      </Dialog>

      {/* Other Dialogs */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
            <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
              <DialogHeader>
                <DialogTitle className="text-3xl font-serif font-bold text-slate-900">New Asset</DialogTitle>
                <DialogDescription className="text-slate-500 font-medium">Define a new hardware asset in the organization inventory.</DialogDescription>
              </DialogHeader>
            </div>
            <div className="p-8 overflow-y-auto flex-1">
              <CreatePartForm onPartCreated={handlePartCreated} tableName="asset_parts" />
            </div>
          </DialogContent>
        </Dialog>

      <ImportDialog 
          isOpen={isImportDialogOpen} 
          onOpenChange={setImportDialogOpen} 
          onImported={handlePartsImported}
          tableName="asset_parts"
          templateFileName="asset_parts_template.csv"
          columns={visibleColumns}
      />

      {selectedPart && (
        <>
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
                  <DialogTitle className="text-3xl font-serif font-bold text-slate-900">Edit Asset</DialogTitle>
                  <DialogDescription className="text-slate-500 font-medium">Updating technical specifications for: <span className="text-primary font-bold">{selectedPart.item_name}</span></DialogDescription>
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

          <Dialog 
            open={isCheckoutDialogOpen} 
            onOpenChange={(open) => {
              setCheckoutDialogOpen(open);
              if (!open) setSelectedPart(null);
            }}
          >
            <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader>
                  <DialogTitle className="text-3xl font-serif font-bold text-slate-900">Deploy Asset</DialogTitle>
                  <DialogDescription className="text-slate-500 font-medium">Assign <span className="text-primary font-bold">{selectedPart.item_name}</span> to an employee or project.</DialogDescription>
                </DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <CheckoutForm part={selectedPart} onCheckout={handleCheckout} tableName="asset_parts" />
              </div>
            </DialogContent>
          </Dialog>

          <Dialog 
            open={isCheckinDialogOpen} 
            onOpenChange={(open) => {
              setCheckinOpen(open);
              if (!open) setSelectedPart(null);
            }}
          >
            <DialogContent className="max-w-3xl max-h-[90vh] rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Return to Inventory</DialogTitle>
                  <DialogDescription className="text-slate-500 font-medium">Check hardware back into inventory from <span className="text-primary font-bold">{selectedPart.owner}</span></DialogDescription>
                </DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <CheckinForm part={selectedPart} onCheckin={handleCheckin} tableName="asset_parts" />
              </div>
            </DialogContent>
          </Dialog>

          <AlertDialog 
            open={isDeleteDialogOpen} 
            onOpenChange={(open) => {
              setDeleteDialogOpen(open);
              if (!open) setSelectedPart(null);
            }}
          >
            <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
              <AlertDialogHeader className="space-y-4">
                <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
                  <Trash2 className="h-8 w-8 text-destructive" />
                </div>
                <div className="space-y-2">
                  <AlertDialogTitle className="text-2xl font-bold text-slate-900">Permanently delete asset?</AlertDialogTitle>
                  <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                    This will remove <strong>"{selectedPart.item_name}"</strong> from the primary database. Tracking history will be purged. This action is final.
                  </AlertDialogDescription>
                </div>
              </AlertDialogHeader>
              <AlertDialogFooter className="mt-10 gap-3">
                <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200 transition-colors" suppressHydrationWarning>Keep Asset</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg shadow-destructive/20" suppressHydrationWarning>Delete Permanently</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </AppLayout>
  );
}
