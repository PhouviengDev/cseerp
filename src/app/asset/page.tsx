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
  ArrowUp,
  ArrowDown,
  GripVertical,
  Columns,
  ArrowRight,
  Package,
  ArrowRightLeft,
  ImagePlus,
  Calendar as CalendarIcon,
  Users,
  ShieldAlert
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
    { id: 'image_url', label: 'Image', visible: true, sortable: true },
    { id: 'project_name', label: 'Project Name', visible: true, sortable: true },
    { id: 'item_code', label: 'Item Code', visible: true, sortable: true },
    { id: 'item_name', label: 'Item Name', visible: true, sortable: true },
    { id: 'checkout_in', label: 'Checkout/In', visible: true, sortable: true },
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
  onSort: (id: string) => void, 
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
                <div className="flex items-center justify-center gap-1.5 w-full h-full px-4 transition-colors group/btn cursor-pointer">
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 group-hover/btn:text-slate-700 text-center whitespace-normal break-words leading-tight transition-colors">
                    {t(label)}
                  </span>
                  <ArrowUpDown className="h-3 w-3 text-slate-300 opacity-0 group-hover/btn:opacity-100 transition-opacity shrink-0" />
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
  const { t, language } = useLanguage();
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
  const [isLayoutOpen, setLayoutOpen] = useState(false);

  const router = useRouter();
  const { toast } = useToast();

  const deployedAssetsCount = useMemo(() => 
    parts.filter(p => !!p.owner || p.status === 'Deployed' || p.status === 'In Use').length, 
    [parts]
  );
  const readyAssetsCount = useMemo(() => 
    parts.filter(p => !p.owner && (p.status === 'Ready to Deploy' || p.status === 'Available' || !p.status)).length, 
    [parts]
  );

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
    } catch (err: any) {
      if (err?.name === 'NotFoundError') {
        console.warn('No camera device found on this system.');
        toast({ 
          title: "Camera Not Found", 
          description: "No camera device found on this system. You can enter or search asset tags manually.", 
          variant: "destructive" 
        });
      } else {
        console.warn('Scanner error:', err);
        toast({ 
          title: "Scanner Error", 
          description: "Failed to initialize camera. Please check permissions.", 
          variant: "destructive" 
        });
      }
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
            case 'checkout_in': return part.owner ? 'In' : 'Out';
            case 'image_url': return part.image_url ? '1' : '0';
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
      case 'image_url': 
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
                    <p className="text-xs font-bold text-slate-800 truncate">{part.item_name || 'Asset'}</p>
                    <p className="text-[10px] font-mono text-slate-400 mt-0.5">{part.item_code || ''}</p>
                    <Link 
                      href={`/asset/${part.id}`} 
                      className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold text-primary hover:underline"
                    >
                      <span>{t('View Asset Details')}</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </PopoverContent>
              </Popover>
            ) : (
              <Link href={`/asset/${part.id}`} className="flex justify-center">
                <div className="h-11 w-13 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 flex items-center justify-center text-slate-300 hover:border-slate-300 hover:text-slate-400 transition-colors">
                  <Package className="h-4 w-4" />
                </div>
              </Link>
            )}
          </div>
        );
      case 'item_code': 
        return (
          <Link href={`/asset/${part.id}`} className="inline-flex justify-center">
            <span className="font-mono text-xs font-semibold tracking-tight text-slate-700 bg-slate-100/80 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all px-3 py-1 rounded-xl border border-slate-200/60 shadow-2xs">
              {part.item_code || 'N/A'}
            </span>
          </Link>
        );
      case 'item_name': 
        return (
          <Link href={`/asset/${part.id}`} className="font-semibold text-xs text-slate-900 hover:text-blue-600 transition-colors block text-center truncate px-2 py-0.5 leading-relaxed">
            {part.item_name || 'N/A'}
          </Link>
        );
      case 'asset_description': 
        return <span className="text-xs text-slate-500 block text-center whitespace-normal break-words px-2 leading-snug">{part.asset_description || '—'}</span>;
      case 'additional_information': 
        return <span className="text-xs text-slate-500 block text-center whitespace-normal break-words px-2 leading-snug">{part.additional_information || '—'}</span>;
      case 'category_code': 
        return <span className="text-xs font-mono font-semibold text-slate-500 block text-center">{part.groups?.categories?.code || '—'}</span>;
      case 'category_name': 
        return <span className="text-xs font-medium text-slate-700 block text-center">{part.groups?.categories?.name || 'N/A'}</span>;
      case 'group_code': 
        return <span className="text-xs font-mono text-slate-500 block text-center truncate px-2">{part.groups?.code || '—'}</span>;
      case 'group_name': 
        return <span className="text-xs font-medium text-slate-700 block text-center truncate px-2">{part.groups?.name || '—'}</span>;
      case 'type_code': 
        return <span className="text-xs font-mono text-slate-500 block text-center truncate px-2">{part.types?.code || '—'}</span>;
      case 'type_name': 
        return <span className="text-xs font-medium text-slate-700 block text-center truncate px-2">{part.types?.name || '—'}</span>;
      case 'location_code': 
        return <span className="text-xs font-mono text-slate-500 block text-center truncate px-2">{part.locations?.code || '—'}</span>;
      case 'location_name': 
        return <span className="text-xs font-medium flex items-center justify-center gap-1.5 truncate px-2 text-slate-700"><MapPin className="h-3.5 w-3.5 text-slate-400" /> {part.locations?.name || 'N/A'}</span>;
      case 'department_code': 
        return <span className="text-xs font-mono text-slate-500 block text-center truncate px-2">{part.departments?.code || '—'}</span>;
      case 'department_name': 
        return <span className="text-xs font-medium text-slate-700 block text-center truncate px-2">{part.departments?.name || '—'}</span>;
      case 'project_code': 
        return <span className="text-xs font-mono text-slate-500 block text-center truncate px-2">{part.projects?.code || '—'}</span>;
      case 'project_name': 
        return <span className="text-xs font-semibold text-slate-800 block text-center truncate px-2">{part.projects?.name || '—'}</span>;
      case 'floor_code': 
        return <span className="text-xs font-mono text-slate-500 block text-center truncate px-2">{part.floors?.code || '—'}</span>;
      case 'floor_name': 
        return <span className="text-xs font-medium text-slate-700 block text-center truncate px-2">{part.floors?.name || '—'}</span>;
      case 'color_code': 
        return <span className="text-xs font-mono text-slate-500 block text-center truncate px-2">{(part as any).colors?.code || '—'}</span>;
      case 'color_name': 
        return <span className="text-xs font-medium text-slate-700 block text-center truncate px-2">{(part as any).colors?.name || '—'}</span>;
      case 'floor_id': 
        return <span className="text-xs font-medium text-slate-700 block text-center truncate px-2">{part.floors?.name || '—'}</span>;
      case 'useful_life': 
        return <span className="text-xs font-medium text-slate-700 block text-center px-2">{part.useful_life || part.groups?.useful_life || '—'}</span>;
      case 'original_currency': 
        return <span className="text-xs font-semibold text-slate-700 block text-center truncate px-2">{(part.original_currency) || '—'}</span>;
      case 'unit_of_measure': 
        return <span className="text-xs font-medium text-slate-700 block text-center truncate px-2">{(part as any).uom?.name || '—'}</span>;
      case 'purchase_date':
      case 'receive_date':
      case 'warranty_expiry':
      case 'end_of_life_date': {
        const dateVal = (part as any)[columnId];
        return <span className="text-xs font-medium text-slate-600 block text-center whitespace-nowrap font-mono tabular-nums">{dateVal ? format(new Date(dateVal), 'dd/MM/yyyy') : '—'}</span>;
      }
      case 'status': {
        const { owner, status } = part;
        if (owner) {
          return (
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50/90 text-blue-700 border border-blue-200/70 shadow-2xs">
                <span className="size-1.5 rounded-full bg-blue-600 ring-4 ring-blue-500/20 animate-pulse" />
                {t('Deployed')}
              </span>
            </div>
          );
        }
        if (status === 'Disposed') {
          return (
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50/90 text-rose-700 border border-rose-200/70 shadow-2xs">
                <span className="size-1.5 rounded-full bg-rose-600 ring-4 ring-rose-500/20" />
                {t('Disposed')}
              </span>
            </div>
          );
        }
        return (
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50/90 text-emerald-700 border border-emerald-200/70 shadow-2xs">
              <span className="size-1.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
              {t(status || 'Ready to Deploy')}
            </span>
          </div>
        );
      }
      case 'condition': {
        const cond = (part as any).condition;
        if (!cond) return <span className="text-xs text-slate-400 block text-center">—</span>;
        return (
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-slate-50 border border-slate-200/80 text-slate-700">
              <span className={cn(
                "size-1.5 rounded-full",
                cond === 'Good' || cond === 'New' || cond === 'Excellent' ? "bg-emerald-500" :
                cond === 'Old' || cond === 'Fair' ? "bg-amber-500" : "bg-rose-500"
              )} />
              {t(cond)}
            </span>
          </div>
        );
      }
      case 'checkout_in': {
        if (part.status === 'Disposed') {
          return <div className="flex justify-center"><span className="text-[11px] font-semibold text-slate-300 uppercase tracking-tight italic">{t('Retired')}</span></div>;
        }
        return (
          <div className="flex justify-center">
            {part.owner ? (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => { setSelectedPart(part); setCheckinOpen(true); }} 
                className="h-6.5 px-3.5 rounded-full border border-blue-200 bg-blue-50/80 text-blue-700 hover:bg-blue-100 hover:border-blue-300 font-bold text-xs shadow-2xs transition-all active:scale-95"
              >
                {language === 'lo' ? 'ຮັບຄືນ' : t('In')}
              </Button>
            ) : (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => { setSelectedPart(part); setCheckoutDialogOpen(true); }} 
                className="h-6.5 px-3.5 rounded-full border border-emerald-200 bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 font-bold text-xs shadow-2xs transition-all active:scale-95"
              >
                {language === 'lo' ? 'ກົດມອບ' : t('Out')}
              </Button>
            )}
          </div>
        );
      }
      case 'purchase_value': return <span className="font-mono text-xs font-semibold text-slate-700 block text-center tabular-nums">{part.purchase_value !== null ? formatCurrency(part.purchase_value, part.original_currency) : 'N/A'}</span>;
      case 'exchange_rate': return <span className="font-mono text-xs font-medium text-slate-600 block text-center tabular-nums">{part.exchange_rate !== null ? Number(part.exchange_rate).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 }) : '—'}</span>;
      case 'equivalent_in_usd': return <span className="font-mono text-xs font-bold text-slate-900 block text-center tabular-nums">{part.equivalent_in_usd !== null ? formatCurrency(part.equivalent_in_usd, 'USD') : 'N/A'}</span>;
      case 'owner': return <span className="text-xs font-semibold text-blue-600 block text-center truncate px-2">{part.owner || '—'}</span>;
      case 'location_details': return <span className="text-xs font-medium text-slate-600 block text-center truncate px-2">{(part as any).location_details || '—'}</span>;
      case 'department_id': return <span className="text-xs font-medium text-slate-600 block text-center truncate px-2">{part.departments?.name || '—'}</span>;
      default: return <span className="text-xs text-slate-600 block text-center whitespace-normal break-words px-2 leading-tight">{(part as any)[columnId] || '—'}</span>;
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

  const handleDeleteView = (viewId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const updated = savedViews.filter(v => v.id !== viewId);
    setSavedViews(updated);
    if (typeof window !== 'undefined') localStorage.setItem(COLUMN_TEMPLATES_KEY, JSON.stringify(updated));
    if (selectedViewId === viewId) {
      handleApplyView('default');
    }
    toast({ title: 'View Deleted' });
  };

  const handleColumnVisibilityChange = (columnId: string, checked: boolean) => {
    setColumns(prev => prev.map(col => col.id === columnId ? { ...col, visible: checked } : col));
    setSelectedViewId('custom');
  };

  const handleExportCSV = () => {
    const partsToExport = selectedIds.size > 0 
      ? filteredAndSortedParts.filter(p => selectedIds.has(p.id))
      : filteredAndSortedParts;

    if (!partsToExport.length) {
      toast({ 
        title: language === 'lo' ? 'ບໍ່ມີຂໍ້ມູນ' : 'No Data', 
        description: language === 'lo' ? 'ບໍ່ມີຂໍ້ມູນທີ່ຈະສົ່ງອອກ' : 'No records to export.', 
        variant: 'destructive' 
      });
      return;
    }

    const formatDateSafe = (dateVal: any) => {
      if (!dateVal) return '';
      if (typeof dateVal === 'string') {
        const match = dateVal.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
          return `${match[3]}/${match[2]}/${match[1]}`;
        }
      }
      try {
        const d = new Date(dateVal);
        if (!isNaN(d.getTime())) return format(d, 'dd/MM/yyyy');
      } catch (e) {}
      return String(dateVal);
    };

    // Filter out UI interactive columns and image URLs from CSV export
    const activeCols = columns.filter(c => 
      c.visible && 
      c.id !== 'image' && 
      c.id !== 'image_url' && 
      c.id !== 'checkout_in' && 
      c.id !== 'actions'
    );

    const exportData = partsToExport.map(part => {
      const obj: Record<string, any> = {};
      activeCols.forEach(col => {
        let val: any = (part as any)[col.id];
        if (col.id === 'category_name') val = part.groups?.categories?.name || (part as any).category_name;
        if (col.id === 'category_code') val = part.groups?.categories?.code || (part as any).category_code;
        if (col.id === 'group_name') val = part.groups?.name || (part as any).group_name;
        if (col.id === 'group_code') val = part.groups?.code || (part as any).group_code;
        if (col.id === 'project_name') val = part.projects?.name || (part as any).project_name;
        if (col.id === 'project_code') val = part.projects?.code || (part as any).project_code;
        if (col.id === 'location_name') val = part.locations?.name || (part as any).location_name;
        if (col.id === 'location_code') val = part.locations?.code || (part as any).location_code;
        if (col.id === 'type_name') val = part.types?.name || (part as any).type_name;
        if (col.id === 'type_code') val = part.types?.code || (part as any).type_code;
        if (col.id === 'department_name') val = part.departments?.name || (part as any).department_name;
        if (col.id === 'department_code') val = part.departments?.code || (part as any).department_code;
        if (col.id === 'floor_name') val = part.floors?.name || (part as any).floor_name;
        if (col.id === 'floor_code') val = part.floors?.code || (part as any).floor_code;
        if (col.id === 'color_name') val = (part as any).colors?.name || (part as any).color_name;
        if (col.id === 'color_code') val = (part as any).colors?.code || (part as any).color_code;
        if (col.id === 'unit_of_measure') val = (part as any).uom?.name || (part as any).unit_of_measure;
        if (col.id === 'department_id') val = part.departments?.name;
        if (col.id === 'floor_id') val = part.floors?.name;
        if (col.id === 'useful_life') val = part.useful_life || part.groups?.useful_life || '';
        
        if (col.id === 'status') {
          if (part.owner) {
            val = language === 'lo' ? 'ຖືກນໍາໃຊ້' : 'Deployed';
          } else if (part.status === 'Disposed') {
            val = language === 'lo' ? 'ປົດລະວາງ' : 'Disposed';
          } else {
            val = language === 'lo' ? (t(part.status || 'Ready to Deploy')) : (part.status || 'Ready to Deploy');
          }
        }

        if (col.id === 'condition' && val) {
          val = language === 'lo' ? t(val) : val;
        }
        
        const lowerId = col.id.toLowerCase();
        if (val && (lowerId.includes('date') || lowerId.includes('expiry') || lowerId === 'created_at' || lowerId === 'updated_at')) {
          val = formatDateSafe(val);
        }

        const headerTitle = language === 'lo' ? t(col.label) : col.label;
        obj[headerTitle] = val ?? '';
      });
      return obj;
    });

    const csv = Papa.unparse(exportData, {
      quotes: true,
      skipEmptyLines: true,
    });
    const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
    link.setAttribute('download', `Assets_Export_${timestamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ 
      title: language === 'lo' ? 'ສົ່ງອອກສຳເລັດ' : 'Export Successful', 
      description: language === 'lo' ? `ສົ່ງອອກຂໍ້ມູນຊັບສິນ ${partsToExport.length} ລາຍການເປັນ CSV ແລ້ວ` : `Exported ${partsToExport.length} assets to CSV.` 
    });
  };

  if (!mounted || loading || !session) return <AppLayout session={null}><AssetSkeleton /></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-3 sm:p-5 space-y-2 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">
            <span>{t('Assets')}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Physical Assets')}</span>
          </div>
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-2">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                {t('Physical Assets')}
              </h1>
            </div>
            <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto">
              <Button 
                variant="outline" 
                onClick={() => setScannerOpen(true)}
                className="h-8 px-3.5 rounded-xl bg-white border-none shadow-sm text-slate-700 font-bold text-[10px] uppercase tracking-widest hover:bg-slate-50 flex items-center gap-1.5 transition-all active:scale-95"
              >
                <ScanLine className="h-3.5 w-3.5 text-primary" /> 
                <span>{t('Scan')}</span>
              </Button>

              <Button 
                onClick={handleBulkProcessManual}
                variant="outline" 
                className={cn(
                  "h-8 px-3.5 rounded-xl font-bold text-[10px] uppercase tracking-widest shadow-sm flex items-center gap-1.5 transition-all border-none active:scale-95",
                  selectedIds.size > 0 
                    ? "bg-primary text-white hover:bg-primary/90" 
                    : "bg-white text-slate-700 hover:bg-slate-50"
                )}
              >
                <ArrowRightLeft className={cn("h-3.5 w-3.5", selectedIds.size > 0 ? "text-white" : "text-primary")} /> 
                <span>{t('Multi-Action')}</span> 
                {selectedIds.size > 0 && (
                  <span className="ml-1 bg-white/20 text-white rounded-md px-1.5 py-0.2 text-[9px] font-bold">
                    {selectedIds.size}
                  </span>
                )}
              </Button>

              <div className="flex items-center gap-1 p-0.5 bg-white/50 rounded-xl border border-white/60 shadow-sm">
                <input 
                  type="file" 
                  multiple 
                  accept="image/*" 
                  ref={fileInputRef} 
                  onChange={handleBulkImageUpload} 
                  className="hidden" 
                />
                <Button 
                  variant="ghost" 
                  size="icon"
                  disabled={isUploadingImages}
                  onClick={() => fileInputRef.current?.click()} 
                  className="size-7 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-all shadow-none" 
                  title={language === 'lo' ? 'ອັບໂຫລດຮູບພາບ' : "Bulk Map Images by Item Code"}
                >
                  {isUploadingImages ? <Loader2 className="h-3.5 w-3.5 text-primary animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
                </Button>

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
                <PlusCircle className="mr-2 h-4 w-4" /> {t('New')}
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
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Total Assets')}</p>
                <h3 className="text-2xl font-bold text-slate-900 tracking-tight leading-tight">{parts.length}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] bg-white/80 backdrop-blur-sm overflow-hidden group hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
            <CardContent className="py-2 px-3.5 flex items-center gap-3">
              <div className="size-9 bg-emerald-50 rounded-xl flex items-center justify-center transition-colors group-hover:bg-emerald-100/80 shadow-inner">
                <Users className="h-4.5 w-4.5 text-emerald-600" />
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Active Deployments')}</p>
                <h3 className="text-2xl font-bold text-emerald-600 tracking-tight leading-tight">
                  {deployedAssetsCount} <span className="text-sm font-semibold text-slate-300">/ {parts.length}</span>
                </h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] bg-white/80 backdrop-blur-sm overflow-hidden group hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
            <CardContent className="py-2 px-3.5 flex items-center gap-3">
              <div className="size-9 bg-blue-50 rounded-xl flex items-center justify-center transition-colors group-hover:bg-blue-100/80 shadow-inner">
                <Layers className="h-4.5 w-4.5 text-blue-600" />
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Ready to Deploy')}</p>
                <h3 className="text-2xl font-bold text-slate-900 tracking-tight leading-tight">{readyAssetsCount}</h3>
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
              placeholder={language === 'lo' ? "ຄົ້ນຫາດ້ວຍປ້າຍ, ຊື່, ຊີຣຽວ ຫຼື ສະຖານທີ່..." : t("Search by tag, name, serial or locations...")} 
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
                                  onClick={(e) => handleDeleteView(view.id, e)}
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



              {/* Date Filter Popover */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button 
                    variant="outline" 
                    className={cn(
                      "h-7 px-2.5 rounded-lg bg-white/60 border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-white flex items-center gap-1 shrink-0",
                      (receiveDateStart || receiveDateEnd) && "text-primary font-extrabold"
                    )}
                  >
                    <CalendarIcon className="h-3 w-3 text-primary" />
                    <span>{t('Date')}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-72 p-4 rounded-2xl border border-slate-100 shadow-2xl bg-white space-y-3 z-50" align="start">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <CalendarIcon className="h-3.5 w-3.5 text-blue-600" />
                      <span>{language === 'lo' ? 'ຊ່ວງວັນທີຮັບເຂົ້າ' : 'Receive Date Range'}</span>
                    </span>
                    {(receiveDateStart || receiveDateEnd) && (
                      <button 
                        type="button" 
                        onClick={() => { setReceiveDateStart(''); setReceiveDateEnd(''); }} 
                        className="text-[11px] text-blue-600 hover:underline font-semibold"
                      >
                        {language === 'lo' ? 'ລ້າງຄ່າ' : 'Clear'}
                      </button>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        {language === 'lo' ? 'ຈາກວັນທີ (From)' : 'Date From'}
                      </label>
                      <Input 
                        type="date" 
                        value={receiveDateStart} 
                        onChange={(e) => setReceiveDateStart(e.target.value)} 
                        className="h-9 bg-slate-50 border-slate-200 rounded-xl text-xs font-medium text-slate-800" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        {language === 'lo' ? 'ຫາວັນທີ (To)' : 'Date To'}
                      </label>
                      <Input 
                        type="date" 
                        value={receiveDateEnd} 
                        onChange={(e) => setReceiveDateEnd(e.target.value)} 
                        className="h-9 bg-slate-50 border-slate-200 rounded-xl text-xs font-medium text-slate-800" 
                      />
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {/* Filter Popover */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button 
                    variant="outline" 
                    className={cn(
                      "h-7 px-2.5 rounded-lg bg-white/60 border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-white flex items-center gap-1 shrink-0",
                      (selectedCategories.length > 0 || selectedGroups.length > 0 || selectedProjects.length > 0) && "text-primary font-extrabold"
                    )}
                  >
                    <FilterIcon className="h-3 w-3 text-primary" />
                    <span>{t('Filter')}</span>
                    {(selectedCategories.length > 0 || selectedGroups.length > 0 || selectedProjects.length > 0) && (
                      <span className="size-1.5 rounded-full bg-primary ml-0.5" />
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-0 border border-slate-100 shadow-2xl rounded-2xl overflow-hidden" align="end">
                  <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">{t('Refine Results')}</h3>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => { setSelectedCategories([]); setSelectedGroups([]); setSelectedProjects([]); setReceiveDateStart(''); setReceiveDateEnd(''); }} 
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
                      <Label className="text-xs font-semibold text-slate-600 ml-0.5">{t('Hardware Group')}</Label>
                      <Select value={selectedGroups[0] || 'all'} onValueChange={(v) => setSelectedGroups(v === 'all' ? [] : [v])}>
                        <SelectTrigger className="h-10 bg-slate-50 border border-slate-200 rounded-xl font-medium px-3 text-xs">
                          <SelectValue placeholder={t("All Groups")} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border border-slate-100 shadow-xl">
                          <SelectItem value="all" className="text-xs">{t('All Groups')}</SelectItem>
                          {allGroups.filter(g => selectedCategories.length === 0 || selectedCategories.includes(g.category_id!)).map(g => <SelectItem key={g.id} value={g.id} className="text-xs">{g.name}</SelectItem>)}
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
            <DndContext id="asset-column-reorder" sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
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
                          onSort={handleSort} 
                          sortable={true} 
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
                  {filteredAndSortedParts.length > 0 ? (
                    paginatedParts.map((part) => (
                      <TableRow 
                        key={part.id} 
                        className="group transition-colors duration-150 hover:bg-[#F9F8F5] border-b border-slate-100/70 last:border-0 h-16"
                      >
                        <TableCell className="px-4 py-1.5 text-center">
                          <Checkbox 
                            checked={selectedIds.has(part.id)} 
                            onCheckedChange={(checked) => handleToggleRow(part.id, !!checked)} 
                            className="rounded-full border-slate-300 data-[state=checked]:bg-primary data-[state=checked]:border-primary transition-all"
                          />
                        </TableCell>
                          {visibleColumns.map(column => (
                            <TableCell key={column.id} className="py-1 align-middle border-none">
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
                                title={t('Edit Record')}
                              >
                                <Edit className="h-3.5 w-3.5" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => { setSelectedPart(part); setDeleteDialogOpen(true); }} 
                                className="h-7.5 w-7.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all active:scale-95" 
                                title={t('Delete Asset')}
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
                              <p className="font-bold text-slate-900">{t('No assets found')}</p>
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
                  {/* Hero Showcase Image Area - Minimized height */}
                  <div className="relative w-full h-20 sm:h-22 bg-gradient-to-b from-slate-50/90 to-slate-100/50 flex items-center justify-center p-1.5 overflow-hidden border-b border-slate-100">
                    {/* Top Left: Checkbox */}
                    <div className="absolute top-1.5 left-1.5 z-10">
                      <div className="bg-white/90 backdrop-blur-md p-0.5 rounded shadow-2xs border border-white/80">
                        <Checkbox 
                          checked={selectedIds.has(part.id)} 
                          onCheckedChange={(checked) => handleToggleRow(part.id, !!checked)} 
                          className="rounded h-3 w-3 border-slate-300 data-[state=checked]:bg-primary"
                        />
                      </div>
                    </div>

                    {/* Top Right: Status Badge & Actions Dropdown */}
                    <div className="absolute top-1.5 right-1.5 z-10 flex items-center gap-1">
                      <Badge 
                        variant={part.status === 'Disposed' ? 'destructive' : part.owner ? 'default' : 'success'} 
                        className="text-[9px] font-bold tracking-wider px-1.5 py-0.5 border-none shadow-2xs backdrop-blur-md leading-none"
                      >
                        {language === 'lo'
                          ? (part.status === 'Disposed' ? 'ສະສາງ' : part.owner ? 'ຖືກນຳໃຊ້' : 'ພ້ອມໃຊ້ງານ')
                          : (part.status === 'Disposed' ? 'DISPOSED' : part.owner ? 'DEPLOYED' : (part.status?.toUpperCase() || 'READY TO DEPLOY'))
                        }
                      </Badge>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-5.5 w-5.5 rounded bg-white/90 backdrop-blur-md text-slate-500 hover:text-slate-800 shadow-2xs border border-white/80 hover:bg-white">
                            <MoreVertical className="h-3 w-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-xl border border-slate-100 shadow-xl w-40 p-1.5">
                          <DropdownMenuItem onClick={() => { setSelectedPart(part); setEditDialogOpen(true); }} className="rounded-lg text-xs py-2 cursor-pointer">
                            <Edit className="h-3.5 w-3.5 mr-2" />{t('Edit Record')}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator className="bg-slate-100 my-1" />
                          <DropdownMenuItem onClick={() => { setSelectedPart(part); setDeleteDialogOpen(true); }} className="rounded-lg text-xs py-2 text-rose-600 hover:bg-rose-50 cursor-pointer">
                            <Trash2 className="h-3.5 w-3.5 mr-2" />{t('Delete Asset')}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {/* Clear, Compact Image */}
                    <Link href={`/asset/${part.id}`} className="w-full h-full flex items-center justify-center">
                      {part.image_url ? (
                        <img 
                          src={part.image_url} 
                          alt={part.item_name || ''} 
                          className="h-full w-full object-contain filter drop-shadow-xs group-hover:scale-105 transition-transform duration-300" 
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-0.5 text-slate-300 group-hover:text-slate-400 transition-colors">
                          <Package className="h-7 w-7 stroke-[1.25]" />
                          <span className="text-[9px] font-medium tracking-wider uppercase text-slate-400">{t('No Photo')}</span>
                        </div>
                      )}
                    </Link>
                  </div>
                  
                  {/* Card Content - Minimized Spacing */}
                  <CardContent className="p-2.5 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="text-center">
                      <h3 className="font-bold text-slate-900 leading-tight group-hover:text-primary transition-colors line-clamp-1 text-[13px]">
                        <Link href={`/asset/${part.id}`}>{part.item_name}</Link>
                      </h3>
                      <p className="text-[9.5px] text-slate-400 font-semibold uppercase tracking-wider">{part.groups?.name || t('Generic Asset')}</p>
                    </div>

                    <div className="space-y-1 bg-slate-50/80 px-2 py-1.5 rounded-lg border border-slate-100 text-xs">
                      <div className="flex justify-between items-center text-[9.5px] font-medium text-slate-400">
                        <span className="flex items-center gap-1"><Hash className="h-2.5 w-2.5" /> {t('Tag')}</span>
                        <span className="text-slate-700 font-mono font-semibold">{part.item_code}</span>
                      </div>
                      <div className="flex justify-between items-center text-[9.5px] font-medium text-slate-400">
                        <span className="flex items-center gap-1"><User className="h-2.5 w-2.5" /> {t('Owner')}</span>
                        <span className="text-slate-700 truncate max-w-[130px] font-semibold">{part.owner || '—'}</span>
                      </div>
                    </div>

                    <div className="pt-0.5 mt-auto">
                      {part.status === 'Disposed' ? (
                        <Button 
                          disabled
                          variant="outline" 
                          className="w-full h-7 rounded-lg border-slate-200 bg-slate-50 text-slate-400 font-semibold text-[11px] shadow-none"
                        >
                          <Trash2 className="h-3 w-3 mr-1.5 opacity-40" /> {t('Retired')}
                        </Button>
                      ) : part.owner ? (
                        <Button 
                          variant="outline" 
                          onClick={() => { setSelectedPart(part); setCheckinOpen(true); }}
                          className="w-full h-7 rounded-lg border-blue-200 bg-blue-50/80 text-blue-700 hover:bg-blue-100 font-semibold text-[11px] shadow-none"
                        >
                          <ArrowDownLeft className="h-3 w-3 mr-1.5" /> {language === 'lo' ? 'ຮັບຄືນ' : t('Return to Stock')}
                        </Button>
                      ) : (
                        <Button 
                          variant="outline" 
                          onClick={() => { setSelectedPart(part); setCheckoutDialogOpen(true); }}
                          className="w-full h-7 rounded-lg border-emerald-200 bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100 font-semibold text-[11px] shadow-none"
                        >
                          <ArrowUpRight className="h-3 w-3 mr-1.5" /> {language === 'lo' ? 'ກົດມອບ' : t('Deploy Asset')}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <div className="col-span-full h-64 flex flex-col items-center justify-center bg-white/50 rounded-[2.5rem] border border-dashed border-slate-200">
                <Package className="h-10 w-10 text-slate-300 mb-2" />
                <p className="text-sm font-medium text-slate-400">{t('No assets matching current filters.')}</p>
              </div>
            )}
          </div>
        )}

        {/* Clean Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 bg-white/70 backdrop-blur-md py-2 px-5 rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)]">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Inventory')}</span>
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
          <DialogContent className="max-w-5xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED] [&>button]:hidden">
            <DialogHeader className="sr-only">
              <DialogTitle>{t('New Asset')}</DialogTitle>
            </DialogHeader>
            <CreatePartForm onPartCreated={handleActionComplete} tableName="asset_parts" onClose={() => setCreateDialogOpen(false)} />
          </DialogContent>
      </Dialog>

      <ImportDialog isOpen={isImportDialogOpen} onOpenChange={setImportDialogOpen} onImported={handleActionComplete} tableName="asset_parts" templateFileName="template.csv" columns={visibleColumns} />

      {selectedPart && (
        <>
          <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED]">
              <div className="bg-white px-5 sm:px-6 pt-2.5 pb-2 border-b border-slate-100 shrink-0 flex items-center justify-between">
                <DialogHeader className="space-y-0.5 text-left">
                  <div className="flex items-center gap-2.5">
                    <DialogTitle className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-tight">
                      {language === 'lo' ? 'ແກ້ໄຂຂໍ້ມູນຊັບສິນ' : 'Update Asset Record'}
                    </DialogTitle>
                    {selectedPart?.item_code && (
                      <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-mono font-bold text-[11px] border border-blue-100">
                        {selectedPart.item_code}
                      </span>
                    )}
                  </div>
                  <DialogDescription className="text-slate-500 font-medium text-xs leading-tight mt-0.5">
                    {language === 'lo' ? 'ປັບປຸງລາຍລະອຽດທາງເຕັກນິກ, ສະຖານທີ່ ແລະ ຂໍ້ມູນຕິດຕາມ' : 'Modify specifications, logistics, and tracking data for this asset.'}
                  </DialogDescription>
                </DialogHeader>
              </div>
              <div className="px-3 sm:px-4 pt-1 pb-3 overflow-y-auto flex-1">
                <EditPartForm part={selectedPart} onPartUpdated={handleActionComplete} tableName="asset_parts" onClose={() => setEditDialogOpen(false)} />
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isCheckoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED] [&>button]:hidden">
              <DialogHeader className="sr-only">
                <DialogTitle>{t('Deploy Asset')}</DialogTitle>
              </DialogHeader>
              <CheckoutForm part={selectedPart} onCheckout={handleActionComplete} tableName="asset_parts" onClose={() => setCheckoutDialogOpen(false)} />
            </DialogContent>
          </Dialog>

          <Dialog open={isCheckinDialogOpen} onOpenChange={setCheckinOpen}>
            <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED] [&>button]:hidden">
              <DialogHeader className="sr-only">
                <DialogTitle>{t('Return Asset')}</DialogTitle>
              </DialogHeader>
              <CheckinForm part={selectedPart} onCheckin={handleActionComplete} tableName="asset_parts" onClose={() => setCheckinOpen(false)} />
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
