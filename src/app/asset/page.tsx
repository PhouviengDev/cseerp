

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
import { MoreHorizontal, PlusCircle, Upload, Download, Search, Columns } from 'lucide-react';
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
  });

  // Pagination state
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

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
          stocks (name),
          types (name),
          departments (name),
          colors (name)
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

  const filteredParts = useMemo(() => {
    return parts.filter(part => {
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
  }, [parts, searchQuery, locationFilter, statusFilter]);

  // Pagination logic
  const paginatedParts = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredParts.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredParts, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredParts.length / rowsPerPage);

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
                <DropdownMenuCheckboxItem
                  checked={columnVisibility.image}
                  onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, image: value }))}
                >
                  Image
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={columnVisibility.item_code}
                  onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, item_code: value }))}
                >
                  Item Code
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={columnVisibility.item_name}
                  onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, item_name: value }))}
                >
                  Item Name
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={columnVisibility.type}
                  onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, type: value }))}
                >
                  Type
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={columnVisibility.color}
                  onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, color: value }))}
                >
                  Color
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={columnVisibility.department}
                  onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, department: value }))}
                >
                  Department
                </DropdownMenuCheckboxItem>
                 <DropdownMenuCheckboxItem
                  checked={columnVisibility.owner}
                  onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, owner: value }))}
                >
                  Owner
                </DropdownMenuCheckboxItem>
                 <DropdownMenuCheckboxItem
                  checked={columnVisibility.location}
                  onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, location: value }))}
                >
                  Location
                </DropdownMenuCheckboxItem>
                 <DropdownMenuCheckboxItem
                  checked={columnVisibility.remaining_qty}
                  onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, remaining_qty: value }))}
                >
                  Remaining Qty
                </DropdownMenuCheckboxItem>
                 <DropdownMenuCheckboxItem
                  checked={columnVisibility.status}
                  onCheckedChange={(value) => setColumnVisibility(prev => ({ ...prev, status: value }))}
                >
                  Status
                </DropdownMenuCheckboxItem>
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
                {columnVisibility.item_code && <TableHead>Item Code</TableHead>}
                {columnVisibility.item_name && <TableHead>Item Name</TableHead>}
                {columnVisibility.type && <TableHead>Type</TableHead>}
                {columnVisibility.color && <TableHead>Color</TableHead>}
                {columnVisibility.department && <TableHead>Department</TableHead>}
                {columnVisibility.owner && <TableHead>Owner</TableHead>}
                {columnVisibility.location && <TableHead>Location</TableHead>}
                {columnVisibility.remaining_qty && <TableHead>Remaining Qty</TableHead>}
                {columnVisibility.status && <TableHead>Status</TableHead>}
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
                      {columnVisibility.type && <TableCell>{part.types?.name || 'N/A'}</TableCell>}
                      {columnVisibility.color && <TableCell>{(part as any).colors?.name || 'N/A'}</TableCell>}
                      {columnVisibility.department && <TableCell>{part.departments?.name || 'N/A'}</TableCell>}
                      {columnVisibility.owner && <TableCell>{part.owner || 'N/A'}</TableCell>}
                      {columnVisibility.location && <TableCell>{part.locations?.name || 'N/A'}</TableCell>}
                      {columnVisibility.remaining_qty && <TableCell>{part.remaining_quantity || 0}</TableCell>}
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
