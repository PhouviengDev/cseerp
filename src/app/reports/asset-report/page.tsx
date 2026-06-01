'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';
import { format } from 'date-fns';
import { 
  Download, 
  Save, 
  Copy, 
  Edit, 
  Trash2, 
  Check, 
  ChevronRight, 
  FileText, 
  PlusCircle, 
  History, 
  Settings2, 
  LayoutGrid,
  Filter,
  CheckCircle2,
  Calendar as CalendarIcon,
  Search,
  Loader2,
  ArrowRight,
  Tag,
  Banknote,
  ShieldCheck,
  MapPin,
  Cpu,
  Car,
  Hash,
  XCircle,
  MousePointer2,
  Clock
} from 'lucide-react';
import type { Location, Department, Supplier, Category, Status } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { ScheduleReportDialog } from '@/components/ScheduleReportDialog';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';

// Unified column registry synced with All Assets page
const initialColumns = {
  // Core Identity
  item_code: true,
  item_name: true,
  asset_name: true,
  serial_number: true,
  status: true,
  condition: true,
  owner: true,
  // Procurement & Finance
  purchase_date: true,
  purchase_value: true,
  original_currency: true,
  exchange_rate: true,
  equivalent_in_usd: true,
  receive_date: true,
  asset_po_number: true,
  order_number: true,
  manufacturer: true,
  supplier: true,
  // Governance & Timeline
  category_name: true,
  group_name: true,
  type_name: true,
  project_name: true,
  useful_life: true,
  warranty_period: true,
  warranty_expiry: true,
  end_of_life_date: true,
  // Placement Context
  location_name: true,
  location_details: true,
  department_name: true,
  floor_name: true,
  color_name: true,
  // Technical Specs (IT)
  cpu: false,
  gpu: false,
  ram: false,
  storage_size: false,
  screen_size: false,
  operating_system: false,
  size: false,
  // Fleet Details (Vehicle)
  brand: false,
  vehicle_model: false,
  license_plate: false,
  engine_no: false,
  vin: false,
  year: false,
  mileage: false,
  // System Metadata
  id: true,
  created_at: true,
  notes: true,
};

type ColumnKeys = keyof typeof initialColumns;

function AssetReportSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="flex justify-between items-center">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-[1.25rem]" />)}
      </div>
      <Skeleton className="h-[500px] w-full rounded-[2.5rem]" />
    </div>
  );
}

