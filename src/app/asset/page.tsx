'use client';

import { useEffect, useMemo, useState, useCallback, useRef, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, Project, Category, Group, PartType, Floor, Department, Type, Color, Condition } from '@/types';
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
  Archive, 
  User, 
  MapPin, 
  Save, 
  List,
  X,
  ChevronDown,
  Loader2,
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
  ArrowRight,
  Package,
  ArrowRightLeft,
  ImagePlus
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
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { useLanguage } from '@/contexts/LanguageContext';

const initialColumnsList = [
    { id: 'image_url', label: 'Image', visible: true, sortable: false },
    { id: 'project_name', label: 'Project Name', visible: true, sortable: true },
    { id: 'item_code', label: 'Item Code', visible: true, sortable: true },
    { id: 'item_name', label: 'Item Name', visible: true, sortable: true },
    { id: 'checkout_in', label: 'Checkout/In', visible: true, sortable: false },
    { id: 'status', label: 'Status', visible: true, sortable: true },
    { id: 'asset_description', label: 'Asset Description', visible: true, sortable: true },
    { id: 'additional_information', label: 'Additional Information', visible: true, sortable: true },
    { id: 'category_code', label: 'Category Code', visible: true, sortable: true },
    { id: 'category_name', label: 'Category Name', visible: true, sortable: true },
    { id: 'group_code', label: 'Group Code', visible: true, sortable: true },
    { id: 'group_name', label: 'Group Name', visible: true, sortable: true },
    { id: 'type_name', label: 'Type Name', visible: true, sortable: true },
    { id: 'location_name', label: 'Location Name', visible: true, sortable: true },
    { id: 'location_details', label: 'Location Details', visible: true, sortable: true },
    { id: 'department_name', label: 'Department Name', visible: true, sortable: true },
    { id: 'floor_name', label: 'Floor Name', visible: true, sortable: true },
    { id: 'color_name', label: 'Color Name', visible: true, sortable: true },
    { id: 'purchase_value', label: 'Purchase Value', visible: true, sortable: true },
    { id: 'original_currency', label: 'Original Currency', visible: true, sortable: true },
    { id: 'receive_date', label: 'Receive Date', visible: true, sortable: true },
    { id: 'warranty_period', label: 'Warranty Period', visible: true, sortable: true },
    { id: 'condition', label: 'Condition', visible: true, sortable: true },
    { id: 'size', label: 'Size', visible: true, sortable: true },
    { id: 'asset_po_number', label: 'Asset PO Number', visible: true, sortable: true },
    { id: 'purchase_date', label: 'PO Date', visible: true, sortable: true },
    { id: 'equivalent_in_usd', label: 'Equivalent In USD', visible: true, sortable: true },
    { id: 'exchange_rate', label: 'Exchange Rate', visible: true, sortable: true },
    { id: 'owner', label: 'Owner', visible: true, sortable: true },
    { id: 'useful_life', label: 'Useful Life', visible: true, sortable: true },
    { id: 'notes', label: 'Notes', visible: true, sortable: true },
];

