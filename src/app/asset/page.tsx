
'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, Project, Category } from '@/types';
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
  Loader2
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
    { id: 'notes', label: 'Notes', visible: true, sortable: true },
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
    { id: 'location_details', label: 'Location Details', visible: true, sortable: true },
  ];

const COLUMN_STORAGE_KEY = 'assetColumnsOrder_v2';
const COLUMN_TEMPLATES_KEY = 'assetColumnTemplates_v1';

type ColumnTemplate = {
  id: string;
  name: string;
  columns: { id: string; visible: boolean }[];
};

export default function AssetPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isImportDialogOpen, setImportDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isCheckoutDialogOpen, setCheckoutDialogOpen] = useState(false);
  const [isCheckinDialogOpen, setCheckinDialogOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [categoryFilter, setProjectCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const router = useRouter();
  const { toast } = useToast();

  const [columns, setColumns] = useState(initialColumns);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Column Template State
  const [savedTemplates, setSavedTemplates] = useState<ColumnTemplate[]>([]);
  const [isSaveTemplateDialogOpen, setSaveTemplateDialogOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('default');

  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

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

      const savedTmpl = localStorage.getItem(COLUMN_TEMPLATES_KEY);
      if (savedTmpl) {
        setSavedTemplates(JSON.parse(savedTmpl));
      }
    } catch (e) {
      console.error("Failed to load configs from localStorage", e);
    }
    setIsInitialLoad(false);
  }, []);

  useEffect(() => {
    if (!isInitialLoad) {
      try {
        localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(columns.map(({ id, visible }) => ({ id, visible }))));
      } catch(e) {
        console.error("Failed to save columns config", e);
      }
    }
  }, [columns, isInitialLoad]);

  const handleSaveTemplate = () => {
    if (!newTemplateName.trim()) return;
    const newTemplate: ColumnTemplate = {
      id: crypto.randomUUID(),
      name: newTemplateName.trim(),
      columns: columns.map(c => ({ id: c.id, visible: c.visible }))
    };
    const updated = [...savedTemplates, newTemplate];
    setSavedTemplates(updated);
    localStorage.setItem(COLUMN_TEMPLATES_KEY, JSON.stringify(updated));
    setNewTemplateName('');
    setSaveTemplateDialogOpen(false);
    setSelectedTemplateId(newTemplate.id);
    toast({ title: 'Template Saved', description: `"${newTemplate.name}" has been created.` });
  };

  const handleApplyTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    if (templateId === 'default') {
      setColumns(initialColumns);
      toast({ title: 'Default View Applied' });
      return;
    }
    const template = savedTemplates.find(t => t.id === templateId);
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
    const updated = savedTemplates.filter(t => t.id !== id);
    setSavedTemplates(updated);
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


  // Pagination state
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  // Sorting state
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
        .neq('status', 'Disposed')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setParts(data);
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
    setCheckinDialogOpen(false);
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
            case 'color_name': value = (part as any).colors?.name; break;
            case 'department_name': value = part.departments?.name; break;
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
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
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
    setCheckinDialogOpen(true);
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

      const projectMatch = projectFilter === 'all' || part.project_id === projectFilter;
      const categoryMatch = categoryFilter === 'all' || part.groups?.category_id === categoryFilter;
      
      const partStatus = getPartStatus(part);
      const statusMatch = statusFilter === 'all' || partStatus === statusFilter;

      return searchMatch && projectMatch && categoryMatch && statusMatch;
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
            case 'color_name': return (part as any).colors?.name;
            case 'department_name': return part.departments?.name;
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
        
        // Date sorting
        if (['record_date', 'created_at', 'purchase_date', 'receive_date', 'expire_date', 'warranty_expiry'].includes(sortColumn)) {
            const dateA = new Date(aValue).getTime();
            const dateB = new Date(bValue).getTime();
            return sortDirection === 'asc' ? dateA - dateB : dateB - dateA;
        }

        return 0;
      });
    }

    return filtered;
  }, [parts, searchQuery, projectFilter, categoryFilter, statusFilter, sortColumn, sortDirection]);
  
  const availableCount = useMemo(() => {
    return filteredAndSortedParts.filter(part => !part.owner).length;
  }, [filteredAndSortedParts]);

  const deployedCount = useMemo(() => {
    return filteredAndSortedParts.filter(part => !!part.owner).length;
  }, [filteredAndSortedParts]);

  // Pagination logic
  const paginatedParts = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAndSortedParts.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAndSortedParts, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedParts.length / rowsPerPage);
  
  const renderCellContent = (part: SparePart, columnId: string) => {
    switch (columnId) {
      case 'image_url': return <Link href={`/asset/${part.id}`}><img src={part.image_url || 'https://placehold.co/60'} alt={part.item_name || 'Part image'} className="w-10 h-10 object-cover rounded-md transition-opacity hover:opacity-80" /></Link>;
      case 'item_code': return <Link href={`/asset/${part.id}`} className="font-medium text-primary hover:underline">{part.item_code || 'N/A'}</Link>;
      case 'item_name': return <span className="font-medium">{part.item_name || 'N/A'}</span>;
      case 'category_name': return part.groups?.categories?.name || 'N/A';
      case 'group_name': return part.groups?.name || 'N/A';
      case 'type_name': return part.types?.name || 'N/A';
      case 'color_name': return (part as any).colors?.name || 'N/A';
      case 'department_name': return part.departments?.name || 'N/A';
      case 'owner': return part.owner || 'N/A';
      case 'location_details': return part.location_details || 'N/A';
      case 'location_name': return part.locations?.name || 'N/A';
      case 'stock_name': return part.stocks ? `${part.stocks.name} (${part.stocks.code})` : 'N/A';
      case 'opening_balance_quantity': return part.opening_balance_quantity || 0;
      case 'opening_balance_value': return part.opening_balance_value || 0;
      case 'received_quantity': return part.received_quantity || 0;
      case 'total_quantity': return part.total_quantity || 0;
      case 'unit_of_measure': return part.uom?.name || 'N/A';
      case 'original_currency': return part.original_currency || 'N/A';
      case 'monthly_received_value': return part.monthly_received_value || 0;
      case 'cumulative_received_value': return part.cumulative_received_value || 0;
      case 'exchange_rate': return (part.exchange_rate !== null && part.exchange_rate !== undefined) ? part.exchange_rate.toLocaleString('en-US') : 'N/A';
      case 'equivalent_in_usd': return part.equivalent_in_usd !== null ? formatCurrency(part.equivalent_in_usd, 'USD') : 'N/A';
      case 'unit_price_usd': return `$${(part.unit_price_usd || 0).toFixed(2)}`;
      case 'issued_quantity': return part.issued_quantity || 0;
      case 'issued_value_usd': return part.issued_value_usd || 0;
      case 'remaining_quantity': return part.remaining_quantity || 0;
      case 'remaining_value_usd': return part.remaining_value_usd || 0;
      case 'item_barcode': return part.item_barcode || 'N/A';
      case 'recorded_by': return part.recorded_by || 'N/A';
      case 'record_date': return part.record_date ? new Date(part.record_date).toLocaleDateString() : 'N/A';
      case 'asset_po_number': return part.asset_po_number || 'N/A';
      case 'purchase_value': return part.purchase_value !== null ? formatCurrency(part.purchase_value, part.original_currency) : 'N/A';
      case 'purchase_date': return part.purchase_date ? new Date(part.purchase_date).toLocaleDateString() : 'N/A';
      case 'receive_date': return part.receive_date ? new Date(part.receive_date).toLocaleDateString() : 'N/A';
      case 'expire_date': return part.expire_date ? new Date(part.expire_date).toLocaleDateString() : 'N/A';
      case 'manufacturer': return part.manufacturer || 'N/A';
      case 'useful_life': {
        const life = part.useful_life || part.groups?.useful_life;
        return <span>{life ? `${life} Years` : 'N/A'}</span>;
      }
      case 'model_number': return part.model_number || 'N/A';
      case 'supplier': return part.supplier || 'N/A';
      case 'minimum_quantity': return part.minimum_quantity || 0;
      case 'cpu': return part.cpu || 'N/A';
      case 'gpu': return part.gpu || 'N/A';
      case 'operating_system': return part.operating_system || 'N/A';
      case 'ram': return part.ram || 'N/A';
      case 'screen_size': return part.screen_size || 'N/A';
      case 'storage_size': return part.storage_size || 'N/A';
      case 'floor_name': return part.floors?.name || 'N/A';
      case 'condition': return part.condition || 'N/A';
      case 'notes': return part.notes || 'N/A';
      case 'asset_name': return part.asset_name || 'N/A';
      case 'serial_number': return part.serial_number || 'N/A';
      case 'warranty_period': return part.warranty_period ? `${part.warranty_period} Months` : 'N/A';
      case 'warranty_expiry': return part.warranty_expiry ? new Date(part.warranty_expiry).toLocaleDateString() : 'N/A';
      case 'order_number': return part.order_number || 'N/A';
      case 'project_name': return part.projects?.name || 'N/A';
      case 'size': return part.size || 'N/A';
      case 'license_plate': return part.license_plate || 'N/A';
      case 'engine_no': return part.engine_no || 'N/A';
      case 'vin': return part.vin || 'N/A';
      case 'brand': return part.brand || 'N/A';
      case 'vehicle_model': return part.vehicle_model || 'N/A';
      case 'year': return part.year || 'N/A';
      case 'mileage': return part.mileage ? `${part.mileage.toLocaleString()} km` : 'N/A';
      case 'checkout_in': {
        if (part.owner) {
          return (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => openCheckinDialog(part)}
              className="h-8 px-3 rounded-full border-blue-200 bg-blue-50/50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 font-semibold transition-all shadow-sm"
            >
              Check in
            </Button>
          );
        }
        const isNotDeployable = ['Being Repaired', 'Broken', 'Lost or Stolen', 'Disposed'].includes(part.status || '');
        return (
          <Button 
            variant="outline" 
              size="sm" 
            onClick={() => openCheckoutDialog(part)} 
            disabled={isNotDeployable}
            className="h-8 px-3 rounded-full border-green-200 bg-green-50/50 text-green-600 hover:bg-green-100 hover:text-green-700 font-semibold transition-all shadow-sm"
          >
            Check out
          </Button>
        );
      }
      case 'status': {
        const AssetStatus = ({ part }: { part: SparePart }) => {
          const { owner, status } = part;

          if (owner) {
            const isLocation = allLocations.some(loc => loc.name === owner);
            return (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-sm font-medium text-primary">
                <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                <span>Deployed to</span>
                {isLocation ? <MapPin className="ml-1 h-3.5 w-3.5" /> : <User className="ml-1 h-3.5 w-3.5" />}
                <span>{owner}</span>
              </div>
            );
          }
          
          const assetStatus = status || 'Ready to Deploy';

          switch (assetStatus) {
            case 'Lost or Stolen':
            case 'Being Repaired':
            case 'Broken':
            case 'Disposed':
              return (
                 <div className="inline-flex items-center gap-1.5 rounded-md bg-destructive/10 px-2 py-1 text-sm font-medium text-destructive">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-destructive" />
                  <span>{assetStatus}</span>
                </div>
              );
            case 'Ready to Deploy':
            default:
              return (
                <div className="inline-flex items-center gap-1.5 rounded-md bg-chart-2/10 px-2 py-1 text-sm font-medium text-chart-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-chart-2" />
                  <span>{assetStatus}</span>
                </div>
              );
          }
        };

        return <AssetStatus part={part} />;
      }
      default: return null;
    }
  };


  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <AssetSkeleton />
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">All Assets ({filteredAndSortedParts.length})</h1>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="border-transparent bg-success/10 text-success hover:bg-success/20">Available: {availableCount}</Badge>
              <Badge variant="outline" className="border-transparent bg-primary/10 text-primary hover:bg-primary/20">Deployed: {deployedCount}</Badge>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <Button onClick={() => setCreateDialogOpen(true)} className="flex-1 md:flex-none shadow-sm">
              <PlusCircle className="mr-2 h-4 w-4" />
              Create
            </Button>
            <Button variant="outline" onClick={() => setImportDialogOpen(true)} className="flex-1 md:flex-none shadow-sm">
              <Upload className="mr-2 h-4 w-4" />
              Import
            </Button>
            <Button variant="outline" onClick={handleExport} className="flex-1 md:flex-none shadow-sm">
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="flex-1 md:flex-none shadow-sm">
                  <Columns className="mr-2 h-4 w-4" />
                  Columns
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="h-96">
                <ScrollArea className="h-full">
                {columns.map(col => (
                  <DropdownMenuCheckboxItem 
                    key={col.id}
                    checked={col.visible} 
                    onCheckedChange={(value) => handleColumnVisibilityChange(col.id, value)}
                    onSelect={(e) => e.preventDefault()}
                  >
                    {col.label}
                  </DropdownMenuCheckboxItem>
                ))}
                </ScrollArea>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="flex items-center gap-4 mb-4 flex-wrap">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search by code, name, type, owner..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full max-w-sm"
                />
            </div>
            <div className="w-full max-w-[200px]">
              <Select value={projectFilter} onValueChange={setProjectFilter}>
                  <SelectTrigger>
                      <SelectValue placeholder="All Projects" />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">All Projects</SelectItem>
                      {allProjects.map(proj => (
                          <SelectItem key={proj.id} value={proj.id}>
                              {proj.name}
                          </SelectItem>
                      ))}
                  </SelectContent>
              </Select>
            </div>
            <div className="w-full max-w-[200px]">
              <Select value={categoryFilter} onValueChange={setProjectCategoryFilter}>
                  <SelectTrigger>
                      <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {allCategories.map(cat => (
                          <SelectItem key={cat.id} value={cat.id}>
                              {cat.name}
                          </SelectItem>
                      ))}
                  </SelectContent>
              </Select>
            </div>
             <div className="w-full max-w-[200px]">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                      <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="Deployed">Deployed</SelectItem>
                      <SelectItem value="Ready to Deploy">Ready to Deploy</SelectItem>
                      <SelectItem value="Lost or Stolen">Lost or Stolen</SelectItem>
                      <SelectItem value="Being Repaired">Being Repaired</SelectItem>
                      <SelectItem value="Broken">Broken</SelectItem>
                  </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="w-[200px] justify-between font-normal">
                    <div className="flex items-center">
                      <List className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="truncate">
                        {selectedTemplateId === 'default' ? 'Default View' : 
                         selectedTemplateId === 'custom' ? 'Custom (Unsaved)' : 
                         savedTemplates.find(t => t.id === selectedTemplateId)?.name || 'Select Template'}
                      </span>
                    </div>
                    <ChevronDown className="h-4 w-4 opacity-50" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-[200px]">
                  <DropdownMenuItem onClick={() => handleApplyTemplate('default')}>
                    Default View
                  </DropdownMenuItem>
                  {selectedTemplateId === 'custom' && (
                    <DropdownMenuItem disabled className="text-xs italic text-muted-foreground">
                      Custom (Unsaved)
                    </DropdownMenuItem>
                  )}
                  {savedTemplates.length > 0 && <DropdownMenuSeparator />}
                  {savedTemplates.map(tmpl => (
                    <div key={tmpl.id} className="flex items-center justify-between group px-2 py-1.5 hover:bg-accent hover:text-accent-foreground cursor-pointer rounded-sm" onClick={() => handleApplyTemplate(tmpl.id)}>
                      <span className="flex-grow truncate text-sm">{tmpl.name}</span>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive/20"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTemplate(e, tmpl.id);
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button 
                variant="outline" 
                size="icon" 
                onClick={() => setSaveTemplateDialogOpen(true)}
                title="Save Current Columns as Template"
              >
                <Save className="h-4 w-4" />
              </Button>
            </div>
        </div>
        <div className="rounded-md border bg-card shadow-sm">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                    {visibleColumns.map((column) => (
                      <SortableHeader key={column.id} id={column.id} label={column.label} onSort={handleSort} sortable={column.sortable} />
                    ))}
                  </SortableContext>
                  <TableHead className="text-right pr-6 uppercase text-[10px] font-bold tracking-widest text-muted-foreground">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={visibleColumns.length + 1} className="h-24 text-center">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ) : paginatedParts.length > 0 ? (
                  paginatedParts.map((part) => (
                    <TableRow key={part.id} className="group hover:bg-muted/30 transition-colors">
                      {visibleColumns.map(column => (
                        <TableCell key={column.id} className="py-3">
                          {renderCellContent(part, column.id)}
                        </TableCell>
                      ))}
                      <TableCell className="text-right pr-6 py-3">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(part)} className="h-8 w-8">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(part)} className="h-8 w-8 text-destructive hover:bg-destructive/10">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={visibleColumns.length + 1} className="h-24 text-center text-muted-foreground">
                      No asset parts found matching your criteria.
                    </TableCell>
                  </TableRow>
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
                <Select
                    value={String(rowsPerPage)}
                    onValueChange={(value) => {
                        setRowsPerPage(Number(value));
                        setPage(1);
                    }}
                >
                    <SelectTrigger className="w-20 h-8">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="25">25</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                        <SelectItem value="100">100</SelectItem>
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
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                </Button>
          </div>
        </div>
      </div>

      <Dialog open={isSaveTemplateDialogOpen} onOpenChange={setSaveTemplateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Column Template</DialogTitle>
            <DialogDescription>
              Save the current column visibility and order as a template for quick access.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="templateName">Template Name</Label>
            <Input 
              id="templateName" 
              placeholder="e.g. IT Specs View" 
              value={newTemplateName} 
              onChange={(e) => setNewTemplateName(e.target.value)} 
              className="mt-2"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveTemplateDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveTemplate} disabled={!newTemplateName.trim()}>Save Template</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

       <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create New Asset</DialogTitle>
              <DialogDescription>
                Fill out the form below to register a new asset.
              </DialogDescription>
            </DialogHeader>
            <CreatePartForm onPartCreated={handlePartCreated} tableName="asset_parts" />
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
        <Dialog 
          open={isEditDialogOpen} 
          onOpenChange={(open) => {
            setEditDialogOpen(open);
            if (!open) setSelectedPart(null);
          }}
        >
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Asset Part</DialogTitle>
              <DialogDescription>
                Update the details for "{selectedPart.item_name}".
              </DialogDescription>
            </DialogHeader>
            <EditPartForm
              part={selectedPart}
              onPartUpdated={handlePartUpdated}
              tableName="asset_parts"
            />
          </DialogContent>
        </Dialog>
      )}

      {selectedPart && (
        <Dialog 
          open={isCheckoutDialogOpen} 
          onOpenChange={(open) => {
            setCheckoutDialogOpen(open);
            if (!open) setSelectedPart(null);
          }}
        >
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Checkout: {selectedPart.item_name}</DialogTitle>
              <DialogDescription>
                Fill out the form below to checkout this asset.
              </DialogDescription>
            </DialogHeader>
            <CheckoutForm part={selectedPart} onCheckout={handleCheckout} tableName="asset_parts" />
          </DialogContent>
        </Dialog>
      )}

      {selectedPart && (
        <Dialog 
          open={isCheckinDialogOpen} 
          onOpenChange={(open) => {
            setCheckinDialogOpen(open);
            if (!open) setSelectedPart(null);
          }}
        >
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Check-in Asset: {selectedPart.item_name}</DialogTitle>
              <DialogDescription>Review the current checkout details and check the asset back into inventory.</DialogDescription>
            </DialogHeader>
            <CheckinForm part={selectedPart} onCheckin={handleCheckin} tableName="asset_parts" />
          </DialogContent>
      </Dialog>
      )}

      <AlertDialog 
        open={isDeleteDialogOpen} 
        onOpenChange={(open) => {
          setDeleteDialogOpen(open);
          if (!open) setSelectedPart(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the part
              "{selectedPart?.item_name}" from the database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