export default function AssetReportPage() {
  const { t } = useLanguage();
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

  // Saved reports state
  const [savedReports, setSavedReports] = useState<any[]>([]);
  const [reportToEdit, setReportToEdit] = useState<any | null>(null);
  const [reportToDelete, setReportToDelete] = useState<any | null>(null);

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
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
        ] = await Promise.all([
          supabase.from('locations').select('id, name'),
          supabase.from('departments').select('id, name'),
          supabase.from('suppliers').select('id, supplier_company_name'),
          supabase.from('asset_parts').select('item_name').not('item_name', 'is', null),
          supabase.from('asset_parts').select('manufacturer').not('manufacturer', 'is', null),
          supabase.from('categories').select('id, name'),
          supabase.from('statuses').select('id, name'),
        ]);

        if (locRes.error) throw locRes.error;
        if (depRes.error) throw depRes.error;
        if (supRes.error) throw supRes.error;
        if (prodRes.error) throw prodRes.error;
        if (manRes.error) throw manRes.error;
        if (catRes.error) throw catRes.error;
        if (statRes.error) throw statRes.error;

        setLocations(locRes.data || []);
        setDepartments(depRes.data || []);
        setSuppliers(supRes.data || []);
        
        const uniqueProductNames = [...new Set((prodRes.data || []).map(p => p.item_name))];
        setProducts(uniqueProductNames.map(name => ({ item_name: name as string })));

        const uniqueManufacturers = [...new Set((manRes.data || []).map(m => m.manufacturer))];
        setManufacturers(uniqueManufacturers.map(name => ({ manufacturer: name as string })));

        setCategories(catRes.data || []);
        setStatuses(statRes.data || []);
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

  const toggleGroup = (keys: ColumnKeys[], targetValue?: boolean) => {
    setColumns(prev => {
      const next = { ...prev };
      const newValue = targetValue !== undefined ? targetValue : !keys.every(k => prev[k]);
      keys.forEach(k => { next[k] = newValue; });
      return next;
    });
  };

  const toggleAll = (value: boolean) => {
    setColumns(prev => {
      const next = { ...prev };
      (Object.keys(next) as ColumnKeys[]).forEach(k => { next[k] = value; });
      return next;
    });
  };

  const handleDownloadReport = async (reportConfig?: any) => {
    toast({ title: "Generating Report...", description: "Please wait while we prepare your data."});
    
    const currentFilters = reportConfig?.filters || {
        location: selectedLocation,
        department: selectedDepartment,
        supplier: selectedSupplier,
        product: selectedProduct,
        manufacturer: selectedManufacturer,
        category: selectedCategory,
        status: selectedStatus,
    };

    const currentColumns = reportConfig?.columns || columns;

    try {
        let query = supabase.from('asset_parts').select(`
            *,
            groups(useful_life, categories(name)),
            locations(name),
            departments(name),
            projects(name),
            floors(name),
            types(name),
            colors(name)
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
            if (currentColumns.item_code) rowData['Tag ID'] = row.item_code;
            if (currentColumns.item_name) rowData['Product Name'] = row.item_name;
            if (currentColumns.asset_name) rowData['Asset Name'] = row.asset_name;
            if (currentColumns.serial_number) rowData['Serial Number'] = row.serial_number;
            if (currentColumns.status) rowData['Status'] = row.status;
            if (currentColumns.condition) rowData['Condition'] = row.condition;
            if (currentColumns.owner) rowData['Custodian'] = row.owner;
            if (currentColumns.purchase_date) rowData['Acquisition Date'] = row.purchase_date;
            if (currentColumns.purchase_value) rowData['Purchase Cost'] = row.purchase_value;
            if (currentColumns.original_currency) rowData['Currency'] = row.original_currency;
            if (currentColumns.exchange_rate) rowData['Exchange Rate'] = row.exchange_rate;
            if (currentColumns.equivalent_in_usd) rowData['Cost USD'] = row.equivalent_in_usd;
            if (currentColumns.receive_date) rowData['Receive Date'] = row.receive_date;
            if (currentColumns.asset_po_number) rowData['Asset PO Number'] = row.asset_po_number;
            if (currentColumns.order_number) rowData['Order Number'] = row.order_number;
            if (currentColumns.manufacturer) rowData['Manufacturer'] = row.manufacturer;
            if (currentColumns.supplier) rowData['Supplier'] = row.supplier;
            if (currentColumns.category_name) rowData['Category'] = row.groups?.categories?.name;
            if (currentColumns.group_name) rowData['Group'] = row.groups?.name;
            if (currentColumns.type_name) rowData['Type'] = row.types?.name;
            if (currentColumns.project_name) rowData['Project'] = row.projects?.name;
            if (currentColumns.useful_life) rowData['Service Life'] = row.useful_life || row.groups?.useful_life;
            if (currentColumns.warranty_period) rowData['Warranty Months'] = row.warranty_period;
            if (currentColumns.warranty_expiry) rowData['Warranty Expiry'] = row.warranty_expiry;
            if (currentColumns.end_of_life_date) rowData['End of Life'] = row.end_of_life_date;
            if (currentColumns.location_name) rowData['Site Location'] = row.locations?.name;
            if (currentColumns.location_details) rowData['Room / Details'] = row.location_details;
            if (currentColumns.department_name) rowData['Department'] = row.departments?.name;
            if (currentColumns.floor_name) rowData['Floor Level'] = row.floors?.name;
            if (currentColumns.color_name) rowData['Color Identity'] = row.colors?.name;
            if (currentColumns.cpu) rowData['CPU'] = row.cpu;
            if (currentColumns.gpu) rowData['GPU'] = row.gpu;
            if (currentColumns.ram) rowData['RAM'] = row.ram;
            if (currentColumns.storage_size) rowData['Storage'] = row.storage_size;
            if (currentColumns.screen_size) rowData['Display'] = row.screen_size;
            if (currentColumns.operating_system) rowData['OS Environment'] = row.operating_system;
            if (currentColumns.size) rowData['Physical Size'] = row.size;
            if (currentColumns.brand) rowData['Vehicle Brand'] = row.brand;
            if (currentColumns.vehicle_model) rowData['Vehicle Model'] = row.vehicle_model;
            if (currentColumns.license_plate) rowData['License Plate'] = row.license_plate;
            if (currentColumns.engine_no) rowData['Engine No'] = row.engine_no;
            if (currentColumns.vin) rowData['VIN'] = row.vin;
            if (currentColumns.year) rowData['Mfg Year'] = row.year;
            if (currentColumns.mileage) rowData['Mileage'] = row.mileage;
            if (currentColumns.notes) rowData['Notes'] = row.notes;
            if (currentColumns.id) rowData['Database ID'] = row.id;
            if (currentColumns.created_at) rowData['System Created'] = row.created_at;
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
        link.setAttribute('download', `asset_report_${format(new Date(), 'yyyyMMdd')}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast({ title: 'Report Downloaded'});

    } catch (error) {
         toast({ title: "Error Downloading Report", description: (error as Error).message, variant: 'destructive'});
    }
  };
  
  const handleSaveSchedule = async (values: any) => {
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
    };

    if (reportToEdit) {
      setSavedReports(prev => prev.map(r => r.id === reportToEdit.id ? { ...reportToEdit, ...reportData } : r));
      toast({ title: "Report Updated", description: `"${values.report_name}" has been updated.` });
    } else {
      const newReport = { ...reportData, id: crypto.randomUUID() };
      setSavedReports(prev => [...prev, newReport]);
      toast({ title: "Report Saved", description: `"${values.report_name}" has been saved.` });
    }
    
    setReportToEdit(null);
    setIsScheduleDialogOpen(false);
  };
  
  const handleCloneReport = (report: any) => {
    const newName = `${report.report_name} (Copy)`;
    const newReport = { ...report, id: crypto.randomUUID(), report_name: newName };
    setSavedReports(prev => [...prev, newReport]);
    toast({ title: "Report Cloned", description: `"${newName}" has been created.` });
  };
  
  const handleEditReport = (report: any) => {
    setReportToEdit(report);
    const { filters, columns: savedCols } = report;
    setSelectedLocation(filters.location);
    setSelectedDepartment(filters.department);
    setSelectedSupplier(filters.supplier);
    setSelectedProduct(filters.product);
    setSelectedManufacturer(filters.manufacturer);
    setSelectedCategory(filters.category);
    setSelectedStatus(filters.status);
    setColumns(savedCols);
    setIsScheduleDialogOpen(true);
  };

  const handleDeleteClick = (report: any) => {
    setReportToDelete(report);
  };
  
  const handleDeleteConfirm = () => {
    if (reportToDelete) {
        setSavedReports(prev => prev.filter(r => r.id !== reportToDelete.id));
        setReportToDelete(null);
        toast({title: "Report Deleted"});
    }
  };

  const columnGroups = [
    {
      title: 'Core Identity',
      icon: Tag,
      columns: [
        { key: 'item_code' as ColumnKeys, label: 'Tag ID' },
        { key: 'item_name' as ColumnKeys, label: 'Product Name' },
        { key: 'asset_name' as ColumnKeys, label: 'Asset Name' },
        { key: 'serial_number' as ColumnKeys, label: 'Serial Number' },
        { key: 'status' as ColumnKeys, label: 'Current Status' },
        { key: 'condition' as ColumnKeys, label: 'Condition' },
        { key: 'owner' as ColumnKeys, label: 'Custodian' },
      ]
    },
    {
      title: 'Procurement & Finance',
      icon: Banknote,
      columns: [
        { key: 'purchase_date' as ColumnKeys, label: 'Acquisition Date' },
        { key: 'purchase_value' as ColumnKeys, label: 'Purchase Cost' },
        { key: 'original_currency' as ColumnKeys, label: 'Currency' },
        { key: 'exchange_rate' as ColumnKeys, label: 'Exchange Rate' },
        { key: 'equivalent_in_usd' as ColumnKeys, label: 'Cost USD' },
        { key: 'receive_date' as ColumnKeys, label: 'Receive Date' },
        { key: 'asset_po_number' as ColumnKeys, label: 'Asset PO Number' },
        { key: 'order_number' as ColumnKeys, label: 'Order Number' },
        { key: 'manufacturer' as ColumnKeys, label: 'Manufacturer' },
        { key: 'supplier' as ColumnKeys, label: 'Supplier' },
      ]
    },
    {
      title: 'Governance & Timeline',
      icon: ShieldCheck,
      columns: [
        { key: 'category_name' as ColumnKeys, label: 'Category' },
        { key: 'group_name' as ColumnKeys, label: 'Group' },
        { key: 'type_name' as ColumnKeys, label: 'Type' },
        { key: 'project_name' as ColumnKeys, label: 'Project' },
        { key: 'useful_life' as ColumnKeys, label: 'Service Life' },
        { key: 'warranty_period' as ColumnKeys, label: 'Warranty Period' },
        { key: 'warranty_expiry' as ColumnKeys, label: 'Warranty Expiry' },
        { key: 'end_of_life_date' as ColumnKeys, label: 'End of Life' },
      ]
    },
    {
      title: 'Placement Context',
      icon: MapPin,
      columns: [
        { key: 'location_name' as ColumnKeys, label: 'Site Location' },
        { key: 'location_details' as ColumnKeys, label: 'Room / Details' },
        { key: 'department_name' as ColumnKeys, label: 'Department' },
        { key: 'floor_name' as ColumnKeys, label: 'Floor Level' },
        { key: 'color_name' as ColumnKeys, label: 'Color Identity' },
      ]
    },
    {
      title: 'Technical Specs (IT)',
      icon: Cpu,
      columns: [
        { key: 'cpu' as ColumnKeys, label: 'Processor' },
        { key: 'gpu' as ColumnKeys, label: 'Graphics' },
        { key: 'ram' as ColumnKeys, label: 'Memory' },
        { key: 'storage_size' as ColumnKeys, label: 'Storage' },
        { key: 'screen_size' as ColumnKeys, label: 'Display' },
        { key: 'operating_system' as ColumnKeys, label: 'OS Environment' },
        { key: 'size' as ColumnKeys, label: 'Physical Size' },
      ]
    },
    {
      title: 'Fleet Details (Vehicle)',
      icon: Car,
      columns: [
        { key: 'brand' as ColumnKeys, label: 'Brand' },
        { key: 'vehicle_model' as ColumnKeys, label: 'Model' },
        { key: 'license_plate' as ColumnKeys, label: 'License Plate' },
        { key: 'engine_no' as ColumnKeys, label: 'Engine Number' },
        { key: 'vin' as ColumnKeys, label: 'Chassis / VIN' },
        { key: 'year' as ColumnKeys, label: 'Mfg. Year' },
        { key: 'mileage' as ColumnKeys, label: 'Odometer' },
      ]
    },
    {
      title: 'System Metadata',
      icon: Hash,
      columns: [
        { key: 'id' as ColumnKeys, label: 'Database ID' },
        { key: 'created_at' as ColumnKeys, label: 'System Created' },
        { key: 'notes' as ColumnKeys, label: 'Administrative Notes' },
      ]
    }
  ];

  if (loading || !session) {
    return <AppLayout session={session}><AssetReportSkeleton /></AppLayout>;
  }

  const StatCard = ({ icon: Icon, label, value, sublabel, color }: { icon: any, label: string, value: string | number, sublabel?: string, color: string }) => (
    <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
      <CardContent className="py-1 px-3 flex items-center gap-2.5">
        <div className={cn("size-7 rounded-xl flex items-center justify-center transition-colors shadow-inner", color)}>
          <Icon className="h-4.5 w-4.5" />
        </div>
        <div className="space-y-0.5 min-w-0 flex-1">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
          <div className="flex items-baseline gap-2 min-w-0">
            <h3 className="text-xl font-bold text-slate-900 truncate">{value}</h3>
            {sublabel && <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter shrink-0">{sublabel}</span>}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-3 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href="/" className="hover:text-primary transition-colors">{t('Dashboard')}</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Reports')}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary opacity-60">{t('Asset Report')}</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <FileText className="h-6 w-6 text-primary" />
                </div>
                {t('Report Builder')}
              </h1>
              <p className="text-slate-500 text-sm font-medium pl-1">{t('Construct sophisticated datasets for analysis and audits.')}</p>
            </div>
          </div>
        </div>

        {/* Analytical Hub */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
          <StatCard 
            icon={History} 
            label={t("Saved Templates")} 
            value={savedReports.length} 
            sublabel={t("Ready")} 
            color="bg-primary/5 text-primary" 
          />
          <StatCard 
            icon={Settings2} 
            label={t("Active Criteria")} 
            value={t("Dynamic")} 
            sublabel={t("Configurable")} 
            color="bg-amber-50 text-amber-600" 
          />
          <StatCard 
            icon={CheckCircle2} 
            label={t("Compliance ready")} 
            value={t("Audit-Ready")} 
            sublabel={t("Exportable")} 
            color="bg-success/5 text-success" 
          />
        </div>

        {/* Saved Reports Section */}
        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-4 px-8 flex flex-row items-center justify-between">
            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{t('My Reports Library')}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-b border-slate-100 h-14">
                  <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Report identity')}</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Status')}</TableHead>
                  <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Direct Action')}</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">{t('Management')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {savedReports.length > 0 ? (
                  savedReports.map((report) => (
                    <TableRow key={report.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-8 font-bold text-slate-900 text-sm">{report.report_name}</TableCell>
                      <TableCell className="text-center">
                        {report.schedule_enabled ? (
                          <Badge className="bg-success/10 text-success border-none text-[9px] uppercase tracking-widest px-2.5 py-0.5">
                            <Clock className="h-3 w-3 mr-1.5" /> {t('Scheduled')}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[9px] uppercase tracking-widest text-slate-300 border-slate-100">{t('Manual')}</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Button variant="outline" size="sm" onClick={() => handleDownloadReport(report)} className="rounded-xl h-9 border-slate-200 bg-white font-bold text-[10px] uppercase tracking-widest px-5 hover:bg-primary hover:text-white transition-all shadow-sm">
                          <Download className="mr-2 h-3.5 w-3.5" /> {t('Export Now')}
                        </Button>
                      </TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => handleCloneReport(report)} className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-md transition-all"><Copy className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => handleEditReport(report)} className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDeleteClick(report)} className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="h-32 text-center">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <FileText className="h-8 w-8 text-slate-200" />
                        <p className="text-xs text-slate-400 font-medium italic">{t('No personal reports saved in your library.')}</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Builder Hub */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-1.5 pb-12">
          {/* Filter Configurator */}
          <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden flex flex-col h-fit">
            <CardHeader className="bg-slate-900 py-6 px-8 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl -mr-16 -mt-16" />
              <CardTitle className="text-[10px] font-bold uppercase tracking-[0.3em] text-primary-foreground/60 relative z-10">{t('Logic Filters')}</CardTitle>
              <div className="mt-4 flex items-center gap-3 relative z-10">
                <div className="size-10 rounded-xl bg-white/5 backdrop-blur-md flex items-center justify-center border border-white/10 shadow-inner">
                  <Filter className="h-5 w-5 text-primary" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xl font-bold text-white tracking-tight">{t('Scope Criteria')}</p>
                  <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">{t('Narrow your dataset')}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-5 bg-white -mt-4 rounded-t-[2rem] relative z-20 shadow-[0_-8px_30px_rgb(0,0,0,0.04)]">
              {[
                { label: 'Site Location', value: selectedLocation, setter: setSelectedLocation, options: locations, key: 'id', display: 'name' },
                { label: 'Department', value: selectedDepartment, setter: setSelectedDepartment, options: departments, key: 'id', display: 'name' },
                { label: 'Supplier', value: selectedSupplier, setter: setSelectedSupplier, options: suppliers, key: 'supplier_company_name', display: 'supplier_company_name' },
                { label: 'Product Model', value: selectedProduct, setter: setSelectedProduct, options: products, key: 'item_name', display: 'item_name' },
                { label: 'Manufacturer', value: selectedManufacturer, setter: setSelectedManufacturer, options: manufacturers, key: 'manufacturer', display: 'manufacturer' },
                { label: 'Category', value: selectedCategory, setter: setSelectedCategory, options: categories, key: 'id', display: 'name' },
                { label: 'Asset Status', value: selectedStatus, setter: setSelectedStatus, options: statuses, key: 'name', display: 'name' },
              ].map((filter) => (
                <div key={filter.label} className="space-y-1.5">
                  <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t(filter.label)}</Label>
                  <Select value={filter.value} onValueChange={filter.setter}>
                    <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl font-bold px-4 text-xs transition-all hover:bg-white hover:shadow-sm">
                      <SelectValue placeholder={t('All Options')} />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl max-h-[300px]">
                      <SelectItem value="all" className="text-xs">{t('All Options')}</SelectItem>
                      {filter.options.map((opt: any) => (
                        <SelectItem key={opt[filter.key]} value={opt[filter.key]} className="text-xs py-2.5">{opt[filter.display]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Column Architect */}
          <Card className="lg:col-span-2 rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden flex flex-col">
            <CardHeader className="bg-slate-50/50 py-6 px-8 border-b border-slate-100 flex flex-row items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center">
                  <LayoutGrid className="h-5 w-5 text-primary" />
                </div>
                <div className="space-y-0.5">
                  <CardTitle className="text-xl font-serif font-bold text-slate-900 tracking-tight">{t('Column Architect')}</CardTitle>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Construct your dataset structure')}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => toggleAll(true)} className="h-8 px-3 rounded-xl font-bold text-[9px] uppercase tracking-widest text-primary hover:bg-primary/5">
                  {t('Select All')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => toggleAll(false)} className="h-8 px-3 rounded-xl font-bold text-[9px] uppercase tracking-widest text-slate-400 hover:bg-slate-50">
                  {t('Clear All')}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-8">
              <ScrollArea className="h-[600px] pr-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10 pb-8">
                  {columnGroups.map((group) => {
                    const groupKeys = group.columns.map(c => c.key);
                    const isAllSelected = groupKeys.every(k => columns[k]);
                    
                    return (
                      <div key={group.title} className="space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                          <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary flex items-center gap-2">
                            <group.icon className="h-3.5 w-3.5" />
                            {t(group.title)}
                          </h4>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-6 px-2 text-[8px] uppercase font-bold text-slate-400 hover:text-primary transition-colors"
                            onClick={() => toggleGroup(groupKeys)}
                          >
                            {isAllSelected ? t('Uncheck All') : t('Select Group')}
                          </Button>
                        </div>
                        <div className="space-y-1.5">
                          {group.columns.map(col => (
                            <div key={col.key} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50/50 border border-slate-100 hover:border-primary/20 hover:bg-white transition-all group/item">
                              <Label htmlFor={col.key} className="text-xs font-bold text-slate-600 group-hover/item:text-slate-900 cursor-pointer flex-1">
                                {t(col.label)}
                              </Label>
                              <Checkbox 
                                id={col.key} 
                                checked={columns[col.key]} 
                                onCheckedChange={() => handleColumnChange(col.key)} 
                                className="rounded-lg size-5 data-[state=checked]:bg-primary data-[state=checked]:border-primary" 
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>

              <div className="mt-8 pt-8 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Button onClick={() => handleDownloadReport()} size="lg" className="h-14 rounded-2xl bg-slate-900 hover:bg-slate-800 transition-all font-bold text-xs uppercase tracking-[0.2em] shadow-xl shadow-slate-900/20 active:scale-[0.98]">
                  <Download className="mr-3 h-5 w-5" /> {t('Download Snapshot')}
                </Button>
                <Button variant="secondary" onClick={() => { setReportToEdit(null); setIsScheduleDialogOpen(true) }} size="lg" className="h-14 rounded-2xl bg-white border border-slate-200 font-bold text-xs uppercase tracking-[0.2em] shadow-sm hover:bg-slate-50 active:scale-[0.98]">
                  <Save className="mr-3 h-5 w-5" /> {t('Save Template')}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ScheduleReportDialog
        isOpen={isScheduleDialogOpen}
        onOpenChange={setIsScheduleDialogOpen}
        onSave={handleSaveSchedule}
        reportToEdit={reportToEdit}
      />

      <AlertDialog open={!!reportToDelete} onOpenChange={() => setReportToDelete(null)}>
        <AlertDialogContent className="rounded-[2.5rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">{t('Purge Report Blueprint?')}</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This will delete the configuration for <strong>"{reportToDelete?.report_name}"</strong>. Any automated schedules associated with this report will be terminated.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">{t('Keep Blueprint')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg shadow-destructive/20">{t('Purge Template')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