const COLUMN_STORAGE_KEY = 'assetColumnsOrder_v16';
const COLUMN_WIDTHS_KEY = 'assetColumnWidths_v16';
const COLUMN_TEMPLATES_KEY = 'assetColumnTemplates_v16';
const VIEW_MODE_KEY = 'assetViewMode_v10';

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
      className="h-14 px-2 bg-slate-50/50 group/header relative border-none align-middle"
    >
        <div className="relative flex items-center justify-center h-full w-full group">
            <span {...listeners} className="absolute left-0 cursor-grab p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <GripVertical className="h-3.5 w-3.5 text-slate-400" />
            </span>
            {sortable ? (
                <button 
                  type="button"
                  onClick={() => onSort?.(id)} 
                  className="flex items-center justify-center w-full h-full px-6 transition-colors focus:outline-none group/btn"
                >
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 group-hover/btn:text-slate-900 text-center whitespace-normal break-words leading-tight">
                    {t(label)}
                  </span>
                  <ArrowUpDown className="absolute right-2 h-3 w-3 opacity-0 group-hover/btn:opacity-100 transition-opacity" />
                </button>
            ) : (
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center px-4 whitespace-normal break-words leading-tight">
                  {t(label)}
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

function AssetPageContent() {
  const { t } = useLanguage();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [parts, setAllParts] = useState<SparePart[]>([]);
  const [dashboardStats, setDashboardStats] = useState({ total: 0, available: 0, deployed: 0 });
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
  const [receiveDateStart, setReceiveDateStart] = useState<string>('');
  const [receiveDateEnd, setReceiveDateEnd] = useState<string>('');

  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [columns, setColumns] = useState(initialColumnsList);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({
      image_url: 80, item_code: 120, item_name: 200, status: 160, checkout_in: 120,
      useful_life: 100, project_name: 150, serial_number: 150, purchase_date: 150,
      purchase_value: 120, exchange_rate: 100, equivalent_in_usd: 120,
      warranty_period: 150, warranty_expiry: 150, type_name: 150, category_name: 150,
      group_name: 150, manufacturer: 150, asset_po_number: 150, receive_date: 150,
      color_name: 100, size: 100, license_plate: 120, engine_no: 150, vin: 150,
      brand: 120, vehicle_model: 120, year: 100, mileage: 120, location_name: 150,
      location_details: 200, notes: 250, model_number: 150, cpu: 150, gpu: 150,
      operating_system: 150, ram: 120, screen_size: 120, storage_size: 120,
      floor_id: 120, department_id: 150, condition: 120, owner: 150,
      id: 100, created_at: 150,
      asset_description: 250, additional_information: 250, category_code: 120,
      group_code: 120, type_code: 120, location_code: 120, department_code: 120,
      department_name: 150, project_code: 120, floor_code: 120, floor_name: 120,
      color_code: 100, original_currency: 100, unit_of_measure: 120,
  });

  const [savedViews, setSavedViews] = useState<any[]>([]);
  const [isSaveViewDialogOpen, setSaveViewDialogOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [selectedViewId, setSelectedViewId] = useState<string>('default');

  const router = useRouter();
  const { toast } = useToast();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isScannerOpen, setScannerOpen] = useState(false);
  const [scannedCodes, setScannedCodes] = useState<Set<string>>(new Set());
  const videoRef = useRef<HTMLVideoElement>(null);
  const codeReader = useRef(new BrowserMultiFormatReader());
  const controlsRef = useRef<IScannerControls | null>(null);

  const startScanner = async () => {
    if (!videoRef.current) return;
    
    // Stop any existing session
    if (controlsRef.current) {
      try {
        controlsRef.current.stop();
      } catch (e) {}
      controlsRef.current = null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      
      const controls = await codeReader.current.decodeFromStream(stream, videoRef.current, (result) => {
        if (result) {
          const text = result.getText();
          setScannedCodes((prev) => {
            if (prev.has(text)) return prev;
            const next = new Set(prev);
            next.add(text);
            return next;
          });
          toast({ title: "Item Captured", description: text });
        }
      });
      controlsRef.current = controls;
    } catch (err) {
      console.error('Scanner error:', err);
      toast({ 
        title: "Scanner Error", 
        description: "Failed to initialize camera. Please check permissions.", 
        variant: "destructive" 
      });
    }
  };

  const stopScanner = () => {
    if (controlsRef.current) {
      try {
        controlsRef.current.stop();
      } catch (e) {}
      controlsRef.current = null;
    }
  };

  useEffect(() => {
    if (isScannerOpen) {
      // Small delay to ensure the Dialog has rendered its content and the videoRef is attached
      const timer = setTimeout(() => {
        startScanner();
      }, 250);
      return () => {
        clearTimeout(timer);
        stopScanner();
      };
    } else {
      stopScanner();
    }
    return () => stopScanner();
  }, [isScannerOpen]);

  const handleDoneScanning = () => {
    if (scannedCodes.size === 0) {
      setScannerOpen(false);
      return;
    }
    const codes = Array.from(scannedCodes).join(',');
    setScannerOpen(false);
    router.push(`/asset/bulk-process?codes=${codes}`);
  };

  const handleBulkProcessManual = () => {
    if (selectedIds.size === 0) {
      router.push('/asset/bulk-process');
      return;
    }
    const selectedItems = parts.filter(p => selectedIds.has(p.id));
    const codes = selectedItems.map(p => p.item_code).filter(Boolean).join(',');
    router.push(`/asset/bulk-process?codes=${codes}`);
  };

  const handleBulkImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingImages(true);
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      if (file.size > 1 * 1024 * 1024) {
        toast({ title: "Upload Skipped", description: `${file.name} exceeds the 1MB limit.`, variant: "destructive" });
        failCount++;
        continue;
      }

      const lastDotIndex = file.name.lastIndexOf('.');
      if (lastDotIndex === -1) {
         failCount++;
         continue;
      }
      const itemCode = file.name.substring(0, lastDotIndex);

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        // Check if item_code exists before uploading image
        const { data: existingAsset, error: checkError } = await supabase
          .from('asset_parts')
          .select('id')
          .eq('item_code', itemCode)
          .maybeSingle();

        if (checkError || !existingAsset) {
          toast({ title: "Upload Skipped", description: `Item code "${itemCode}" not found.`, variant: "destructive" });
          failCount++;
          continue;
        }

        const fileName = `${user.id}-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, '')}`;
        const filePath = `assets/${fileName}`;
        
        const { error: uploadError } = await supabase.storage.from('images').upload(filePath, file);
        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage.from('images').getPublicUrl(filePath);

        // Map to asset_parts
        const { data, error: updateError } = await supabase
          .from('asset_parts')
          .update({ image_url: publicUrlData.publicUrl })
          .eq('item_code', itemCode)
          .select();

        if (updateError) throw updateError;
        
        if (data && data.length > 0) {
           successCount++;
        } else {
           failCount++;
        }
      } catch (err) {
        console.error('Image mapping error for ' + file.name, err);
        failCount++;
      }
    }

    setIsUploadingImages(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    
    toast({ 
       title: "Bulk Image Upload Complete", 
       description: `Successfully mapped ${successCount} images. ${failCount} failed or item code not found.`
    });
    
    fetchParts(); // Refresh data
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
      setSelectedViewId('custom');
    }
  };

  const handleResize = useCallback((id: string, newWidth: number) => {
    setColumnWidths(prev => {
      const next = { ...prev, [id]: newWidth };
      if (typeof window !== 'undefined') localStorage.setItem(COLUMN_WIDTHS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const fetchDashboardStats = async () => {
    const [
      { count: total },
      { count: available },
      { count: deployed }
    ] = await Promise.all([
      supabase.from('asset_parts').select('*', { count: 'exact', head: true }).neq('status', 'Disposed'),
      supabase.from('asset_parts').select('*', { count: 'exact', head: true }).is('owner', null).neq('status', 'Disposed'),
      supabase.from('asset_parts').select('*', { count: 'exact', head: true }).not('owner', 'is', null).neq('status', 'Disposed')
    ]);
    setDashboardStats({ total: total || 0, available: available || 0, deployed: deployed || 0 });
  };

  const fetchParts = async () => {
    try {
      fetchDashboardStats();
      const { data, error } = await supabase
        .from('asset_parts')
        .select(`
          *,
          image_url,
          groups (
            id,
            name,
            code,
            useful_life,
            category_id,
            categories (
              id,
              name,
              code
            )
          ),
          locations (name, code),
          types (name, code),
          departments (name, code),
          colors (name, code),
          projects(name, code),
          floors(name, code),
          uom(name, code)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setAllParts(data);
    } catch (error) {
      toast({ title: 'Error fetching parts', description: (error as Error).message, variant: 'destructive' });
    }
  };

  const filteredAndSortedParts = useMemo(() => {
    let filtered = parts.filter(part => {
      if (part.status === 'Disposed') return false;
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
      
      let receiveDateMatch = true;
      if (receiveDateStart || receiveDateEnd) {
        const pDate = part.receive_date ? new Date(part.receive_date) : null;
        if (!pDate) {
          receiveDateMatch = false;
        } else {
          if (receiveDateStart) {
            const start = new Date(receiveDateStart);
            start.setHours(0, 0, 0, 0);
            if (pDate < start) receiveDateMatch = false;
          }
          if (receiveDateEnd) {
            const end = new Date(receiveDateEnd);
            end.setHours(23, 59, 59, 999);
            if (pDate > end) receiveDateMatch = false;
          }
        }
      }

      return searchMatch && projectMatch && categoryMatch && groupMatch && receiveDateMatch;
    });

    if (sortColumn) {
      filtered.sort((a, b) => {
        const getNestedValue = (part: SparePart, column: string) => {
          switch(column) {
            case 'category_name': return part.groups?.categories?.name;
            case 'category_code': return part.groups?.categories?.code;
            case 'group_name': return part.groups?.name;
            case 'group_code': return part.groups?.code;
            case 'location_name': return part.locations?.name;
            case 'location_code': return part.locations?.code;
            case 'type_name': return part.types?.name;
            case 'type_code': return part.types?.code;
            case 'color_name': return (part as any).colors?.name;
            case 'color_code': return (part as any).colors?.code;
            case 'department_name': return part.departments?.name;
            case 'department_code': return part.departments?.code;
            case 'project_name': return part.projects?.name;
            case 'project_code': return part.projects?.code;
            case 'floor_name': return part.floors?.name;
            case 'floor_code': return part.floors?.code;
            case 'unit_of_measure': return (part as any).uom?.name;
            case 'department_id': return part.departments?.name;
            case 'floor_id': return part.floors?.name;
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
        if (typeof aVal === 'number' && typeof bVal === 'number') return (aVal - bVal) * order;
        return String(aVal).localeCompare(String(bVal)) * order;
      });
    }
    return filtered;
  }, [parts, searchQuery, selectedProjects, selectedCategories, selectedGroups, receiveDateStart, receiveDateEnd, sortColumn, sortDirection]);

  const currentStats = useMemo(() => ({
    total: filteredAndSortedParts.length,
    available: filteredAndSortedParts.filter(p => !p.owner && p.status !== 'Disposed').length,
    deployed: filteredAndSortedParts.filter(p => !!p.owner && p.status !== 'Disposed').length
  }), [filteredAndSortedParts]);

  const paginatedParts = useMemo(() => {
    const start = (page - 1) * rowsPerPage;
    return filteredAndSortedParts.slice(start, start + rowsPerPage);
  }, [filteredAndSortedParts, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedParts.length / rowsPerPage);
  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

  const handleToggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(paginatedParts.map(p => p.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleToggleRow = (id: string, checked: boolean) => {
    const next = new Set(selectedIds);
    if (checked) next.add(id);
    else next.delete(id);
    setSelectedIds(next);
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
        if (savedViewMode === 'grid' || savedViewMode === 'list') setViewMode(savedViewMode as any);
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
        return;
      }
      
      try {
        const [
          { count: total },
          { count: available },
          { count: deployed },
          { data: initialParts },
          { data: locs },
          { data: projs },
          { data: cats },
          { data: grps }
        ] = await Promise.all([
          supabase.from('asset_parts').select('*', { count: 'exact', head: true }).neq('status', 'Disposed'),
          supabase.from('asset_parts').select('*', { count: 'exact', head: true }).is('owner', null).neq('status', 'Disposed'),
          supabase.from('asset_parts').select('*', { count: 'exact', head: true }).not('owner', 'is', null).neq('status', 'Disposed'),
          supabase.from('asset_parts').select(`*, image_url, groups (id, name, code, useful_life, category_id, categories (id, name, code)), locations (name, code), types (name, code), departments (name, code), colors (name, code), projects(name, code), floors(name, code), uom(name, code)`).order('created_at', { ascending: false }).limit(50),
          supabase.from('locations').select('*').order('name'),
          supabase.from('projects').select('*').order('name'),
          supabase.from('categories').select('*').eq('module', 'asset_parts').order('name'),
          supabase.from('groups').select('*').order('name'),
        ]);

        if (!active) return;

        setDashboardStats({ total: total || 0, available: available || 0, deployed: deployed || 0 });
        if (locs) setAllLocations(locs);
        if (projs) setAllProjects(projs);
        if (cats) setAllCategories(cats);
        if (grps) setAllGroups(grps);
        if (initialParts) setAllParts(initialParts);
        
        setLoading(false);

        // Background progressive load full payload
        const { data: allData } = await supabase.from('asset_parts')
            .select(`*, image_url, groups (id, name, code, useful_life, category_id, categories (id, name, code)), locations (name, code), types (name, code), departments (name, code), colors (name, code), projects(name, code), floors(name, code), uom(name, code)`)
            .order('created_at', { ascending: false });
        
        if (active && allData) {
            setAllParts(allData);
        }
      } catch (error) {
        if (active) {
            console.error("Error loading initial data:", error);
            toast({ title: 'Error fetching dashboard', description: (error as Error).message, variant: 'destructive' });
            setLoading(false);
        }
      }
    };
    getSessionAndData();
    return () => { active = false; };
  }, [router, toast]);

  const handleActionComplete = () => { 
    fetchParts(); 
    setCheckinOpen(false); 
    setCheckoutDialogOpen(false); 
    setEditDialogOpen(false); 
    setCreateDialogOpen(false);
    setSelectedPart(null); 
  };

  const renderCellContent = (part: SparePart, columnId: string) => {
    switch (columnId) {
      case 'image_url': return <Link href={`/asset/${part.id}`} className="flex justify-center"><div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden transition-all hover:scale-105 shadow-sm"><img src={part.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" /></div></Link>;
      case 'item_code': return <Link href={`/asset/${part.id}`} className="font-bold text-foreground hover:text-primary transition-colors font-mono text-[10px] block text-center truncate">{part.item_code || 'N/A'}</Link>;
      case 'item_name': return <span className="font-bold text-[11px] block text-center whitespace-normal break-words leading-tight px-2">{part.item_name || 'N/A'}</span>;
      case 'asset_description': return <span className="text-[10px] block text-center whitespace-normal break-words px-2 leading-tight">{part.asset_description || '—'}</span>;
      case 'additional_information': return <span className="text-[10px] block text-center whitespace-normal break-words px-2 leading-tight">{part.additional_information || '—'}</span>;
      case 'category_code': return <span className="text-[10px] font-mono font-bold text-muted-foreground block text-center">{part.groups?.categories?.code || '—'}</span>;
      case 'category_name': return <span className="text-[10px] font-bold text-muted-foreground block text-center">{part.groups?.categories?.name || 'N/A'}</span>;
      case 'group_code': return <span className="text-[10px] font-mono block text-center truncate px-2">{part.groups?.code || '—'}</span>;
      case 'group_name': return <span className="text-[10px] block text-center truncate px-2">{part.groups?.name || '—'}</span>;
      case 'type_code': return <span className="text-[10px] font-mono block text-center truncate px-2">{part.types?.code || '—'}</span>;
      case 'type_name': return <span className="text-[10px] block text-center truncate px-2">{part.types?.name || '—'}</span>;
      case 'location_code': return <span className="text-[10px] font-mono block text-center truncate px-2">{part.locations?.code || '—'}</span>;
      case 'location_name': return <span className="text-[10px] font-medium flex items-center justify-center gap-1 truncate px-2"><MapPin className="h-3 w-3 text-muted-foreground" /> {part.locations?.name || 'N/A'}</span>;
      case 'department_code': return <span className="text-[10px] font-mono block text-center truncate px-2">{part.departments?.code || '—'}</span>;
      case 'department_name': return <span className="text-[10px] font-medium text-slate-600 block text-center truncate px-2">{part.departments?.name || '—'}</span>;
      case 'project_code': return <span className="text-[10px] font-mono block text-center truncate px-2">{part.projects?.code || '—'}</span>;
      case 'project_name': return <span className="text-[10px] block text-center truncate px-2">{part.projects?.name || '—'}</span>;
      case 'floor_code': return <span className="text-[10px] font-mono block text-center truncate px-2">{part.floors?.code || '—'}</span>;
      case 'floor_name': return <span className="text-[10px] block text-center truncate px-2">{part.floors?.name || '—'}</span>;
      case 'color_code': return <span className="text-[10px] font-mono block text-center truncate px-2">{(part as any).colors?.code || '—'}</span>;
      case 'color_name': return <span className="text-[10px] font-medium text-slate-600 block text-center truncate px-2">{(part as any).colors?.name || '—'}</span>;
      case 'floor_id': return <span className="text-[10px] block text-center truncate px-2">{part.floors?.name || '—'}</span>;
      case 'useful_life': return <span className="text-[10px] block text-center px-2">{part.useful_life || part.groups?.useful_life || '—'}</span>;
      case 'original_currency': return <span className="text-[10px] block text-center truncate px-2">{part.original_currency || '—'}</span>;
      case 'unit_of_measure': return <span className="text-[10px] block text-center truncate px-2">{(part as any).uom?.name || '—'}</span>;
      case 'purchase_date':
      case 'receive_date':
      case 'warranty_expiry':
      case 'end_of_life_date':
        const dateVal = (part as any)[columnId];
        return <span className="text-[10px] block text-center whitespace-nowrap">{dateVal ? format(new Date(dateVal), 'dd/MM/yyyy') : '—'}</span>;
      case 'status': {
        const { owner, status } = part;
        if (owner) return <div className="flex justify-center"><Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary text-[9px] font-bold uppercase rounded-md py-0.5">{t('Deployed')}</Badge></div>;
        if (status === 'Disposed') return <div className="flex justify-center"><Badge variant="outline" className="text-[9px] font-bold uppercase rounded-md py-0.5 bg-destructive/5 text-destructive border-destructive/20">{t('Disposed')}</Badge></div>;
        return <div className="flex justify-center"><Badge variant="outline" className="text-[9px] font-bold uppercase rounded-md py-0.5 bg-success/5 text-success border-success/20">{t(status || 'Ready to Deploy')}</Badge></div>;
      }
      case 'checkout_in': {
        if (part.status === 'Disposed') return <div className="flex justify-center"><span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter italic">{t('Retired')}</span></div>;
        return (
          <div className="flex justify-center gap-1">
            {part.owner ? (
              <Button variant="outline" size="sm" onClick={() => { setSelectedPart(part); setCheckinOpen(true); }} className="h-7 px-2 rounded-lg border-blue-200 bg-blue-50/50 text-blue-600 font-bold text-[9px] uppercase tracking-tighter">{t('In')}</Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => { setSelectedPart(part); setCheckoutDialogOpen(true); }} className="h-7 px-2 rounded-lg border-green-200 bg-green-50/50 text-green-600 font-bold text-[9px] uppercase tracking-tighter">{t('Out')}</Button>
            )}
          </div>
        );
      }
      case 'purchase_value': return <span className="font-mono text-[10px] block text-center">{part.purchase_value !== null ? formatCurrency(part.purchase_value, part.original_currency) : 'N/A'}</span>;
      case 'exchange_rate': return <span className="font-mono text-[10px] block text-center">{part.exchange_rate !== null ? Number(part.exchange_rate).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 }) : '—'}</span>;
      case 'equivalent_in_usd': return <span className="font-mono text-[10px] font-bold text-foreground block text-center">{part.equivalent_in_usd !== null ? formatCurrency(part.equivalent_in_usd, 'USD') : 'N/A'}</span>;
      case 'owner': return <span className="text-[10px] font-bold text-primary block text-center truncate px-2">{part.owner || '—'}</span>;
      case 'location_name': return <span className="text-[10px] font-medium flex items-center justify-center gap-1 truncate px-2"><MapPin className="h-3 w-3 text-muted-foreground" /> {part.locations?.name || 'N/A'}</span>;
      case 'department_id': return <span className="text-[10px] font-medium text-slate-600 block text-center truncate px-2">{part.departments?.name || '—'}</span>;
      default: return <span className="text-[10px] block text-center whitespace-normal break-words px-2 leading-tight">{(part as any)[columnId] || '—'}</span>;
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

  const handleColumnVisibilityChange = (columnId: string, checked: boolean) => {
    setColumns(prev => prev.map(col => col.id === columnId ? { ...col, visible: checked } : col));
    setSelectedViewId('custom');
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
        if (col.id === 'category_code') val = part.groups?.categories?.code;
        if (col.id === 'group_name') val = part.groups?.name;
        if (col.id === 'group_code') val = part.groups?.code;
        if (col.id === 'project_name') val = part.projects?.name;
        if (col.id === 'project_code') val = part.projects?.code;
        if (col.id === 'location_name') val = part.locations?.name;
        if (col.id === 'location_code') val = part.locations?.code;
        if (col.id === 'type_name') val = part.types?.name;
        if (col.id === 'type_code') val = part.types?.code;
        if (col.id === 'department_name') val = part.departments?.name;
        if (col.id === 'department_code') val = part.departments?.code;
        if (col.id === 'floor_name') val = part.floors?.name;
        if (col.id === 'floor_code') val = part.floors?.code;
        if (col.id === 'color_name') val = (part as any).colors?.name;
        if (col.id === 'color_code') val = (part as any).colors?.code;
        if (col.id === 'unit_of_measure') val = (part as any).uom?.name;
        if (col.id === 'department_id') val = part.departments?.name;
        if (col.id === 'floor_id') val = part.floors?.name;
        if (col.id === 'status') val = part.owner ? 'Deployed' : (part.status || 'Ready to Deploy');
        
        const lowerId = col.id.toLowerCase();
        if (val && (lowerId.includes('date') || lowerId.includes('expiry') || lowerId === 'created_at' || lowerId === 'updated_at')) {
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
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
    link.setAttribute('download', `Assets_Export_${timestamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful', description: 'Assets data exported to CSV.' });
  };

  if (!mounted || loading || !session) return <AppLayout session={null}><AssetSkeleton /></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-1.5 bg-[#F5F2ED] min-h-full w-full max-w-full min-w-0 overflow-x-hidden">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <span>{t('Assets')}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Inventory')}</span>
          </div>
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">{t('Physical Assets')}</h1>
            <div className="flex items-center gap-2 w-full lg:w-auto">
              <Button 
                variant="outline" 
                onClick={() => setScannerOpen(true)}
                className="flex-1 lg:flex-none h-8 px-4 rounded-xl border-slate-200 bg-white text-slate-600 font-bold text-[10px] uppercase tracking-widest transition-all active:scale-95"
              >
                <ScanLine className="mr-2 h-3.5 w-3.5 text-primary" /> {t('Scan')}
              </Button>
              <Button 
                onClick={handleBulkProcessManual}
                variant="outline" 
                className={cn(
                    "flex-1 lg:flex-none h-8 px-4 rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all shadow-sm active:scale-95",
                    selectedIds.size > 0 ? "bg-primary text-white border-primary" : "bg-white text-slate-800 border-slate-200 hover:bg-slate-50"
                )}
              >
                <ArrowRightLeft className="mr-2 h-3.5 w-3.5" /> {t('Multi-Action')} {selectedIds.size > 0 && `(${selectedIds.size})`}
              </Button>
              <Button onClick={() => setCreateDialogOpen(true)} className="flex-1 lg:flex-none h-8 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] uppercase tracking-widest">
                <PlusCircle className="mr-2 h-4 w-4" /> {t('New')}
              </Button>
              <input 
                type="file" 
                multiple 
                accept="image/*" 
                ref={fileInputRef} 
                onChange={handleBulkImageUpload} 
                className="hidden" 
              />
              <Button 
                variant="outline" 
                disabled={isUploadingImages}
                onClick={() => fileInputRef.current?.click()} 
                className="bg-white h-8 px-3 rounded-xl border-slate-200" 
                title="Bulk Map Images by Item Code"
              >
                {isUploadingImages ? <Loader2 className="h-3.5 w-3.5 text-slate-400 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5 text-slate-400" />}
              </Button>
              <Button variant="outline" onClick={() => setImportDialogOpen(true)} className="bg-white h-8 px-3 rounded-xl border-slate-200" title="Import CSV"><Upload className="h-3.5 w-3.5 text-slate-400" /></Button>
              <Button onClick={handleExportCSV} variant="outline" className="bg-white h-8 px-3 rounded-xl border-slate-200" title="Export CSV"><Download className="h-3.5 w-3.5 text-slate-400" /></Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-1">
          <Card className="rounded-xl border-none shadow-sm bg-white p-1 px-3 flex items-center gap-2.5">
            <div className="size-6 bg-primary/5 rounded-lg flex items-center justify-center"><Archive className="h-3.5 w-3.5 text-primary" /></div>
            <div className="flex-1"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{t('Total Assets')}</p><h3 className="text-sm font-bold text-slate-900">{currentStats.total}</h3></div>
          </Card>
          <Card className="rounded-xl border-none shadow-sm bg-white p-1 px-3 flex items-center gap-2.5">
            <div className="size-6 bg-success/5 rounded-lg flex items-center justify-center"><CheckCircle2 className="h-3.5 w-3.5 text-success" /></div>
            <div className="flex-1"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{t('Available')}</p><h3 className="text-sm font-bold text-success">{currentStats.available}</h3></div>
          </Card>
          <Card className="rounded-xl border-none shadow-sm bg-white p-1 px-3 flex items-center gap-2.5">
            <div className="size-6 bg-primary/5 rounded-lg flex items-center justify-center"><User className="h-3.5 w-3.5 text-primary" /></div>
            <div className="flex-1"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{t('Deployments')}</p><h3 className="text-sm font-bold text-primary">{currentStats.deployed}</h3></div>
          </Card>
        </div>

        <div className="flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
            <div className="relative flex-1 w-full flex items-center px-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input 
                  placeholder={t("Search by tag, name, serial or locations...")} 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-10 pr-24 h-8 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-[10px] w-full" 
                />
                <div className="absolute right-2 flex items-center gap-1">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="h-8 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-primary">
                        <Columns className="mr-1 h-3 w-3 text-primary" /> {t('Layout')}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="h-96 w-64 p-2 rounded-2xl shadow-xl border-none">
                      <ScrollArea className="h-full">
                        <div className="px-3 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 mb-2">{t('Visible Columns')}</div>
                        {columns.map(col => (
                          <DropdownMenuCheckboxItem 
                            key={col.id} 
                            checked={col.visible} 
                            onCheckedChange={(v) => handleColumnVisibilityChange(col.id, v)} 
                            onSelect={(e) => e.preventDefault()}
                            className="rounded-xl text-xs font-medium py-2.5"
                          >
                            {t(col.label)}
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
                            {selectedViewId === 'default' ? t('Default View') : 
                             selectedViewId === 'custom' ? t('Custom View') : 
                             savedViews.find(v => v.id === selectedViewId)?.name || 'View'}
                          </span>
                        </div>
                        <ChevronDown className="h-2.5 w-2.5 opacity-50 ml-1" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-[240px] p-2 rounded-2xl shadow-xl border-none">
                      <DropdownMenuItem onClick={() => handleApplyView('default')} className="rounded-xl text-xs py-2.5 font-semibold">
                        {t('Restore Default View')}
                      </DropdownMenuItem>
                      {selectedViewId === 'custom' && (
                        <DropdownMenuItem disabled className="text-[10px] italic text-muted-foreground px-3 py-1">
                          {t('Unsaved Custom View')}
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
                            onClick={(e) => { e.stopPropagation(); }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                      <DropdownMenuSeparator className="bg-slate-50" />
                      <DropdownMenuItem onClick={() => setSaveViewDialogOpen(true)} className="rounded-xl text-xs py-3 text-primary font-bold">
                        <Save className="h-4 w-4 mr-2" /> {t('Save Current View')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto px-1">
              <div className={cn(
                "flex items-center bg-white rounded-xl shadow-sm px-2 border-none h-8",
                (receiveDateStart || receiveDateEnd) && "ring-1 ring-primary/20 bg-primary/5"
              )}>
                <Input 
                  type="date"
                  value={receiveDateStart}
                  onChange={(e) => setReceiveDateStart(e.target.value)}
                  className="h-6 px-1 border-none bg-transparent shadow-none text-[10px] font-medium text-slate-600 focus-visible:ring-0 p-0 w-[95px]"
                  title="Start Receive Date"
                />
                <span className="text-slate-300 text-[10px] px-1 font-bold">-</span>
                <Input 
                  type="date"
                  value={receiveDateEnd}
                  onChange={(e) => setReceiveDateEnd(e.target.value)}
                  className="h-6 px-1 border-none bg-transparent shadow-none text-[10px] font-medium text-slate-600 focus-visible:ring-0 p-0 w-[95px]"
                  title="End Receive Date"
                />
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn(
                    "h-8 px-3 rounded-xl bg-white border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 flex-1 lg:flex-none",
                    (selectedCategories.length > 0 || selectedGroups.length > 0 || selectedProjects.length > 0) && "text-primary bg-primary/5"
                  )}>
                    <FilterIcon className="mr-1.5 h-3.5 w-3.5 text-primary" /> {t('Filter')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-0 border-none shadow-2xl rounded-[2rem] overflow-hidden" align="end">
                  <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="font-bold text-sm text-slate-900">{t('Refine Results')}</h3>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => { setSelectedCategories([]); setSelectedGroups([]); setSelectedProjects([]); setReceiveDateStart(''); setReceiveDateEnd(''); }}
                      className="h-7 px-2 text-[10px] font-bold text-primary hover:bg-primary/5 rounded-lg"
                    >
                      <FilterX className="h-3 w-3 mr-1.5" /> {t('Reset')}
                    </Button>
                  </div>
                  <div className="p-6 space-y-6">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t('Allocated Project')}</Label>
                      <Select value={selectedProjects[0] || 'all'} onValueChange={(v) => setSelectedProjects(v === 'all' ? [] : [v])}>
                        <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl font-bold px-4 text-xs">
                          <SelectValue placeholder={t("All Projects")} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                          <SelectItem value="all" className="text-xs">{t('All Projects')}</SelectItem>
                          {allProjects.map(p => <SelectItem key={p.id} value={p.id} className="text-xs">{p.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t('Category')}</Label>
                      <Select value={selectedCategories[0] || 'all'} onValueChange={(v) => setSelectedCategories(v === 'all' ? [] : [v])}>
                        <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl font-bold px-4 text-xs">
                          <SelectValue placeholder={t("All Categories")} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                          <SelectItem value="all" className="text-xs">{t('All Categories')}</SelectItem>
                          {allCategories.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t('Hardware Group')}</Label>
                      <Select value={selectedGroups[0] || 'all'} onValueChange={(v) => setSelectedGroups(v === 'all' ? [] : [v])}>
                        <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl font-bold px-4 text-xs">
                          <SelectValue placeholder={t("All Groups")} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                          <SelectItem value="all" className="text-xs">{t('All Groups')}</SelectItem>
                          {allGroups.filter(g => selectedCategories.length === 0 || selectedCategories.includes(g.category_id!)).map(g => <SelectItem key={g.id} value={g.id} className="text-xs">{g.name}</SelectItem>)}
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
                      <List className="h-3 w-3 mr-1.5" /> {t('List')}
                    </TabsTrigger>
                    <TabsTrigger value="grid" className="rounded-lg h-7 px-2.5 flex-1 data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] font-bold uppercase tracking-widest">
                      <LayoutGrid className="h-3 w-3 mr-1.5" /> {t('Grid')}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </div>
        </div>

        {viewMode === 'list' ? (
          <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
            <DndContext id="asset-column-reorder" sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
              <div className="overflow-x-auto">
                <Table className="table-fixed w-full">
                  <TableHeader className="bg-slate-50/50">
                    <TableRow className="hover:bg-transparent border-b border-slate-100">
                      <TableHead className="w-[50px] px-6">
                        <Checkbox 
                          onCheckedChange={handleToggleSelectAll} 
                          checked={selectedIds.size > 0 && selectedIds.size === paginatedParts.length}
                        />
                      </TableHead>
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
                          <TableCell className="px-6">
                            <Checkbox 
                              checked={selectedIds.has(part.id)} 
                              onCheckedChange={(checked) => handleToggleRow(part.id, !!checked)} 
                            />
                          </TableCell>
                          {visibleColumns.map(column => (
                            <TableCell key={column.id} className="py-4 align-middle border-none">
                              {renderCellContent(part, column.id)}
                            </TableCell>
                          ))}
                          <TableCell className="text-right pr-10 py-4 align-middle">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                              <Button variant="ghost" size="icon" onClick={() => { setSelectedPart(part); setEditDialogOpen(true); }} className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-sm transition-all text-slate-600" title="Edit Record"><Edit className="h-4 w-4" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => { setSelectedPart(part); setDeleteDialogOpen(true); }} className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow><TableCell colSpan={visibleColumns.length + 2} className="h-64 text-center text-muted-foreground italic">No assets found matching current criteria.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </DndContext>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredAndSortedParts.length > 0 ? (
              paginatedParts.map((part) => (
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
                      <div className="flex items-center gap-2">
                        <Checkbox 
                          checked={selectedIds.has(part.id)} 
                          onCheckedChange={(checked) => handleToggleRow(part.id, !!checked)} 
                          className="rounded-lg h-5 w-5 bg-white shadow-sm border-slate-200 data-[state=checked]:bg-primary"
                        />
                        <Badge 
                          variant={part.status === 'Disposed' ? 'destructive' : part.owner ? 'default' : 'success'} 
                          className="text-[8px] font-bold uppercase tracking-widest px-2.5 py-0.5 border-none shadow-sm"
                        >
                          {part.status === 'Disposed' ? 'Disposed' : part.owner ? 'Deployed' : (part.status || 'Ready to Deploy')}
                        </Badge>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg opacity-40 hover:opacity-100">
                            <MoreVertical className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-xl border-none shadow-2xl w-40 p-1.5">
                          <DropdownMenuItem onClick={() => { setSelectedPart(part); setEditDialogOpen(true); }} className="rounded-lg text-xs py-2"><Edit className="h-3.5 w-3.5 mr-2" />Edit Record</DropdownMenuItem>
                          <DropdownMenuSeparator className="bg-slate-50" />
                          <DropdownMenuItem onClick={() => { setSelectedPart(part); setDeleteDialogOpen(true); }} className="rounded-lg text-xs py-2 text-destructive hover:bg-destructive/5"><Trash2 className="h-3.5 w-3.5 mr-2" />Delete Asset</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                  
                  <CardContent className="p-4 space-y-4 flex-1 flex flex-col">
                    <div className="space-y-1">
                      <h3 className="font-bold text-slate-900 leading-tight group-hover:text-primary transition-colors line-clamp-1 text-sm text-center">
                        <Link href={`/asset/${part.id}`}>{part.item_name}</Link>
                      </h3>
                      <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider text-center">{part.groups?.name || t('Generic Asset')}</p>
                    </div>

                    <div className="space-y-2 bg-slate-50/50 p-3 rounded-xl border border-slate-100/50">
                      <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-widest text-slate-400">
                        <span className="flex items-center gap-1"><Hash className="h-2.5 w-2.5" /> {t('Tag')}</span>
                        <span className="text-slate-900 font-mono">{part.item_code}</span>
                      </div>
                      <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-widest text-slate-400">
                        <span className="flex items-center gap-1"><User className="h-2.5 w-2.5" /> {t('Owner')}</span>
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
                          <Trash2 className="h-3.5 w-3.5 mr-1.5 opacity-40" /> {t('Retired')}
                        </Button>
                      ) : part.owner ? (
                        <Button 
                          variant="outline"
                          className="w-full h-9 rounded-xl border-blue-200 bg-blue-50/50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 font-bold text-[9px] uppercase tracking-widest shadow-sm active:scale-95 transition-all"
                          onClick={() => { setSelectedPart(part); setCheckinOpen(true); }}
                        >
                          <ArrowDownLeft className="h-3.5 w-3.5 mr-1.5" /> {t('Return Asset')}
                        </Button>
                      ) : (
                        <Button 
                          className="w-full h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[9px] uppercase tracking-widest shadow-lg active:scale-95 transition-all"
                          onClick={() => { setSelectedPart(part); setCheckoutDialogOpen(true); }}
                        >
                          <ArrowUpRight className="h-3.5 w-3.5 mr-1.5" /> {t('Deploy Asset')}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <div className="col-span-full h-64 flex flex-col items-center justify-center bg-white/50 rounded-[2.5rem] border border-dashed border-slate-200">
                <Package className="h-10 w-10 text-slate-200 mb-2" />
                <p className="text-sm font-medium text-slate-400">{t('No assets matching current filters.')}</p>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2 px-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Inventory Scope')}</span>
              <span className="font-bold text-slate-900 text-center">{filteredAndSortedParts.length} {t('Records')}</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Rows:')}</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[60px] h-9 bg-white border-none shadow-sm rounded-xl font-bold text-[10px]"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 20, 50, 100].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest">{t('Previous')}</Button>
            <div className="h-8 px-4 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-[10px] tracking-widest shadow-inner">
              {t('Page')} {page} {t('of')} {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest">{t('Next')} &gt;</Button>
          </div>
        </div>
      </div>

      <Dialog open={isScannerOpen} onOpenChange={setScannerOpen}>
        <DialogContent className="max-w-3xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col max-h-[90vh]">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <ScanLine className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{t('Multi-Asset Scanner')}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">{t('Capture multiple hardware tags to populate the batch queue.')}</DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto p-8 space-y-8">
            <div className="relative aspect-video rounded-[2rem] overflow-hidden bg-slate-900 border-8 border-slate-50 shadow-2xl">
              <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
              <div className="absolute inset-0 pointer-events-none p-12 border-4 border-primary/20 rounded-[2rem]">
                <div className="w-full h-full relative border-2 border-white/10 rounded-2xl overflow-hidden">
                  <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-primary/40 animate-bounce shadow-[0_0_20px_rgba(var(--primary),0.5)]" />
                </div>
              </div>
              
              <div className="absolute bottom-6 right-6 z-30">
                <div 
                  className="size-14 rounded-full bg-primary text-white flex items-center justify-center text-xl font-bold shadow-2xl border-4 border-white animate-in zoom-in duration-300"
                  key={scannedCodes.size}
                >
                  {scannedCodes.size}
                </div>
              </div>
            </div>

            {scannedCodes.size > 0 && (
              <div className="space-y-3">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t('Captured Tags')} ({scannedCodes.size})</h4>
                <div className="flex flex-wrap gap-2">
                  {Array.from(scannedCodes).map(code => (
                    <Badge key={code} className="bg-white border-slate-200 text-slate-600 font-mono text-[10px] py-1.5 px-3 rounded-lg shadow-sm flex items-center gap-2 group">
                      {code}
                      <button onClick={() => setScannedCodes(prev => { const n = new Set(prev); n.delete(code); return n; })} className="hover:text-destructive transition-colors"><X className="h-3 w-3" /></button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="bg-slate-50 p-6 border-t border-slate-100 flex items-center justify-between">
            <Button variant="ghost" onClick={() => { stopScanner(); setScannerOpen(false); setScannedCodes(new Set()); }} className="rounded-xl font-bold text-xs uppercase tracking-widest h-12">{t('Cancel Session')}</Button>
            <Button onClick={handleDoneScanning} disabled={scannedCodes.size === 0} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg">
              {t('Finalize Batch')} ({scannedCodes.size}) <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isSaveViewDialogOpen} onOpenChange={setSaveViewDialogOpen}>
        <DialogContent className="rounded-[2rem] border-none shadow-2xl p-8">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{t('Save Current View')}</DialogTitle>
            <DialogDescription className="font-medium text-slate-500">
              {t('Preserve your current column selection and scaling as a reusable template.')}
            </DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-2">
            <Label htmlFor="viewName" className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">{t('Save View Layout')}</Label>
            <Input 
              id="viewName" 
              placeholder="e.g. IT Audit Workspace" 
              value={newViewName} 
              onChange={(e) => setNewViewName(e.target.value)} 
              className="h-12 rounded-xl bg-slate-50 border-slate-100"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setSaveViewDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase tracking-widest">{t('Reset')}</Button>
            <Button onClick={handleSaveView} disabled={!newViewName.trim()} className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase h-12 shadow-lg">{t('Save View')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
            <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
              <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">{t('New Asset')}</DialogTitle></DialogHeader>
            </div>
            <div className="p-8 overflow-y-auto flex-1">
              <CreatePartForm onPartCreated={handleActionComplete} tableName="asset_parts" />
            </div>
          </DialogContent>
      </Dialog>

      <ImportDialog isOpen={isImportDialogOpen} onOpenChange={setImportDialogOpen} onImported={handleActionComplete} tableName="asset_parts" templateFileName="template.csv" columns={visibleColumns} />

      {selectedPart && (
        <>
          <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">{t('Edit Asset')}</DialogTitle></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <EditPartForm part={selectedPart} onPartUpdated={handleActionComplete} tableName="asset_parts" />
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isCheckoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-3xl font-serif font-bold text-slate-900">{t('Deploy Asset')}</DialogTitle></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <CheckoutForm part={selectedPart} onCheckout={handleActionComplete} tableName="asset_parts" />
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isCheckinDialogOpen} onOpenChange={setCheckinOpen}>
            <DialogContent className="max-w-3xl max-h-[90vh] rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader><DialogTitle className="text-2xl font-serif font-bold text-slate-900">{t('Return Asset')}</DialogTitle></DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <CheckinForm part={selectedPart} onCheckin={handleActionComplete} tableName="asset_parts" />
              </div>
            </DialogContent>
          </Dialog>

          <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogContent className="rounded-[2.5rem] border-none shadow-2xl p-10">
              <AlertDialogHeader className="space-y-4">
                <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0"><Trash2 className="h-8 w-8 text-destructive" /></div>
                <div className="space-y-2">
                  <AlertDialogTitle className="text-2xl font-bold text-slate-900">{t('Delete Asset?')}</AlertDialogTitle>
                  <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">{t('This will remove')} <strong>"{selectedPart.item_name}"</strong> {t('from the database. This action is final.')}</AlertDialogDescription>
                </div>
              </AlertDialogHeader>
              <AlertDialogFooter className="mt-10 gap-3">
                <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200 transition-colors">{t('Reset')}</AlertDialogCancel>
                <AlertDialogAction onClick={() => {
                    if (selectedPart) {
                        supabase.from('asset_parts').delete().eq('id', selectedPart.id).then(({error}) => {
                            if (error) toast({title: t("Error"), variant: "destructive"});
                            else handleActionComplete();
                        });
                    }
                    setDeleteDialogOpen(false);
                }} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg shadow-destructive/20">{t('Delete Permanently')}</AlertDialogAction>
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
        <Suspense fallback={<AppLayout session={null}><AssetSkeleton /></AppLayout>}>
            <AssetPageContent />
        </Suspense>
    );
}
