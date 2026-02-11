
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';
import { Download, Save, Copy, Edit, Trash2 } from 'lucide-react';
import type { Location, Department, Supplier, Category, Status, SavedReport } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { ScheduleReportDialog } from '@/components/ScheduleReportDialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

// Define the structure for column selection
const initialColumns = {
  asset_id: true,
  asset_name: true,
  purchase_date: true,
  purchase_cost: true,
  currency: true,
  order_number: true,
  serial_number: true,
  warranty_expiration: true,
  notes: true,
  created_at: true,
  product_data: true,
  category_data: true,
  manufacturer_data: true,
  status_data: true,
  supplier_data: true,
  location_data: true,
  department_data: true,
  depreciation_data: true,
  checked_out_to: true,
  end_of_life_date: true,
};

type ColumnKeys = keyof typeof initialColumns;

function AssetReportSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-6">
      <Skeleton className="h-8 w-48" />
      <Card>
        <CardContent className="p-6 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-1 space-y-6">
            <Skeleton className="h-8 w-32" />
            {[...Array(7)].map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
          <div className="md:col-span-2 space-y-6">
            <Skeleton className="h-8 w-40" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                {[...Array(10)].map((_, i) => <Skeleton key={i} className="h-6 w-48" />)}
              </div>
              <div className="space-y-2">
                 {[...Array(10)].map((_, i) => <Skeleton key={i} className="h-6 w-48" />)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="flex flex-col gap-2 max-w-sm ml-auto">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  )
}

