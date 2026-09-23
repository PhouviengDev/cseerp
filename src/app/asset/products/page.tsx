
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { PlusCircle, Download, Search, Edit, Trash2, Columns, ArrowUpDown, GripVertical, Tag } from 'lucide-react';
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
import { CreateProductForm } from '@/components/CreateProductForm';
import { EditProductForm } from '@/components/EditProductForm';
import Papa from 'papaparse';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Link from 'next/link';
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
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { CheckoutForm } from '@/components/CheckoutForm';
import { CheckinForm } from '@/components/CheckinForm';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';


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

function ProductsSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(10)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(10)].map((_, j) => (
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
  
  const isIconColumn = id === 'amount';

  return (
    <TableHead ref={setNodeRef} style={style} {...attributes} className={cn(isIconColumn && "text-center")}>
        <div className={cn("flex items-center gap-1", isIconColumn && "justify-center")}>
            <span {...listeners} className="cursor-grab p-1">
                <GripVertical className="h-4 w-4 text-muted-foreground" />
            </span>
            {sortable ? (
                <Button variant="ghost" onClick={() => onSort(id)} className="px-2 py-1 -ml-1">
                {isIconColumn ? <Tag className="h-5 w-5 inline-block" /> : label}
                <ArrowUpDown className="ml-2 h-4 w-4" />
                </Button>
            ) : (
                <span className="font-medium px-2">{isIconColumn ? <Tag className="h-5 w-5 inline-block" /> : label}</span>
            )}
        </div>
    </TableHead>
  );
};

const initialColumns = [
    { id: 'image', label: 'Image', visible: true, sortable: false },
    { id: 'item_name', label: 'Item Name', visible: true, sortable: true },
    { id: 'status', label: 'Status', visible: true, sortable: false },
    { id: 'checkout_in', label: 'Checkout/In', visible: true, sortable: false },
    { id: 'project_name', label: 'Project', visible: true, sortable: true },
    { id: 'location_name', label: 'Location', visible: true, sortable: true },
    { id: 'color_name', label: 'Color', visible: true, sortable: true },
    { id: 'serial_number', label: 'Serial', visible: true, sortable: true },
    { id: 'warranty_expiry', label: 'Warranty', visible: true, sortable: true },
    { id: 'asset_po_number', label: 'Asset PO Number', visible: true, sortable: true },
    { id: 'receive_date', label: 'Receive Date', visible: true, sortable: true },
    { id: 'owner', label: 'Owner', visible: true, sortable: true },
    { id: 'floor_name', label: 'Floor', visible: true, sortable: true },
    { id: 'type_name', label: 'Type', visible: true, sortable: true },
    { id: 'category_name', label: 'Category', visible: true, sortable: true },
    { id: 'group_name', label: 'Group', visible: true, sortable: true },
    { id: 'manufacturer', label: 'Manufacturer', visible: true, sortable: true },
    { id: 'depreciation', label: 'Depreciation', visible: true, sortable: true },
    { id: 'department_name', label: 'Department', visible: true, sortable: true },
    { id: 'model_number', label: 'Model Number', visible: true, sortable: true },
    { id: 'end_of_life_date', label: 'End of Life Date', visible: true, sortable: true },
    { id: 'purchase_value', label: 'Purchase Cost', visible: true, sortable: true },
    { id: 'supplier', label: 'Supplier', visible: true, sortable: true },
    { id: 'minimum_quantity', label: 'Min. Quantity', visible: true, sortable: true },
    { id: 'cpu', label: 'CPU', visible: true, sortable: true },
    { id: 'gpu', label: 'GPU', visible: true, sortable: true },
    { id: 'operating_system', label: 'OS', visible: true, sortable: true },
    { id: 'ram', label: 'RAM', visible: true, sortable: true },
    { id: 'screen_size', label: 'Screen Size', visible: true, sortable: true },
    { id: 'storage_size', label: 'Storage', visible: true, sortable: true },
    { id: 'amount', label: 'Amount', visible: true, sortable: true },
    { id: 'notes', label: 'Notes', visible: true, sortable: true },
  ];

export default function ProductsPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [allAssetParts, setAllAssetParts] = useState<SparePart[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<SparePart | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [manufacturerFilter, setManufacturerFilter] = useState('all');
  const [allManufacturers, setAllManufacturers] = useState<string[]>([]);
  const router = useRouter();
  const { toast } = useToast();

  const [isCheckoutDialogOpen, setCheckoutDialogOpen] = useState(false);
  const [isCheckinDialogOpen, setCheckinDialogOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<SparePart | null>(null);

  const COLUMN_STORAGE_KEY = 'productColumnsOrder_v2';
  const [columns, setColumns] = useState(initialColumns);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    setIsInitialLoad(true);
    try {
      const saved = localStorage.getItem(COLUMN_STORAGE_KEY);
      if (saved) {
        const savedColumns = JSON.parse(saved);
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
      console.error("Failed to load columns config from localStorage", e);
    }
    setIsInitialLoad(false);
  }, []);

  useEffect(() => {
    if (!isInitialLoad) {
      try {
        const columnsToSave = columns.map(({ id, visible }) => ({ id, visible }));
        localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(columnsToSave));
      } catch(e) {
        console.error("Failed to save columns config to localStorage", e);
      }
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


  // Pagination state
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  // Sorting state
  const [sortColumn, setSortColumn] = useState<string | null>('item_name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const fetchAssetParts = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('asset_parts')
        .select(`
          *,
          groups (
            name,
            categories (
              id,
              name,
              code
            ),
            category_id
          ),
          types (name),
          locations (name),
          departments(name),
          colors(name),
          projects(name),
          floors(name)
        `);

      if (error) throw error;
      if (data) {
        setAllAssetParts(data);
        const manufacturers = Array.from(new Set(data.map(p => p.manufacturer).filter(Boolean) as string[]));
        setAllManufacturers(manufacturers);
      }
    } catch (error) {
      toast({
        title: 'Error fetching asset parts',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => {
    const getSessionAndData = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      
      if (!session) {
        router.push('/login');
        return;
      }

      await fetchAssetParts();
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
  
  const handleProductCreated = () => {
    fetchAssetParts();
    setCreateDialogOpen(false);
  }
  
  const handleProductUpdated = () => {
    fetchAssetParts();
    setEditDialogOpen(false);
  }

  const handleActionComplete = () => {
    fetchAssetParts();
    setCheckoutDialogOpen(false);
    setCheckinDialogOpen(false);
    setSelectedAsset(null);
  };
  
  const openCheckoutDialog = (summaryItem: SparePart) => {
    const itemToCheckOut = allAssetParts.find(asset => asset.item_code === summaryItem.item_code && !asset.owner);
    if (itemToCheckOut) {
      setSelectedAsset(itemToCheckOut);
      setCheckoutDialogOpen(true);
    } else {
      toast({ title: 'No available assets', description: 'All assets of this product are currently checked out.', variant: 'destructive' });
    }
  };

  const openCheckinDialog = (summaryItem: SparePart) => {
    const itemToCheckIn = allAssetParts.find(asset => asset.item_code === summaryItem.item_code && !!asset.owner);
     if (itemToCheckIn) {
      setSelectedAsset(itemToCheckIn);
      setCheckinDialogOpen(true);
    } else {
      toast({ title: 'No assets to check in', description: 'No assets of this product are currently checked out.', variant: 'destructive' });
    }
  };

  const openEditDialog = (product: SparePart) => {
    setSelectedProduct(product);
    setEditDialogOpen(true);
  };
  
  const openDeleteDialog = (product: SparePart) => {
    setSelectedProduct(product);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedProduct || !selectedProduct.item_code) return;

    try {
      const { error } = await supabase
        .from('asset_parts')
        .delete()
        .eq('item_code', selectedProduct.item_code);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: `Product "${selectedProduct.item_name}" and all its assets have been deleted.`,
      });
      fetchAssetParts();
    } catch (error) {
      toast({
        title: 'Error deleting product',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedProduct(null);
    }
  };

  const filteredProducts = useMemo(() => {
    // 1. Group parts by item_code and calculate total amount and status breakdown
    const productsSummary = new Map<string, {
      product: SparePart,
      totalAmount: number,
      statusCounts: { [key: string]: number }
    }>();
    
    allAssetParts.forEach(part => {
        if (!part.item_code) return;
        const status = part.owner ? 'Deployed' : (part.status || 'Ready to Deploy');

        if (productsSummary.has(part.item_code)) {
            const entry = productsSummary.get(part.item_code)!;
            entry.totalAmount += 1;
            entry.statusCounts[status] = (entry.statusCounts[status] || 0) + 1;
        } else {
            productsSummary.set(part.item_code, {
                product: part, // Use first part as representative
                totalAmount: 1,
                statusCounts: { [status]: 1 },
            });
        }
    });

    const uniqueProducts = Array.from(productsSummary.values()).map(summary => ({
      ...summary.product,
      totalAmount: summary.totalAmount,
      statusCounts: summary.statusCounts,
    }));
    
    // 2. Filter these unique products
    return uniqueProducts.filter(product => {
      const query = searchQuery.toLowerCase();
      const searchMatch = (
        product.item_code?.toLowerCase().includes(query) ||
        product.item_name?.toLowerCase().includes(query) ||
        product.manufacturer?.toLowerCase().includes(query) ||
        product.model_number?.toLowerCase().includes(query)
      );

      const manufacturerMatch = manufacturerFilter === 'all' || product.manufacturer === manufacturerFilter;
      
      return searchMatch && manufacturerMatch;
    });
  }, [allAssetParts, searchQuery, manufacturerFilter]);


  const sortedProducts = useMemo(() => {
    const sorted = [...filteredProducts]; // Create a new array to avoid mutating the original
    if (sortColumn) {
      sorted.sort((a, b) => {
        let aValue: any;
        let bValue: any;

        const getNestedValue = (part: SparePart, column: string) => {
          switch(column) {
            case 'category_name': return part.groups?.categories?.name;
            case 'group_name': return part.groups?.name;
            case 'type_name': return part.types?.name;
            case 'amount': return (part as any).totalAmount;
            case 'location_name': return part.locations?.name;
            case 'department_name': return part.departments?.name;
            case 'color_name': return (part as any).colors?.name;
            case 'project_name': return part.projects?.name;
            case 'floor_name': return part.floors?.name;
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
        
        if (['end_of_life_date', 'purchase_date', 'warranty_expiry', 'receive_date'].includes(sortColumn)) {
            const dateA = aValue ? new Date(aValue).getTime() : 0;
            const dateB = bValue ? new Date(bValue).getTime() : 0;
            return sortDirection === 'asc' ? dateA - dateB : dateB - dateA;
        }

        return 0;
      });
    }
    return sorted;
  }, [filteredProducts, sortColumn, sortDirection]);


  const handleSort = (columnId: string) => {
    if (sortColumn === columnId) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(columnId);
      setSortDirection('asc');
    }
  };

  const renderCellContent = (part: SparePart, columnId: string, forExport = false): any => {
    const na = forExport ? '' : 'N/A';
    switch (columnId) {
      case 'image': return forExport ? part.image_url || '' : <Link href={`/asset/products/${part.item_code}`}><img src={part.image_url || 'https://placehold.co/60'} alt={part.item_name || 'Part image'} className="w-10 h-10 object-cover rounded-md" /></Link>;
      case 'item_name': return forExport ? part.item_name || '' : <Link href={`/asset/products/${part.item_code}`} className="font-medium text-primary hover:underline">{part.item_name || na}</Link>;
      case 'status': {
        const statusCounts = (part as any).statusCounts;
        if (!statusCounts) return 'N/A';

        const statusEntries = Object.entries(statusCounts);
        if (statusEntries.length === 0) return 'N/A';

        const statusColors: { [key: string]: string } = {
          'Deployed': 'bg-primary/10 text-primary',
          'Ready to Deploy': 'bg-success/10 text-success',
          'Being Repaired': 'bg-warning/10 text-warning',
          'Broken': 'bg-destructive/10 text-destructive',
          'Lost or Stolen': 'bg-destructive/10 text-destructive',
        };
        
        if (forExport) {
          return statusEntries.map(([status, count]) => `${status}: ${count}`).join(', ');
        }
        
        return (
          <div className="flex flex-wrap gap-1">
            {statusEntries.map(([status, count]) => (
              <Badge key={status} variant="outline" className={cn("border-transparent font-normal", statusColors[status] || 'bg-secondary text-secondary-foreground')}>
                {status}: {count}
              </Badge>
            ))}
          </div>
        );
      }
      case 'checkout_in': {
        const statusCounts = (part as any).statusCounts || {};
        const availableCount = statusCounts['Ready to Deploy'] || 0;
        const deployedCount = (part as any).totalAmount - availableCount;
        
        return (
          <div className="flex items-center justify-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-full border-green-200 bg-green-50/50 text-green-600 hover:bg-green-100 hover:text-green-700 transition-all shadow-sm"
              onClick={() => openCheckoutDialog(part)}
              disabled={availableCount === 0}
            >
              &gt;
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-full border-blue-200 bg-blue-50/50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 transition-all shadow-sm"
              onClick={() => openCheckinDialog(part)}
              disabled={deployedCount === 0}
            >
              &lt;
            </Button>
          </div>
        );
      }
      case 'project_name': return part.projects?.name || na;
      case 'location_name': return part.locations?.name || na;
      case 'color_name': return (part as any).colors?.name || na;
      case 'serial_number': {
        if ((part as any).totalAmount > 1) {
          return forExport ? 'Multiple Values' : <Link href={`/asset/products/${part.item_code}`} className="text-primary hover:underline">Multiple Values</Link>;
        }
        return part.serial_number || na;
      }
      case 'warranty_expiry': {
        if ((part as any).totalAmount > 1) {
          return forExport ? 'Multiple Values' : <Link href={`/asset/products/${part.item_code}`} className="text-primary hover:underline">Multiple Values</Link>;
        }
        return part.warranty_expiry ? (forExport ? new Date(part.warranty_expiry).toLocaleDateString() : format(new Date(part.warranty_expiry), 'PPP')) : na;
      }
      case 'asset_po_number': {
        if ((part as any).totalAmount > 1) {
            return forExport ? 'Multiple Values' : <Link href={`/asset/products/${part.item_code}`} className="text-primary hover:underline">Multiple Values</Link>;
        }
        return part.asset_po_number || na;
      }
      case 'receive_date': {
        if ((part as any).totalAmount > 1) {
            return forExport ? 'Multiple Values' : <Link href={`/asset/products/${part.item_code}`} className="text-primary hover:underline">Multiple Values</Link>;
        }
        return part.receive_date ? (forExport ? new Date(part.receive_date).toLocaleDateString() : format(new Date(part.receive_date), 'PPP')) : na;
      }
       case 'owner': {
        if ((part as any).totalAmount > 1) {
            return forExport ? 'Multiple Values' : <Link href={`/asset/products/${part.item_code}`} className="text-primary hover:underline">Multiple Values</Link>;
        }
        return part.owner || na;
      }
      case 'floor_name': return part.floors?.name || na;
      case 'type_name': return part.types?.name || na;
      case 'category_name': return part.groups?.categories?.name || na;
      case 'group_name': return part.groups?.name || na;
      case 'manufacturer': return part.manufacturer || na;
      case 'depreciation': return part.depreciation ? `${part.depreciation}%` : na;
      case 'model_number': return part.model_number || na;
      case 'end_of_life_date': return part.end_of_life_date ? new Date(part.end_of_life_date).toLocaleDateString() : na;
      case 'purchase_value': return part.purchase_value ? formatCurrency(part.purchase_value, part.original_currency) : na;
      case 'exchange_rate': return part.exchange_rate ? part.exchange_rate.toLocaleString('en-US') : na;
      case 'department_name': return part.departments?.name || na;
      case 'supplier': return part.supplier || na;
      case 'minimum_quantity': return part.minimum_quantity ?? na;
      case 'cpu': return part.cpu || na;
      case 'gpu': return part.gpu || na;
      case 'operating_system': return part.operating_system || na;
      case 'ram': return part.ram || na;
      case 'screen_size': return part.screen_size || na;
      case 'storage_size': return part.storage_size || na;
      case 'amount': return (part as any).totalAmount ?? na;
      case 'notes': return part.notes || na;
      default: return null;
    }
  };

  const handleExport = () => {
    if (sortedProducts.length === 0) {
      toast({ title: 'No data to export', description: 'There are no products in the list.' });
      return;
    }
    
    const exportData = sortedProducts.map(product => {
      const row: any = {};
      columns.forEach(col => {
        row[col.label] = renderCellContent(product, col.id, true);
      });
      return row;
    });

    const csv = Papa.unparse(exportData);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'products_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful', description: 'Products data has been exported.' });
  };
  
  // Pagination logic
  const paginatedProducts = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return sortedProducts.slice(startIndex, startIndex + rowsPerPage);
  }, [sortedProducts, page, rowsPerPage]);

  const totalPages = Math.ceil(sortedProducts.length / rowsPerPage);
  
  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);


  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <ProductsSkeleton />
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="flex justify-between items-center mb-4 gap-4">
          <h1 className="text-2xl font-bold">Products ({sortedProducts.length})</h1>
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled>
              <Edit className="mr-2 h-4 w-4" />
              Bulk Edit
            </Button>
             <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Columns className="mr-2" />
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
            <Button variant="outline" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
            <Button onClick={() => setCreateDialogOpen(true)}>
              <PlusCircle className="mr-2" />
              New
            </Button>
            <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Create New Product</DialogTitle>
                  <DialogDescription>
                    Define a new product entry in the system.
                  </DialogDescription>
                </DialogHeader>
                <div className="flex-grow overflow-hidden">
                   <CreateProductForm onProductCreated={handleProductCreated}/>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        <div className="flex items-center gap-4 mb-4">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search by name, manufacturer, model..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full max-w-sm"
                />
            </div>
            <div className="w-full max-w-xs">
              <Select value={manufacturerFilter} onValueChange={setManufacturerFilter}>
                  <SelectTrigger>
                      <SelectValue placeholder="Filter by Manufacturer" />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">All Manufacturers</SelectItem>
                      {allManufacturers.map(man => (
                          <SelectItem key={man} value={man}>
                              {man}
                          </SelectItem>
                      ))}
                  </SelectContent>
              </Select>
            </div>
        </div>
        <div className="rounded-md border bg-card">
           <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
            <Table>
              <TableHeader>
                <TableRow>
                   <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                    {visibleColumns.map((column) => (
                      <SortableHeader key={column.id} id={column.id} label={column.label} onSort={handleSort} sortable={column.sortable} />
                    ))}
                  </SortableContext>
                   <TableHead className="text-center">
                      ACTIONS
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={visibleColumns.length + 1} className="h-24 text-center">
                      Loading products...
                    </TableCell>
                  </TableRow>
                ) : paginatedProducts.length > 0 ? (
                  paginatedProducts.map((product) => (
                    <TableRow key={product.id}>
                       {visibleColumns.map(column => (
                        <TableCell key={column.id} className={cn(column.id === 'amount' && 'text-center')}>
                          {renderCellContent(product, column.id)}
                        </TableCell>
                      ))}
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(product)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(product)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={visibleColumns.length + 1} className="h-24 text-center">
                      No products found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </DndContext>
        </div>
        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
                <p className="text-sm text-muted-foreground">Rows per page:</p>
                <Select
                    value={String(rowsPerPage)}
                    onValueChange={(value) => {
                        setRowsPerPage(Number(value));
                        setPage(1);
                    }}
                >
                    <SelectTrigger className="w-20">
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
            <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                </Button>
            </div>
          </div>
        </div>
      </div>

       {/* Edit Dialog */}
      {selectedProduct && (
        <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Product: {selectedProduct.item_name}</DialogTitle>
              <DialogDescription>
                Update the definition for this product. Changes will apply to all assets with this item code.
              </DialogDescription>
            </DialogHeader>
            <EditProductForm product={selectedProduct} onProductUpdated={handleProductUpdated} />
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the product
              "{selectedProduct?.item_name}" and all {selectedProduct?.totalAmount} associated asset(s) from the database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {selectedAsset && (
        <>
            <Dialog open={isCheckoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader><DialogTitle>Checkout: {selectedAsset.item_name}</DialogTitle><DialogDescription>Fill out the form below to checkout this asset.</DialogDescription></DialogHeader>
                    <CheckoutForm part={selectedAsset} onCheckout={handleActionComplete} tableName="asset_parts" />
                </DialogContent>
            </Dialog>
            <Dialog open={isCheckinDialogOpen} onOpenChange={setCheckinDialogOpen}>
                <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F8FAFC] [&>button]:hidden">
                    <DialogHeader className="sr-only">
                        <DialogTitle>Check-in: {selectedAsset.item_name}</DialogTitle>
                    </DialogHeader>
                    <CheckinForm part={selectedAsset} onCheckin={handleActionComplete} tableName="asset_parts" onClose={() => setCheckinDialogOpen(false)} />
                </DialogContent>
            </Dialog>
        </>
      )}
    </AppLayout>
  );
}
