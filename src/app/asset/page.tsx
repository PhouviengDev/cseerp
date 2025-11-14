

'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location } from '@/types';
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
import { MoreHorizontal, PlusCircle, Upload, Download, Search, Columns, ArrowUpDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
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
  DialogTrigger,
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
import Papa from 'papaparse';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';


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

export default function AssetPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [parts, setParts] = useState<SparePart[]>([]);
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isImportDialogOpen, setImportDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const router = useRouter();
  const { toast } = useToast();

  const [columnVisibility, setColumnVisibility] = useState({
    image: true,
    item_code: true,
    item_name: true,
    type: true,
    color: true,
    department: true,
    owner: true,
    location: true,
    remaining_qty: true,
    status: true,
    category_name: false,
    group_name: false,
    stock_name: false,
    opening_balance_quantity: false,
    opening_balance_value: false,
    received_quantity: false,
    total_quantity: false,
    unit_of_measure: false,
    original_currency: false,
    monthly_received_value: false,
    cumulative_received_value: false,
    exchange_rate: false,
    equivalent_in_usd: false,
    unit_price_usd: false,
    issued_quantity: false,
    issued_value_usd: false,
    remaining_value_usd: false,
    item_barcode: false,
    recorded_by: false,
    record_date: false,
  });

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
      const { data, error } = await supabase
        .from('asset_parts')
        .select(`
          *,
          image_url,
          groups (
            name,
            categories (
              name
            )
          ),
          locations (name),
          stocks (name, code),
          types (name),
          departments (name),
          colors (name),
          uom (name)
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
  
  const handleExport = () => {
    if (parts.length === 0) {
      toast({ title: 'No data to export', description: 'There are no asset parts in the list.' });
      return;
    }
    const baseHeaders = [
      "category_code", "category_name", "group_code", "group_name", "item_code", "item_name",
      "image_url", "location_code", "location_name", "stock_name", "stock_code",
      "opening_balance_quantity", "opening_balance_value", "received_quantity", "total_quantity",
      "unit_of_measure", "original_currency", "monthly_received_value", "cumulative_received_value",
      "exchange_rate", "equivalent_in_usd", "unit_price_usd", "issued_quantity", "issued_value_usd",
      "remaining_quantity", "remaining_value_usd", "status", "item_barcode", "recorded_by", "record_date"
    ];
    const assetHeaders = ["type", "color", "department", "owner"];
    const orderedHeaders = [...baseHeaders, ...assetHeaders];

    const csvData = parts.map(part => {
        const row: any = {};
        orderedHeaders.forEach(header => {
            if (header === 'type') {
                 row[header] = part.types?.name;
            } else if (header === 'color') {
                 row[header] = (part as any).colors?.name;
            } else {
                row[header] = (part as any)[header];
            }
        });
        return row;
    });

    const csv = Papa.unparse(csvData, { columns: orderedHeaders });
    // Add BOM for UTF-8 compatibility with Excel
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'asset_parts_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful', description: 'Asset parts data has been exported.' });
  };

  const openEditDialog = (part: SparePart) => {
    setSelectedPart(part);
    setEditDialogOpen(true);
  };

  const openDeleteDialog = (part: SparePart) => {
    setSelectedPart(part);
    setDeleteDialogOpen(true);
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
        part.departments?.name?.toLowerCase().includes(query)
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
            case 'stock_name': return part.stocks?.name;
            case 'type_name': return part.types?.name;
            case 'uom_name': return part.uom?.name;
            case 'color_name': return (part as any).colors?.name;
            case 'department_name': return part.departments?.name;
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
        
        // Date sorting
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
  
  const SortableHeader = ({ column, label }: { column: string, label: string }) => (
    <TableHead>
        <Button
            variant="ghost"
            onClick={() => handleSort(column)}
            className="px-2 py-1"
        >
            {label}
            <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
    </TableHead>
);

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
        <div className="flex justify-between items-center mb-4 gap-4">
          <h1 className="text-2xl font-bold">Asset Parts</h1>
          <div className="flex items-center gap-2">
            <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <PlusCircle className="mr-2" />
                  Create
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Create New Asset Part</DialogTitle>
                  <DialogDescription>
                    Fill out the form below to add a new asset part.
                  </DialogDescription>
                </DialogHeader>
                <CreatePartForm onPartCreated={handlePartCreated} tableName="asset_parts" />
              </DialogContent>
            </Dialog>
            <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
              <Upload className="mr-2" />
              Import
            </Button>
            <ImportDialog 
                isOpen={isImportDialogOpen} 
                onOpenChange={setImportDialogOpen} 
                onImported={handlePartsImported}
                tableName="asset_parts"
                templateFileName="asset_parts_template.csv"
            />
            <Button variant="outline" onClick={handleExport}>
              <Download className="mr-2" />
              Export
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Columns className="mr-2" />
                  Columns
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuCheckboxItem checked={columnVisibility.image} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, image: value }))}>Image</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.item_code} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, item_code: value }))}>Item Code</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.item_name} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, item_name: value }))}>Item Name</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.type} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, type: value }))}>Type</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.color} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, color: value }))}>Color</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.department} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, department: value }))}>Department</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.owner} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, owner: value }))}>Owner</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.location} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, location: value }))}>Location</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.remaining_qty} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, remaining_qty: value }))}>Remaining Qty</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.status} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, status: value }))}>Status</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.category_name} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, category_name: value }))}>Category Name</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.group_name} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, group_name: value }))}>Group Name</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.stock_name} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, stock_name: value }))}>Stock</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.opening_balance_quantity} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, opening_balance_quantity: value }))}>Opening Balance</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.received_quantity} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, received_quantity: value }))}>Received</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.total_quantity} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, total_quantity: value }))}>Total</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.unit_of_measure} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, unit_of_measure: value }))}>UoM</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.original_currency} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, original_currency: value }))}>Currency</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.unit_price_usd} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, unit_price_usd: value }))}>Unit Price (USD)</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.issued_quantity} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, issued_quantity: value }))}>Issued</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.item_barcode} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, item_barcode: value }))}>Barcode</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.recorded_by} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, recorded_by: value }))}>Recorded By</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={columnVisibility.record_date} onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, record_date: value }))}>Record Date</DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="flex items-center gap-4 mb-4">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search by code, name, type, owner..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full max-w-sm"
                />
            </div>
            <div className="w-full max-w-xs">
              <Select value={locationFilter} onValueChange={setLocationFilter}>
                  <SelectTrigger>
                      <SelectValue placeholder="Filter by Location" />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">All Locations</SelectItem>
                      {allLocations.map(loc => (
                          <SelectItem key={loc.id} value={loc.id}>
                              {loc.name}
                          </SelectItem>
                      ))}
                  </SelectContent>
              </Select>
            </div>
             <div className="w-full max-w-xs">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                      <SelectValue placeholder="Filter by Status" />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="Available">Available</SelectItem>
                      <SelectItem value="Need to refill">Need to refill</SelectItem>
                      <SelectItem value="Empty">Empty</SelectItem>
                  </SelectContent>
              </Select>
            </div>
        </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {columnVisibility.image && <TableHead>Image</TableHead>}
                {columnVisibility.item_code && <SortableHeader column="item_code" label="Item Code" />}
                {columnVisibility.item_name && <SortableHeader column="item_name" label="Item Name" />}
                {columnVisibility.category_name && <SortableHeader column="category_name" label="Category" />}
                {columnVisibility.group_name && <SortableHeader column="group_name" label="Group" />}
                {columnVisibility.type && <SortableHeader column="type_name" label="Type" />}
                {columnVisibility.color && <SortableHeader column="color_name" label="Color" />}
                {columnVisibility.department && <SortableHeader column="department_name" label="Department" />}
                {columnVisibility.owner && <SortableHeader column="owner" label="Owner" />}
                {columnVisibility.location && <SortableHeader column="location_name" label="Location" />}
                {columnVisibility.stock_name && <SortableHeader column="stock_name" label="Stock" />}
                {columnVisibility.opening_balance_quantity && <SortableHeader column="opening_balance_quantity" label="Opening Balance" />}
                {columnVisibility.received_quantity && <SortableHeader column="received_quantity" label="Received" />}
                {columnVisibility.total_quantity && <SortableHeader column="total_quantity" label="Total" />}
                {columnVisibility.issued_quantity && <SortableHeader column="issued_quantity" label="Issued" />}
                {columnVisibility.remaining_qty && <SortableHeader column="remaining_quantity" label="Remaining Qty" />}
                {columnVisibility.unit_of_measure && <SortableHeader column="uom_name" label="UoM" />}
                {columnVisibility.unit_price_usd && <SortableHeader column="unit_price_usd" label="Unit Price (USD)" />}
                {columnVisibility.original_currency && <SortableHeader column="original_currency" label="Currency" />}
                {columnVisibility.item_barcode && <SortableHeader column="item_barcode" label="Barcode" />}
                {columnVisibility.recorded_by && <SortableHeader column="recorded_by" label="Recorded By" />}
                {columnVisibility.record_date && <SortableHeader column="record_date" label="Record Date" />}
                {columnVisibility.status && <SortableHeader column="status" label="Status" />}
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={Object.values(columnVisibility).filter(Boolean).length + 1} className="h-24 text-center">
                    Loading asset parts...
                  </TableCell>
                </TableRow>
              ) : paginatedParts.length > 0 ? (
                paginatedParts.map((part) => {
                  const status = getPartStatus(part.remaining_quantity);
                  const variant = getStatusVariant(status);
                  return (
                    <TableRow key={part.id}>
                      {columnVisibility.image && <TableCell><img src={part.image_url || 'https://placehold.co/60'} alt={part.item_name || 'Part image'} className="w-10 h-10 object-cover rounded-md" /></TableCell>}
                      {columnVisibility.item_code && <TableCell>{part.item_code || 'N/A'}</TableCell>}
                      {columnVisibility.item_name && <TableCell className="font-medium">{part.item_name || 'N/A'}</TableCell>}
                      {columnVisibility.category_name && <TableCell>{part.groups?.categories?.name || 'N/A'}</TableCell>}
                      {columnVisibility.group_name && <TableCell>{part.groups?.name || 'N/A'}</TableCell>}
                      {columnVisibility.type && <TableCell>{part.types?.name || 'N/A'}</TableCell>}
                      {columnVisibility.color && <TableCell>{(part as any).colors?.name || 'N/A'}</TableCell>}
                      {columnVisibility.department && <TableCell>{part.departments?.name || 'N/A'}</TableCell>}
                      {columnVisibility.owner && <TableCell>{part.owner || 'N/A'}</TableCell>}
                      {columnVisibility.location && <TableCell>{part.locations?.name || 'N/A'}</TableCell>}
                      {columnVisibility.stock_name && <TableCell>{part.stocks ? `${part.stocks.name} (${part.stocks.code})` : 'N/A'}</TableCell>}
                      {columnVisibility.opening_balance_quantity && <TableCell>{part.opening_balance_quantity || 0}</TableCell>}
                      {columnVisibility.received_quantity && <TableCell>{part.received_quantity || 0}</TableCell>}
                      {columnVisibility.total_quantity && <TableCell>{part.total_quantity || 0}</TableCell>}
                      {columnVisibility.issued_quantity && <TableCell>{part.issued_quantity || 0}</TableCell>}
                      {columnVisibility.remaining_qty && <TableCell>{part.remaining_quantity || 0}</TableCell>}
                      {columnVisibility.unit_of_measure && <TableCell>{part.uom?.name || 'N/A'}</TableCell>}
                      {columnVisibility.unit_price_usd && <TableCell>${(part.unit_price_usd || 0).toFixed(2)}</TableCell>}
                      {columnVisibility.original_currency && <TableCell>{part.original_currency || 'N/A'}</TableCell>}
                      {columnVisibility.item_barcode && <TableCell>{part.item_barcode || 'N/A'}</TableCell>}
                      {columnVisibility.recorded_by && <TableCell>{part.recorded_by || 'N/A'}</TableCell>}
                      {columnVisibility.record_date && <TableCell>{part.record_date ? new Date(part.record_date).toLocaleDateString() : 'N/A'}</TableCell>}
                      {columnVisibility.status && <TableCell>
                        <Badge variant={variant}>
                          {status}
                        </Badge>
                      </TableCell>}
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button aria-haspopup="true" size="icon" variant="ghost">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Toggle menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => openEditDialog(part)}>Edit</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openDeleteDialog(part)} className="text-destructive">Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={Object.values(columnVisibility).filter(Boolean).length + 1} className="h-24 text-center">
                    No asset parts found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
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
                  disabled={page === totalPages}
                >
                  Next
                </Button>
            </div>
          </div>
        </div>
      </div>
       {/* Edit Part Dialog */}
      {selectedPart && (
        <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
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

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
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
            <AlertDialogAction onClick={handleDeleteConfirm}>
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