export default function AssetReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const { toast } = useToast();

  // Filter states
  const [locations, setLocations] = useState<Location[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<{ item_name: string }[]>([]);
  const [manufacturers, setManufacturers] = useState<{ manufacturer: string }[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]);

  // Selected filter values
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedSupplier, setSelectedSupplier] = useState('all');
  const [selectedProduct, setSelectedProduct] = useState('all');
  const [selectedManufacturer, setSelectedManufacturer] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Column selection state
  const [columns, setColumns] = useState(initialColumns);

  // Dialog state
  const [isScheduleDialogOpen, setIsScheduleDialogOpen] = useState(false);

  // New state for saved reports
  const [savedReports, setSavedReports] = useState<SavedReport[]>([]);
  const [reportToEdit, setReportToEdit] = useState<SavedReport | null>(null);

  const fetchSavedReports = async () => {
    try {
      const { data, error } = await supabase.from('saved_reports').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setSavedReports(data || []);
    } catch (error) {
      toast({ title: 'Error fetching saved reports', description: (error as Error).message, variant: 'destructive' });
    }
  };

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
        setLoading(false);
        return;
      }
      
      try {
        const [
          locRes,
          depRes,
          supRes,
          prodRes,
          manRes,
          catRes,
          statRes,
          savedReportsRes,
        ] = await Promise.all([
          supabase.from('locations').select('id, name'),
          supabase.from('departments').select('id, name'),
          supabase.from('suppliers').select('id, supplier_company_name'),
          supabase.from('asset_parts').select('item_name').not('item_name', 'is', null),
          supabase.from('asset_parts').select('manufacturer').not('manufacturer', 'is', null),
          supabase.from('categories').select('id, name'),
          supabase.from('statuses').select('id, name'),
          supabase.from('saved_reports').select('*').order('created_at', { ascending: false }),
        ]);

        if (locRes.error) throw locRes.error;
        if (depRes.error) throw depRes.error;
        if (supRes.error) throw supRes.error;
        if (prodRes.error) throw prodRes.error;
        if (manRes.error) throw manRes.error;
        if (catRes.error) throw catRes.error;
        if (statRes.error) throw statRes.error;
        if (savedReportsRes.error) throw savedReportsRes.error;

        setLocations(locRes.data || []);
        setDepartments(depRes.data || []);
        setSuppliers(supRes.data || []);
        
        const uniqueProductNames = [...new Set((prodRes.data || []).map(p => p.item_name))];
        setProducts(uniqueProductNames.map(name => ({ item_name: name as string })));

        const uniqueManufacturers = [...new Set((manRes.data || []).map(m => m.manufacturer))];
        setManufacturers(uniqueManufacturers.map(name => ({ manufacturer: name as string })));

        setCategories(catRes.data || []);
        setStatuses(statRes.data || []);
        setSavedReports(savedReportsRes.data || []);
      } catch (error) {
        toast({ title: "Error fetching filter data", description: (error as Error).message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    getSessionAndData();
  }, [router, toast]);
  
  const handleColumnChange = (key: ColumnKeys) => {
    setColumns(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDownloadReport = async (reportConfig?: { filters: SavedReport['filters'], columns: SavedReport['columns'] }) => {
    toast({ title: "Generating Report...", description: "Please wait while we prepare your data."});
    
    const currentFilters = reportConfig ? reportConfig.filters : {
        location: selectedLocation,
        department: selectedDepartment,
        supplier: selectedSupplier,
        product: selectedProduct,
        manufacturer: selectedManufacturer,
        category: selectedCategory,
        status: selectedStatus,
    };

    const currentColumns = reportConfig ? reportConfig.columns : columns;

    try {
        let query = supabase.from('asset_parts').select(`
            id, asset_name, purchase_date, purchase_value, original_currency, order_number, serial_number, warranty_expiry, notes, created_at,
            item_name,
            groups(categories(name)),
            manufacturer,
            status,
            supplier,
            locations(name),
            departments(name),
            depreciation,
            owner,
            end_of_life_date
        `);

        if (currentFilters.location !== 'all') query = query.eq('location_id', currentFilters.location);
        if (currentFilters.department !== 'all') query = query.eq('department_id', currentFilters.department);
        if (currentFilters.supplier !== 'all') query = query.eq('supplier', currentFilters.supplier);
        if (currentFilters.product !== 'all') query = query.eq('item_name', currentFilters.product);
        if (currentFilters.manufacturer !== 'all') query = query.eq('manufacturer', currentFilters.manufacturer);
        if (currentFilters.status !== 'all') query = query.eq('status', currentFilters.status);
        if (currentFilters.category !== 'all') {
          const { data: groups, error: groupError } = await supabase.from('groups').select('id').eq('category_id', currentFilters.category);
          if (groupError) throw groupError;
          const groupIds = groups?.map(g => g.id) || [];
          if (groupIds.length > 0) {
              query = query.in('group_id', groupIds);
          } else {
              query = query.eq('id', 'this-will-not-match');
          }
        }

        const { data, error } = await query;
        if (error) throw error;
        
        const reportData = data.map((row: any) => {
            const rowData: {[key: string]: any} = {};
            if (currentColumns.asset_id) rowData['Asset ID'] = row.id;
            if (currentColumns.asset_name) rowData['Asset Name'] = row.asset_name;
            if (currentColumns.purchase_date) rowData['Purchase Date'] = row.purchase_date;
            if (currentColumns.purchase_cost) rowData['Purchase Cost'] = row.purchase_value;
            if (currentColumns.currency) rowData['Currency'] = row.original_currency;
            if (currentColumns.order_number) rowData['Order Number'] = row.order_number;
            if (currentColumns.serial_number) rowData['Serial Number'] = row.serial_number;
            if (currentColumns.warranty_expiration) rowData['Warranty Expiration Date'] = row.warranty_expiry;
            if (currentColumns.notes) rowData['Notes'] = row.notes;
            if (currentColumns.created_at) rowData['Created At'] = row.created_at;
            if (currentColumns.product_data) rowData['Product'] = row.item_name;
            if (currentColumns.category_data) rowData['Category'] = row.groups?.categories?.name;
            if (currentColumns.manufacturer_data) rowData['Manufacturer'] = row.manufacturer;
            if (currentColumns.status_data) rowData['Status'] = row.status;
            if (currentColumns.supplier_data) rowData['Supplier'] = row.supplier;
            if (currentColumns.location_data) rowData['Location'] = row.locations?.name;
            if (currentColumns.department_data) rowData['Department'] = row.departments?.name;
            if (currentColumns.depreciation_data) rowData['Depreciation'] = row.depreciation;
            if (currentColumns.checked_out_to) rowData['Checked Out To'] = row.owner;
            if (currentColumns.end_of_life_date) rowData['End of Life Date'] = row.end_of_life_date;
            return rowData;
        });

        if (reportData.length === 0) {
            toast({ title: 'No Data', description: 'No data found for the selected filters.', variant: 'destructive'});
            return;
        }

        const csv = Papa.unparse(reportData);
        const bom = '\uFEFF';
        const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', 'asset_report.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast({ title: 'Report Downloaded'});

    } catch (error) {
         toast({ title: "Error Downloading Report", description: (error as Error).message, variant: 'destructive'});
    }
  };
  
  const handleOpenScheduleDialog = (report: SavedReport | null) => {
    setReportToEdit(report);
    setIsScheduleDialogOpen(true);
  };
  
  const handleSaveSchedule = async (values: any) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        toast({ title: 'Not authenticated.' });
        return;
    }

    const reportData = {
        ...values,
        filters: {
            location: selectedLocation,
            department: selectedDepartment,
            supplier: selectedSupplier,
            product: selectedProduct,
            manufacturer: selectedManufacturer,
            category: selectedCategory,
            status: selectedStatus,
        },
        columns: columns,
        user_id: user.id,
    };

    try {
        if (reportToEdit) {
            // Update
            const { error } = await supabase
                .from('saved_reports')
                .update(reportData)
                .eq('id', reportToEdit.id);
            if (error) throw error;
            toast({ title: 'Report Updated!', description: 'Your report configuration has been updated.' });
        } else {
            // Create
            const { error } = await supabase.from('saved_reports').insert(reportData);
            if (error) throw error;
            toast({ title: 'Report Saved!', description: 'Your report configuration has been saved.' });
        }
        
        fetchSavedReports();
        setIsScheduleDialogOpen(false);
        setReportToEdit(null);
    } catch (error) {
        toast({ title: 'Error saving report', description: (error as Error).message, variant: 'destructive' });
    }
  };

  const handleCloneReport = async (report: SavedReport) => {
    const { id, created_at, user_id, report_name, ...clonedData } = report;
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        toast({ title: 'Not authenticated.' });
        return;
    }

    const newReportData = {
      ...clonedData,
      report_name: `${report_name} (copy)`,
      user_id: user.id
    };

    try {
      const { error } = await supabase.from('saved_reports').insert(newReportData);
      if (error) throw error;
      toast({ title: 'Report Cloned', description: `"${report.report_name}" has been cloned.`});
      fetchSavedReports();
    } catch (error) {
       toast({ title: 'Error cloning report', description: (error as Error).message, variant: 'destructive' });
    }
  }

  const handleDeleteReport = async (reportId: string) => {
    try {
        const { error } = await supabase.from('saved_reports').delete().eq('id', reportId);
        if (error) throw error;
        toast({ title: 'Report Deleted'});
        fetchSavedReports();
    } catch (error) {
        toast({ title: 'Error deleting report', description: (error as Error).message, variant: 'destructive' });
    }
  }

  const columnList1: { key: ColumnKeys, label: string }[] = [
    { key: 'asset_id', label: 'Asset ID' },
    { key: 'asset_name', label: 'Asset Name' },
    { key: 'purchase_date', label: 'Purchase Date' },
    { key: 'purchase_cost', label: 'Purchase Cost' },
    { key: 'currency', label: 'Currency' },
    { key: 'order_number', label: 'Order Number' },
    { key: 'serial_number', label: 'Serial Number' },
    { key: 'warranty_expiration', label: 'Warranty Expiration Date' },
    { key: 'notes', label: 'Notes' },
    { key: 'created_at', label: 'Created At' },
  ];
  
  const columnList2: { key: ColumnKeys, label: string }[] = [
    { key: 'product_data', label: 'Product Data' },
    { key: 'category_data', label: 'Category Data' },
    { key: 'manufacturer_data', label: 'Manufacturer Data' },
    { key: 'status_data', label: 'Status Data' },
    { key: 'supplier_data', label: 'Supplier Data' },
    { key: 'location_data', label: 'Location Data' },
    { key: 'department_data', label: 'Department Data' },
    { key: 'depreciation_data', label: 'Depreciation Data' },
    { key: 'checked_out_to', label: 'Checked Out To' },
    { key: 'end_of_life_date', label: 'End of Life Date' },
  ];

  if (loading || !session) {
    return <AppLayout session={session}><AssetReportSkeleton /></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <h1 className="text-2xl font-bold mb-6">Asset Report</h1>
        
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Saved Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>REPORT NAME</TableHead>
                  <TableHead>SCHEDULED</TableHead>
                  <TableHead>DOWNLOAD REPORT</TableHead>
                  <TableHead>CLONE</TableHead>
                  <TableHead>EDIT</TableHead>
                  <TableHead>DELETE</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {savedReports.length > 0 ? savedReports.map(report => (
                  <TableRow key={report.id}>
                    <TableCell className="font-medium">{report.report_name}</TableCell>
                    <TableCell>{report.schedule_enabled ? '✓' : ''}</TableCell>
                    <TableCell>
                      <Button variant="outline" size="sm" onClick={() => handleDownloadReport({ filters: report.filters, columns: report.columns })}>
                        <Download className="mr-2 h-4 w-4" /> Download
                      </Button>
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" onClick={() => handleCloneReport(report)}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    </TableCell>
                    <TableCell>
                       <Button variant="ghost" size="icon" onClick={() => handleOpenScheduleDialog(report)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                    </TableCell>
                    <TableCell>
                       <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDeleteReport(report.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">No saved reports.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Filters */}
              <div className="md:col-span-1 space-y-6">
                <h3 className="text-lg font-semibold">Select Filter</h3>
                <div className="space-y-2">
                  <Label>Location</Label>
                  <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                    <SelectTrigger><SelectValue placeholder="All Locations" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Locations</SelectItem>
                      {locations.map(loc => <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                 <div className="space-y-2">
                  <Label>Department</Label>
                  <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                    <SelectTrigger><SelectValue placeholder="All Departments" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments</SelectItem>
                      {departments.map(dep => <SelectItem key={dep.id} value={dep.id}>{dep.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Supplier</Label>
                   <Select value={selectedSupplier} onValueChange={setSelectedSupplier}>
                    <SelectTrigger><SelectValue placeholder="All Suppliers" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Suppliers</SelectItem>
                      {suppliers.map(sup => <SelectItem key={sup.id} value={sup.supplier_company_name!}>{sup.supplier_company_name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Product</Label>
                   <Select value={selectedProduct} onValueChange={setSelectedProduct}>
                    <SelectTrigger><SelectValue placeholder="All Products" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Products</SelectItem>
                      {products.map(p => <SelectItem key={p.item_name} value={p.item_name}>{p.item_name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Manufacturer</Label>
                   <Select value={selectedManufacturer} onValueChange={setSelectedManufacturer}>
                    <SelectTrigger><SelectValue placeholder="All Manufacturers" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Manufacturers</SelectItem>
                      {manufacturers.map(m => <SelectItem key={m.manufacturer} value={m.manufacturer}>{m.manufacturer}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                 <div className="space-y-2">
                  <Label>Category</Label>
                   <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger><SelectValue placeholder="All Categories" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                 <div className="space-y-2">
                  <Label>Status</Label>
                   <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                    <SelectTrigger><SelectValue placeholder="All Statuses" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      {statuses.map(s => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Columns */}
              <div className="md:col-span-2 space-y-6">
                <h3 className="text-lg font-semibold">Select Columns</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        {columnList1.map(col => (
                            <div key={col.key} className="flex items-center space-x-2">
                                <Checkbox id={col.key} checked={columns[col.key as ColumnKeys]} onCheckedChange={() => handleColumnChange(col.key as ColumnKeys)} />
                                <Label htmlFor={col.key} className="font-normal">{col.label}</Label>
                            </div>
                        ))}
                    </div>
                     <div className="space-y-2">
                        {columnList2.map(col => (
                            <div key={col.key} className="flex items-center space-x-2">
                                <Checkbox id={col.key} checked={columns[col.key as ColumnKeys]} onCheckedChange={() => handleColumnChange(col.key as ColumnKeys)} />
                                <Label htmlFor={col.key} className="font-normal">{col.label}</Label>
                            </div>
                        ))}
                    </div>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2 mt-8">
                <Button onClick={() => handleDownloadReport()}><Download className="mr-2 h-4 w-4"/> Download Report</Button>
                <Button variant="secondary" onClick={() => handleOpenScheduleDialog(null)}><Save className="mr-2 h-4 w-4"/> Save & Schedule Report</Button>
            </div>
          </CardContent>
        </Card>
      </div>
      <ScheduleReportDialog
        isOpen={isScheduleDialogOpen}
        onOpenChange={setIsScheduleDialogOpen}
        onSave={handleSaveSchedule}
        reportToEdit={reportToEdit}
      />
    </AppLayout>
  );
}
