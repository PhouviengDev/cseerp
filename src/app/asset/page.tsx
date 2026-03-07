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
  Loader2,
  Archive,
  CheckCircle2,
  Filter,
  Layers,
  ShieldCheck,
  Briefcase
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
    <TableHead ref={setNodeRef} style={style} {...attributes}>
        <div className="flex items-center gap-1">
            <span {...listeners} className="cursor-grab p-1">
                <GripVertical className="h-4 w-4 text-muted-foreground/40" />
            </span>
            {sortable ? (
                <Button variant="ghost" onClick={() => onSort(id)} className="px-2 py-1 -ml-1 text-[10px] uppercase font-bold tracking-widest hover:bg-transparent">
                {label}
                <ArrowUpDown className="ml-2 h-3 w-3 opacity-50" />
                </Button>
            ) : (
                <span className="font-bold text-[10px] uppercase tracking-widest px-2 opacity-70">{label}</span>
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

  const paginatedParts = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAndSortedParts.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAndSortedParts, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedParts.length / rowsPerPage);
  
  const renderCellContent = (part: SparePart, columnId: string) => {
    switch (columnId) {
      case 'image_url': return <Link href={`/asset/${part.id}`}><div className="size-12 rounded-xl border bg-muted/20 flex items-center justify-center overflow-hidden transition-all hover:scale-105 shadow-sm"><img src={part.image_url || 'https://placehold.co/100'} alt={part.item_name} className="h-full w-full object-cover" /></div></Link>;
      case 'item_code': return <Link href={`/asset/${part.id}`} className="font-bold text-foreground hover:text-primary transition-colors font-mono text-xs">{part.item_code || 'N/A'}</Link>;
      case 'item_name': return <span className="font-semibold text-sm">{part.item_name || 'N/A'}</span>;
      case 'category_name': return <span className="text-xs font-medium text-muted-foreground">{part.groups?.categories?.name || 'N/A'}</span>;
      case 'group_name': return <span className="text-xs font-medium text-muted-foreground">{part.groups?.name || 'N/A'}</span>;
      case 'type_name': return <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-tight bg-muted/30">{part.types?.name || 'N/A'}</Badge>;
      case 'color_name': return <span className="text-xs">{ (part as any).colors?.name || 'N/A' }</span>;
      case 'department_name': return <span className="text-xs">{part.departments?.name || 'N/A'}</span>;
      case 'owner': return <span className="text-xs font-medium text-primary">{part.owner || 'N/A'}</span>;
      case 'location_details': return <span className="text-xs italic text-muted-foreground max-w-[120px] truncate block">{part.location_details || 'N/A'}</span>;
      case 'location_name': return <span className="text-xs font-medium flex items-center gap-1"><MapPin className="h-3 w-3 text-muted-foreground" /> {part.locations?.name || 'N/A'}</span>;
      case 'stock_name': return <span className="text-xs">{part.stocks ? `${part.stocks.name} (${part.stocks.code})` : 'N/A'}</span>;
      case 'exchange_rate': return <span className="font-mono text-xs">{(part.exchange_rate !== null && part.exchange_rate !== undefined) ? part.exchange_rate.toLocaleString('en-US') : 'N/A'}</span>;
      case 'equivalent_in_usd': return <span className="font-mono text-xs font-bold text-foreground">{part.equivalent_in_usd !== null ? formatCurrency(part.equivalent_in_usd, 'USD') : 'N/A'}</span>;
      case 'purchase_value': return <span className="font-mono text-xs">{part.purchase_value !== null ? formatCurrency(part.purchase_value, part.original_currency) : 'N/A'}</span>;
      case 'purchase_date': return <span className="text-xs text-muted-foreground">{part.purchase_date ? format(new Date(part.purchase_date), 'MMM d, yyyy') : 'N/A'}</span>;
      case 'receive_date': return <span className="text-xs text-muted-foreground">{part.receive_date ? format(new Date(part.receive_date), 'MMM d, yyyy') : 'N/A'}</span>;
      case 'useful_life': return <span className="text-xs font-bold">{part.useful_life || part.groups?.useful_life ? `${part.useful_life || part.groups?.useful_life} Yrs` : 'N/A'}</span>;
      case 'serial_number': return <span className="font-mono text-xs text-muted-foreground">{part.serial_number || 'N/A'}</span>;
      case 'warranty_expiry': return <span className="text-xs font-medium">{part.warranty_expiry ? format(new Date(part.warranty_expiry), 'MMM d, yyyy') : 'N/A'}</span>;
      case 'project_name': return <span className="text-xs font-bold text-muted-foreground uppercase">{part.projects?.name || 'N/A'}</span>;
      case 'checkout_in': {
        if (part.owner) {
          return (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => openCheckinDialog(part)}
              className="h-8 px-3 rounded-full border-blue-200 bg-blue-50/50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 font-bold text-[10px] transition-all active:scale-95 shadow-sm"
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
            className="h-8 px-3 rounded-full border-green-200 bg-green-50/50 text-green-600 hover:bg-green-100 hover:text-green-700 font-bold text-[10px] transition-all active:scale-95 shadow-sm"
          >
            Check out
          </Button>
        );
      }
      case 'status': {
        const { owner, status } = part;
        if (owner) {
          const isLocation = allLocations.some(loc => loc.name === owner);
          return (
            <Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary text-[10px] font-bold uppercase rounded-md py-0.5">
              {isLocation ? <MapPin className="mr-1 h-2.5 w-2.5" /> : <User className="mr-1 h-2.5 w-2.5" />}
              Deployed: {owner}
            </Badge>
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
          <Badge variant="outline" className={cn("text-[10px] font-bold uppercase rounded-md py-0.5", statusColors[assetStatus] || 'bg-success/10 text-success border-success/20')}>
            {assetStatus}
          </Badge>
        );
      }
      default: return <span className="text-xs">{(part as any)[columnId] || 'N/A'}</span>;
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
              <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <Archive className="h-6 w-6 text-primary" />
              </div>
              All Physical Assets
            </h1>
            <p className="text-slate-500 text-sm pl-1">Track and manage every piece of hardware across the entire organization.</p>
          </div>
          <div className="flex items-center gap-2 w-full lg:w-auto">
            <Button onClick={() => setCreateDialogOpen(true)} className="flex-1 lg:flex-none shadow-sm rounded-xl h-11 px-6">
              <PlusCircle className="mr-2 h-4 w-4" />Register Asset
            </Button>
            <Button variant="outline" onClick={() => setImportDialogOpen(true)} className="bg-white lg:flex-none shadow-sm rounded-xl h-11 px-4">
              <Upload className="mr-2 h-4 w-4" />Import
            </Button>
            <Button variant="outline" onClick={handleExport} className="bg-white lg:flex-none shadow-sm rounded-xl h-11 px-4 text-primary border-primary/20 hover:bg-primary/5">
              <Download className="mr-2 h-4 w-4" />Export
            </Button>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="size-12 bg-primary/5 rounded-2xl flex items-center justify-center transition-colors group-hover:bg-primary/10">
                <Archive className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Total Inventory</p>
                <h3 className="text-2xl font-bold">{filteredAndSortedParts.length}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="size-12 bg-success/5 rounded-2xl flex items-center justify-center transition-colors group-hover:bg-success/10">
                <CheckCircle2 className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Available Assets</p>
                <h3 className="text-2xl font-bold text-success">{availableCount}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="size-12 bg-primary/5 rounded-2xl flex items-center justify-center transition-colors group-hover:bg-primary/10">
                <User className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Active Deployments</p>
                <h3 className="text-2xl font-bold text-primary">{deployedCount}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Action & Filter Bar */}
        <div className="flex flex-col xl:flex-row items-center gap-4">
            <div className="relative flex-1 w-full">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                <Input 
                  placeholder="Search by code, name, type, owner or locations..." 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20" 
                />
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
              <Select value={projectFilter} onValueChange={setProjectFilter}>
                  <SelectTrigger className="h-12 bg-white border-none shadow-sm rounded-2xl min-w-[140px] text-xs font-semibold">
                      <SelectValue placeholder="All Projects" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                      <SelectItem value="all">All Projects</SelectItem>
                      {allProjects.map(proj => <SelectItem key={proj.id} value={proj.id}>{proj.name}</SelectItem>)}
                  </SelectContent>
              </Select>
              <Select value={categoryFilter} onValueChange={setProjectCategoryFilter}>
                  <SelectTrigger className="h-12 bg-white border-none shadow-sm rounded-2xl min-w-[140px] text-xs font-semibold">
                      <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                      <SelectItem value="all">All Categories</SelectItem>
                      {allCategories.map(cat => <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>)}
                  </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-12 bg-white border-none shadow-sm rounded-2xl min-w-[140px] text-xs font-semibold">
                      <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="Deployed">Deployed</SelectItem>
                      <SelectItem value="Ready to Deploy">Ready to Deploy</SelectItem>
                      <SelectItem value="Lost or Stolen">Lost or Stolen</SelectItem>
                      <SelectItem value="Being Repaired">Being Repaired</SelectItem>
                      <SelectItem value="Broken">Broken</SelectItem>
                  </SelectContent>
              </Select>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="h-12 px-4 rounded-2xl bg-white border-none shadow-sm text-xs font-semibold">
                    <Columns className="mr-2 h-4 w-4 opacity-60" />
                    Columns
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="h-96 w-56 p-2 rounded-2xl shadow-xl">
                  <ScrollArea className="h-full">
                    <div className="px-2 py-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Toggle Columns</div>
                    {columns.map(col => (
                      <DropdownMenuCheckboxItem 
                        key={col.id} 
                        checked={col.visible} 
                        onCheckedChange={(v) => handleColumnVisibilityChange(col.id, v)} 
                        onSelect={(e) => e.preventDefault()}
                        className="rounded-lg text-xs"
                      >
                        {col.label}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </ScrollArea>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="h-12 px-4 rounded-2xl bg-white border-none shadow-sm min-w-[160px] justify-between text-xs font-semibold">
                    <div className="flex items-center">
                      <List className="h-4 w-4 mr-2 text-primary opacity-60" />
                      <span className="truncate">
                        {selectedTemplateId === 'default' ? 'Default View' : 
                         selectedTemplateId === 'custom' ? 'Custom (Unsaved)' : 
                         savedTemplates.find(t => t.id === selectedTemplateId)?.name || 'Select Template'}
                      </span>
                    </div>
                    <ChevronDown className="h-4 w-4 opacity-50" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-[200px] p-2 rounded-2xl shadow-xl">
                  <DropdownMenuItem onClick={() => handleApplyTemplate('default')} className="rounded-lg text-xs">
                    Default View
                  </DropdownMenuItem>
                  {selectedTemplateId === 'custom' && (
                    <DropdownMenuItem disabled className="text-[10px] italic text-muted-foreground px-2">
                      Custom (Unsaved)
                    </DropdownMenuItem>
                  )}
                  {savedTemplates.length > 0 && <DropdownMenuSeparator />}
                  {savedTemplates.map(tmpl => (
                    <div key={tmpl.id} className="flex items-center justify-between group px-2 py-1.5 hover:bg-accent hover:text-accent-foreground cursor-pointer rounded-lg text-xs" onClick={() => handleApplyTemplate(tmpl.id)}>
                      <span className="flex-grow truncate">{tmpl.name}</span>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive/20 rounded-md"
                        onClick={(e) => { e.stopPropagation(); handleDeleteTemplate(e, tmpl.id); }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setSaveTemplateDialogOpen(true)} className="rounded-lg text-xs text-primary font-bold">
                    <Save className="h-3.5 w-3.5 mr-2" /> Save Current as Template
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
        </div>

        {/* Main Table Card */}
        <Card className="rounded-[2rem] border-none shadow-sm bg-white/80 backdrop-blur-xl overflow-hidden">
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
                  {loading ? (
                    <TableRow><TableCell colSpan={visibleColumns.length + 1} className="h-64 text-center py-8"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/40"/></TableCell></TableRow>
                  ) : paginatedParts.length > 0 ? (
                    paginatedParts.map((part) => (
                      <TableRow key={part.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0">
                        {visibleColumns.map(column => (
                          <TableCell key={column.id} className="py-4 h-20">
                            {renderCellContent(part, column.id)}
                          </TableCell>
                        ))}
                        <TableCell className="text-right pr-8 py-4">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                            <Button variant="ghost" size="icon" onClick={() => openEditDialog(part)} className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-sm"><Edit className="h-4 w-4" /></Button>
                            <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(part)} className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/5"><Trash2 className="h-4 w-4" /></Button>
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

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground bg-white/40 p-6 rounded-[2rem] border border-white/60 shadow-sm">
          <div className="flex items-center gap-6">
            <span className="font-medium text-slate-600">Total: {filteredAndSortedParts.length} Assets</span>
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

      {/* Dialogs */}
      <Dialog open={isSaveTemplateDialogOpen} onOpenChange={setSaveTemplateDialogOpen}>
        <DialogContent className="rounded-3xl border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Save Column Template</DialogTitle>
            <DialogDescription>Save the current column visibility and order as a preset view.</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="templateName" className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2 block">Template Name</Label>
            <Input 
              id="templateName" 
              placeholder="e.g. IT Audit View" 
              value={newTemplateName} 
              onChange={(e) => setNewTemplateName(e.target.value)} 
              className="h-12 rounded-xl"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSaveTemplateDialogOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleSaveTemplate} disabled={!newTemplateName.trim()} className="rounded-xl px-6">Save View</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

       <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold">Register Physical Asset</DialogTitle>
              <DialogDescription>Define a new hardware asset in the system inventory.</DialogDescription>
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
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold">Edit Asset: {selectedPart.item_name}</DialogTitle>
              <DialogDescription>Update technical specifications and tracking metadata.</DialogDescription>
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
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold">Asset Deployment: {selectedPart.item_name}</DialogTitle>
              <DialogDescription>Assign this hardware to a specific employee or project.</DialogDescription>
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
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border-none shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold">Return Asset: {selectedPart.item_name}</DialogTitle>
              <DialogDescription>Record the return of this asset to central inventory.</DialogDescription>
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
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-8">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold">Permanently delete asset?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              This action is destructive and cannot be reversed. The record for <strong>"{selectedPart?.item_name}"</strong> will be removed from the primary database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-6 gap-3">
            <AlertDialogCancel className="rounded-xl h-11 px-6 border-none bg-slate-100">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-xl h-11 px-6 bg-destructive text-white hover:bg-destructive/90">
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
