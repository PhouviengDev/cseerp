'use client';

import { useEffect, useMemo, useState, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { License, Category, Location, Department } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { 
  PlusCircle, 
  Search, 
  Edit, 
  Trash2, 
  Download, 
  Columns, 
  ArrowUpDown, 
  GripVertical, 
  Ticket,
  User,
  Monitor,
  ShieldAlert,
  Users,
  Calendar as CalendarIcon,
  Filter,
  Check,
  ChevronRight,
  RefreshCw,
  Save,
  List,
  ChevronDown,
  LayoutGrid,
  MoreVertical,
  KeyRound,
  ExternalLink,
  ShieldCheck,
  ArrowUpRight
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { format, isPast, isBefore, addDays } from 'date-fns';
import { LicenseForm } from '@/components/LicenseForm';
import { AssignLicenseDialog } from '@/components/AssignLicenseDialog';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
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
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Papa from 'papaparse';

type LicenseWithRelations = License & {
  categories: Category | null;
  locations: Location | null;
  departments: Department | null;
  assignments: { id: string; employee_name?: string; asset_id?: string }[];
};

const initialColumns = [
  { id: 'image_url', label: 'Image', visible: true, sortable: false },
  { id: 'name', label: 'License Identity', visible: true, sortable: true },
  { id: 'checked_out_to', label: 'Assigned To', visible: true, sortable: false },
  { id: 'seats', label: 'Seat Inventory', visible: true, sortable: true },
  { id: 'checkout_in', label: 'Quick Action', visible: true, sortable: false },
  { id: 'product', label: 'Product', visible: true, sortable: true },
  { id: 'expiration_date', label: 'Expiry', visible: true, sortable: true },
  { id: 'manufacturer', label: 'Vendor', visible: true, sortable: true },
  { id: 'purchase_cost', label: 'Cost (USD)', visible: true, sortable: true },
  { id: 'auto_renewal', label: 'Renew', visible: true, sortable: true },
];

type ColumnTemplate = {
  id: string;
  name: string;
  columns: { id: string; visible: boolean }[];
};

const SortableHeader = ({ id, label, onSort, sortable }: { id: string, label: string, onSort: (id: string) => void, sortable: boolean }) => {
  const { t } = useLanguage();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative',
    zIndex: isDragging ? 10 : 0,
  };

  return (
    <TableHead ref={setNodeRef} style={style} {...attributes} className="h-14 px-4 bg-slate-50/50">
        <div className="relative flex items-center justify-center h-full w-full group">
            <span {...listeners} className="absolute left-0 cursor-grab p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <GripVertical className="h-3.5 w-3.5 text-slate-400" />
            </span>
            {sortable ? (
                <button 
                  onClick={() => onSort(id)} 
                  className="flex items-center justify-center w-full h-full px-6 transition-colors focus:outline-none group/btn"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 group-hover/btn:text-slate-900 text-center line-clamp-1">{t(label)}</span>
                  <ArrowUpDown className="absolute right-2 h-3 w-3 opacity-30 group-hover/btn:opacity-100 transition-opacity" />
                </button>
            ) : (
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-2 mx-auto text-center">{t(label)}</span>
            )}
        </div>
    </TableHead>
  );
};

function LicensesSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-5 bg-[#F5F2ED] min-h-full">
      <div className="flex justify-between items-center">
        <Skeleton className="h-10 w-48 rounded-xl" />
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-[500px] w-full rounded-[2.5rem]" />
    </div>
  );
}

function LicensesPageContent() {
  const { t } = useLanguage();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [licenses, setLicenses] = useState<LicenseWithRelations[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isAssignDialogOpen, setAssignDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedLicense, setSelectedLicense] = useState<LicenseWithRelations | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const router = useRouter();
  const { toast } = useToast();

  const COLUMN_STORAGE_KEY = 'licenseColumnsOrder_v5';
  const COLUMN_TEMPLATES_KEY = 'licenseColumnTemplates_v1';
  const VIEW_MODE_KEY = 'licenseViewMode_v1';
  
  const [columns, setColumns] = useState(initialColumns);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [savedTemplates, setSavedTemplates] = useState<ColumnTemplate[]>([]);
  const [isSaveTemplateDialogOpen, setSaveTemplateDialogOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('default');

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

      const savedTmpl = localStorage.getItem(COLUMN_TEMPLATES_KEY);
      if (savedTmpl) {
        setSavedTemplates(JSON.parse(savedTmpl));
      }

      const savedViewMode = localStorage.getItem(VIEW_MODE_KEY);
      if (savedViewMode === 'grid' || savedViewMode === 'list') {
        setViewMode(savedViewMode);
      }
    } catch (e) {
      console.error("Failed to load columns config", e);
    }
    setIsInitialLoad(false);
  }, []);

  useEffect(() => {
    if (!isInitialLoad) {
      localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(columns.map(({ id, visible }) => ({ id, visible }))));
      localStorage.setItem(VIEW_MODE_KEY, viewMode);
    }
  }, [columns, viewMode, isInitialLoad]);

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
    toast({ title: 'View Saved', description: `"${newTemplate.name}" has been created.` });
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
      toast({ title: 'View Applied', description: `Applied "${template.name}" template.` });
    }
  };

  const handleDeleteTemplate = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = savedTemplates.filter(t => t.id !== id);
    setSavedTemplates(updated);
    localStorage.setItem(COLUMN_TEMPLATES_KEY, JSON.stringify(updated));
    if (selectedTemplateId === id) setSelectedTemplateId('default');
    toast({ title: 'View Deleted' });
  };

  const handleColumnVisibilityChange = (columnId: string, checked: boolean) => {
    setColumns(prev => prev.map(col => col.id === columnId ? { ...col, visible: checked } : col));
    setSelectedTemplateId('custom');
  };

  const fetchLicenses = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('licenses')
        .select('*, assignments:license_assignments(id, employee_name, asset_id)')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setLicenses(data as any[] || []);
    } catch (error) {
      toast({ title: 'Error fetching licenses', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
        return;
      }
      await fetchLicenses();
    };
    getSessionAndData();
  }, [router, toast]);

  const handleActionComplete = () => {
    fetchLicenses();
    setCreateDialogOpen(false);
    setEditDialogOpen(false);
    setAssignDialogOpen(false);
    setSelectedLicense(null);
  };

  const openAssignDialog = (license: LicenseWithRelations) => {
    setSelectedLicense(license);
    setAssignDialogOpen(true);
  };
  
  const openEditDialog = (license: LicenseWithRelations) => {
    setSelectedLicense(license);
    setEditDialogOpen(true);
  };
  
  const openDeleteDialog = (license: LicenseWithRelations) => {
    setSelectedLicense(license);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedLicense) return;
    try {
      await supabase.from('license_assignments').delete().eq('license_id', selectedLicense.id);
      await supabase.from('licenses').delete().eq('id', selectedLicense.id);
      toast({ title: 'Success!', description: 'License deleted successfully.' });
      handleActionComplete();
    } catch (error) {
      toast({ title: 'Error deleting license', description: (error as Error).message, variant: 'destructive' });
    }
  };

  const [sortColumn, setSortColumn] = useState<string | null>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const filteredAndSortedLicenses = useMemo(() => {
    let filtered = licenses.filter(license => {
      const query = searchQuery.toLowerCase();
      return (
        license.name?.toLowerCase().includes(query) ||
        license.product?.toLowerCase().includes(query) ||
        license.manufacturer?.toLowerCase().includes(query) ||
        license.id.toLowerCase().includes(query)
      );
    });

    if (sortColumn) {
      filtered.sort((a, b) => {
        let aValue: any;
        let bValue: any;

        switch(sortColumn) {
          case 'seats': aValue = a.total_seats - (a.assignments?.length || 0); bValue = b.total_seats - (b.assignments?.length || 0); break;
          default: aValue = (a as any)[sortColumn]; bValue = (b as any)[sortColumn];
        }

        if (aValue === null || aValue === undefined) return sortDirection === 'asc' ? 1 : -1;
        if (bValue === null || bValue === undefined) return sortDirection === 'asc' ? -1 : 1;

        if (typeof aValue === 'number' && typeof bValue === 'number') return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
        if (typeof aValue === 'string' && typeof bValue === 'string') return sortDirection === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
        return 0;
      });
    }

    return filtered;
  }, [licenses, searchQuery, sortColumn, sortDirection]);

  const paginatedLicenses = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAndSortedLicenses.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAndSortedLicenses, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedLicenses.length / rowsPerPage);
  
  const totalSeatsCount = licenses.reduce((acc, lic) => acc + lic.total_seats, 0);
  const assignedSeatsTotal = licenses.reduce((acc, lic) => acc + (lic.assignments?.length || 0), 0);
  const totalAssetsCount = licenses.length;
  const alertCount = licenses.filter(lic => {
    if (!lic.expiration_date) return false;
    const exp = new Date(lic.expiration_date);
    return isBefore(exp, addDays(new Date(), 30));
  }).length;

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

  const renderCellContent = (license: LicenseWithRelations, columnId: string) => {
    const assignments = license.assignments || [];
    const assigned = assignments.length;
    const available = license.total_seats - assigned;

    switch (columnId) {
      case 'image_url': return (
        <Link href={`/asset/licenses/${license.id}`} className="flex justify-center">
          <div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden shrink-0 transition-all hover:scale-105 shadow-sm">
            {license.image_url ? (
              <img src={license.image_url} alt={license.name} className="h-full w-full object-contain p-1.5" />
            ) : (
              <Ticket className="h-5 w-5 text-slate-300" />
            )}
          </div>
        </Link>
      );
      case 'name': return (
        <div className="flex flex-col gap-1 min-w-0">
          <Link 
            href={`/asset/licenses/${license.id}`} 
            className="text-sm font-bold text-slate-900 hover:text-primary transition-colors truncate block group-hover:translate-x-0.5 duration-200 text-center"
          >
            {license.name}
          </Link>
          <div className="flex items-center gap-2 justify-center">
            <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-mono font-bold text-slate-500 uppercase tracking-tighter border border-slate-200/50 shadow-inner">
              ID: {license.id.substring(0, 8).toUpperCase()}
            </span>
            {license.product && (
              <span className="text-[10px] text-slate-400 font-medium truncate italic max-w-[120px]">
                {license.product}
              </span>
            )}
          </div>
        </div>
      );
      case 'product': return <span className="text-sm font-semibold text-slate-600 block text-center">{license.product}</span>;
      case 'checked_out_to': {
        if (assignments.length === 0) return <span className="text-slate-300 text-[10px] font-bold uppercase tracking-widest italic block text-center">Inventory</span>;
        return (
          <div className="flex flex-wrap gap-1.5 max-w-[200px] justify-center mx-auto">
            {assignments.slice(0, 2).map(a => (
              <div key={a.id} className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[9px] font-bold text-slate-700 border border-slate-200 shadow-sm transition-all hover:border-primary/30">
                {a.employee_name ? <User className="h-3.5 w-3.5 text-primary/60" /> : <Monitor className="h-3.5 w-3.5 text-primary/60" />}
                <span className="truncate max-w-[80px] text-xs leading-none">{a.employee_name || a.asset_id?.substring(0, 6)}</span>
              </div>
            ))}
            {assignments.length > 2 && (
              <Badge variant="secondary" className="rounded-full px-2 py-0.5 text-[9px] bg-slate-100 text-slate-500 border-none font-bold">
                +{assignments.length - 2}
              </Badge>
            )}
          </div>
        );
      }
      case 'seats': return (
        <div className="min-w-[160px] space-y-2 mx-auto">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-1.5">
              <div className={cn("size-1.5 rounded-full", available > 0 ? "bg-success" : "bg-destructive")} />
              <span className={cn("text-[10px] font-bold tracking-widest uppercase", available > 0 ? "text-success" : "text-destructive")}>
                {available} Free
              </span>
            </div>
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">{license.total_seats} Total</span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden shadow-inner">
            <div 
              className={cn("h-full transition-all duration-500", available > 0 ? "bg-success" : "bg-destructive")} 
              style={{ width: `${(available / license.total_seats) * 100}%` }} 
            />
          </div>
        </div>
      );
      case 'checkout_in': return (
        <div className="flex items-center gap-2 justify-center">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => openAssignDialog(license)} 
            disabled={available <= 0} 
            className="h-8 px-4 rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-success hover:text-white hover:border-success font-bold text-[10px] uppercase tracking-widest transition-all active:scale-95 shadow-sm group/btn"
          >
            Deploy
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => openAssignDialog(license)} 
            disabled={assigned <= 0} 
            className="h-8 px-4 rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-primary hover:text-white hover:border-primary font-bold text-[10px] uppercase tracking-widest transition-all active:scale-95 shadow-sm group/btn"
          >
            Manage
          </Button>
        </div>
      );
      case 'expiration_date': {
        const expDate = license.expiration_date ? new Date(license.expiration_date) : null;
        const expired = expDate ? isPast(expDate) : false;
        const soon = expDate ? isBefore(expDate, addDays(new Date(), 30)) : false;
        
        if (!expDate) return <span className="text-slate-300 text-[9px] uppercase font-bold tracking-[0.2em] block text-center">Indefinite</span>;
        
        return (
          <div className="flex justify-center">
            <div className={cn(
              "inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold border shadow-sm",
              expired ? "bg-destructive/5 text-destructive border-destructive/10" : 
              soon ? "bg-amber-50 text-amber-700 border-amber-100" : 
              "bg-slate-50 text-slate-600 border-slate-100"
            )}>
              <CalendarIcon className="h-3 w-3 opacity-60" />
              {format(expDate, 'MMM d, yyyy')}
            </div>
          </div>
        );
      }
      case 'manufacturer': return <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block text-center">{license.manufacturer || '-'}</span>;
      case 'purchase_cost': return (
        <div className="flex flex-col items-center">
          <span className="font-mono text-[11px] font-bold text-slate-900">
            {license.purchase_cost ? `$${license.purchase_cost.toLocaleString()}` : '-'}
          </span>
          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{license.purchase_currency || 'USD'}</span>
        </div>
      );
      case 'auto_renewal': return (
        <div className="flex justify-center">
          <Badge variant="outline" className={cn(
            "text-[9px] uppercase font-bold tracking-widest px-2.5 py-0.5 rounded-md border-none",
            license.auto_renewal_enabled ? "bg-primary/5 text-primary" : "bg-slate-100 text-slate-400"
          )}>
            {license.auto_renewal_enabled ? 'Auto' : 'Manual'}
          </Badge>
        </div>
      );
      default: return null;
    }
  };

  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

  const handleExport = () => {
    if (filteredAndSortedLicenses.length === 0) {
      toast({ title: 'No data to export' });
      return;
    }

    const dataToExport = filteredAndSortedLicenses.map(license => ({
      'License ID': license.id,
      'Name': license.name,
      'Product': license.product,
      'Vendor': license.manufacturer,
      'Total Seats': license.total_seats,
      'Assigned Seats': license.assignments?.length || 0,
      'Available Seats': license.total_seats - (license.assignments?.length || 0),
      'Expiration Date': license.expiration_date ? format(new Date(license.expiration_date), 'yyyy-MM-dd') : 'Indefinite',
      'Cost': license.purchase_cost,
      'Currency': license.purchase_currency,
      'Auto Renewal': license.auto_renewal_enabled ? 'Yes' : 'No'
    }));

    const csv = Papa.unparse(dataToExport);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', `software_licenses_${format(new Date(), 'yyyyMMdd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful' });
  };

  if (loading || !session) return <AppLayout session={session}><LicensesSkeleton /></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-5 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <span>{t('Assets')}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Licenses')}</span>
          </div>
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-4">
                {t('Software Licenses')}
              </h1>
            </div>
            <div className="flex items-center gap-3 w-full lg:w-auto">
              <Button onClick={() => setCreateDialogOpen(true)} className="flex-1 lg:flex-none shadow-md rounded-xl h-8 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] uppercase tracking-widest">
                <PlusCircle className="mr-2 h-4 w-4" /> {t('New')}
              </Button>
            </div>
          </div>
        </div>

        {/* Analytical Stats Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-primary/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-primary/10 shadow-inner">
                <Ticket className="h-4.5 w-4.5 text-primary" />
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Total Licenses')}</p>
                <h3 className="text-xl font-bold text-slate-900 leading-tight">{totalAssetsCount}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-success/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-success/10 shadow-inner">
                <Users className="h-4.5 w-4.5 text-success" />
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Active Seats')}</p>
                <h3 className="text-xl font-bold text-success leading-tight">{assignedSeatsTotal} <span className="text-sm font-bold text-slate-300">/ {totalSeatsCount}</span></h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className={cn(
                "size-7 rounded-xl flex items-center justify-center transition-colors shadow-inner",
                alertCount > 0 ? "bg-destructive/5 group-hover:bg-destructive/10" : "bg-slate-50"
              )}>
                <ShieldAlert className={cn("h-4.5 w-4.5", alertCount > 0 ? "text-destructive" : "text-slate-200")} />
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Expiry Alerts')}</p>
                <h3 className={cn("text-xl font-bold leading-tight", alertCount > 0 ? "text-destructive" : "text-slate-900")}>{alertCount}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Unified Search & Utility Bar */}
        <div className="flex flex-col md:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
            <div className="relative flex-1 w-full flex items-center px-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input 
                  placeholder={t("Search license name, vendor or ID...")} 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-10 pr-64 h-8 bg-white border-none shadow-sm rounded-xl focus-visible:ring-primary/20 text-xs font-medium w-full placeholder:text-[10px]" 
                />
                
                <div className="absolute right-2 flex items-center gap-1">
                  <Button 
                    variant="outline" 
                    onClick={handleExport} 
                    className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600"
                  >
                    <Download className="mr-1.5 h-3 w-3 text-primary" />
                    {t('Export')}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600">
                        <Columns className="mr-1 h-3 w-3 text-primary" />
                        {t('Layout')}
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
                      <Button variant="outline" className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm min-w-[80px] justify-between text-[10px] font-bold uppercase tracking-widest text-slate-600">
                        <div className="flex items-center">
                          <List className="h-3 w-3 mr-1 text-primary" />
                          <span className="truncate">
                            {selectedTemplateId === 'default' ? t('Default View') : 
                             selectedTemplateId === 'custom' ? t('Custom View') : 
                             savedTemplates.find(t => t.id === selectedTemplateId)?.name || 'View'}
                          </span>
                        </div>
                        <ChevronDown className="h-2.5 w-2.5 opacity-50" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-[240px] p-2 rounded-2xl shadow-xl border-none">
                      <DropdownMenuItem onClick={() => handleApplyTemplate('default')} className="rounded-xl text-xs py-2.5 font-semibold">
                        {t('Default View')}
                      </DropdownMenuItem>
                      {selectedTemplateId === 'custom' && (
                        <DropdownMenuItem disabled className="text-[10px] italic text-muted-foreground px-3 py-1">
                          {t('Unsaved Custom View')}
                        </DropdownMenuItem>
                      )}
                      {savedTemplates.length > 0 && <DropdownMenuSeparator className="bg-slate-50" />}
                      {savedTemplates.map(tmpl => (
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
                        <Save className="h-4 w-4 mr-2" /> {t('Save Current View')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
            </div>
            
            <div className="flex items-center gap-1.5 bg-white/50 p-1 rounded-xl border border-slate-200/50 flex-1 lg:flex-none">
              <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as any)} className="w-auto">
                <TabsList className="bg-transparent h-7 p-0 gap-1">
                  <TabsTrigger value="list" className="rounded-lg h-6 px-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] font-bold uppercase tracking-widest">
                    <List className="h-3 w-3 mr-1.5" /> {t('List')}
                  </TabsTrigger>
                  <TabsTrigger value="grid" className="rounded-lg h-6 px-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm text-[10px] font-bold uppercase tracking-widest">
                    <LayoutGrid className="h-3 w-3 mr-1.5" /> {t('Grid')}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
        </div>

        {/* Table Content */}
        {viewMode === 'list' ? (
          <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColumnDragEnd}>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50/50 h-12">
                    <TableRow className="hover:bg-transparent border-b border-slate-100">
                      <SortableContext items={visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                        {visibleColumns.map((column) => (
                          <SortableHeader key={column.id} id={column.id} label={column.label} onSort={handleSort} sortable={column.sortable} />
                        ))}
                      </SortableContext>
                      <TableHead className="text-right pr-10 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50">{t('Actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAndSortedLicenses.length > 0 ? (
                      paginatedLicenses.map((license) => (
                        <TableRow key={license.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-24">
                          {visibleColumns.map(column => (
                            <TableCell key={column.id} className="py-5 h-24 px-4 text-center">
                              {renderCellContent(license, column.id)}
                            </TableCell>
                          ))}
                          <TableCell className="text-right pr-10 py-5">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                              <Button variant="ghost" size="icon" onClick={() => openEditDialog(license)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(license)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={visibleColumns.length + 1} className="h-64 text-center">
                          <div className="flex flex-col items-center justify-center gap-3">
                            <div className="size-16 bg-slate-50 rounded-3xl flex items-center justify-center">
                              <Ticket className="h-8 w-8 text-slate-200" />
                            </div>
                            <div className="space-y-1">
                              <p className="font-bold text-slate-900">{t('No licenses found')}</p>
                              <p className="text-xs text-slate-400 max-w-[240px] mx-auto">{t('Try adjusting your filters or adding a new software license to the system.')}</p>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </DndContext>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {paginatedLicenses.length > 0 ? (
              paginatedLicenses.map((license) => {
                const assignments = license.assignments || [];
                const assigned = assignments.length;
                const available = license.total_seats - assigned;
                const util = (assigned / license.total_seats) * 100;
                const expDate = license.expiration_date ? new Date(license.expiration_date) : null;
                const expired = expDate ? isPast(expDate) : false;

                return (
                  <Card key={license.id} className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden group hover:shadow-xl transition-all duration-500 hover:-translate-y-1 flex flex-col">
                    <div className="p-4 pb-3 flex justify-between items-start border-b border-slate-50">
                      <div className="size-12 rounded-2xl border bg-white shadow-sm flex items-center justify-center overflow-hidden shrink-0 group-hover:scale-110 transition-transform duration-500">
                        {license.image_url ? (
                          <img src={license.image_url} alt={license.name} className="h-full w-full object-contain p-2" />
                        ) : (
                          <KeyRound className="h-6 w-6 text-slate-200" />
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <Badge variant={expired ? 'destructive' : 'success'} className="text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 border-none shadow-sm">
                          {expired ? t('Expired') : t('Active')}
                        </Badge>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg opacity-40 hover:opacity-100">
                              <MoreVertical className="h-3.5 w-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-xl border-none shadow-2xl w-40 p-1.5">
                            <DropdownMenuItem onClick={() => openEditDialog(license)} className="rounded-lg text-xs py-2"><Edit className="h-3.5 w-3.5 mr-2" />{t('Edit Record')}</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openAssignDialog(license)} className="rounded-lg text-xs py-2"><ArrowUpRight className="h-3.5 w-3.5 mr-2" />{t('Manage Seats')}</DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-slate-50" />
                            <DropdownMenuItem onClick={() => openDeleteDialog(license)} className="rounded-lg text-xs py-2 text-destructive hover:bg-destructive/5"><Trash2 className="h-3.5 w-3.5 mr-2" />{t('Delete License')}</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                    
                    <CardContent className="p-4 space-y-4 flex-1 flex flex-col">
                      <div className="space-y-1">
                        <h3 className="font-bold text-slate-900 leading-tight group-hover:text-primary transition-colors line-clamp-1 text-sm text-center">{license.name}</h3>
                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider text-center">{license.manufacturer || t('Unknown Vendor')}</p>
                      </div>

                      <div className="space-y-2 bg-slate-50/50 p-3 rounded-xl border border-slate-100/50">
                        <div className="flex justify-between items-end text-[9px] font-bold uppercase tracking-widest text-slate-400">
                          <span>{t('Utilization')}</span>
                          <span className="text-primary">{util.toFixed(0)}%</span>
                        </div>
                        <Progress value={util} className="h-1 bg-slate-200/50" />
                        <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase tracking-tighter">
                          <span className="flex items-center gap-1"><Users className="h-2.5 w-2.5" /> {assigned} {t('Assigned')}</span>
                          <span>{available} {t('Free')}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                        <div className="space-y-0.5 text-center">
                          <p className="flex items-center gap-1 justify-center"><CalendarIcon className="h-2.5 w-2.5 opacity-60" /> {t('Expiry')}</p>
                          <p className="text-slate-900 truncate">{expDate ? format(expDate, 'MMM d, yyyy') : t('Indefinite')}</p>
                        </div>
                        <div className="space-y-0.5 text-center">
                          <p className="flex items-center gap-1 justify-center"><ShieldCheck className="h-2.5 w-2.5 opacity-60" /> {t('Cost')}</p>
                          <p className="text-slate-900 truncate">{license.purchase_cost ? `$${license.purchase_cost.toLocaleString()}` : '-'}</p>
                        </div>
                      </div>

                      <div className="pt-1 mt-auto">
                        <Button 
                          className="w-full h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[9px] uppercase tracking-widest shadow-lg active:scale-95 transition-all"
                          onClick={() => openAssignDialog(license)}
                          disabled={available <= 0}
                        >
                          <Users className="h-3.5 w-3.5 mr-1.5" /> {t('Assign Seat')}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            ) : (
              <div className="col-span-full h-64 flex flex-col items-center justify-center bg-white/50 rounded-[2.5rem] border border-dashed border-slate-200">
                <Ticket className="h-10 w-10 text-slate-200 mb-2" />
                <p className="text-sm font-medium text-slate-400">{t('No licenses matching current filters.')}</p>
              </div>
            )}
          </div>
        )}

        {/* Clean Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Inventory')}</span>
              <span className="font-bold text-slate-900">{filteredAndSortedLicenses.length} {t('Records')}</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Rows:')}</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[60px] h-8 bg-white border-none shadow-sm rounded-xl font-bold text-[10px]"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 20, 50, 100].map(v => <SelectItem key={v} value={String(v)} className="rounded-lg">{v}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest" suppressHydrationWarning>{t('Previous')}</Button>
            <div className="h-8 px-4 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-[10px] tracking-widest shadow-inner">
              {t('Page')} {page} {t('of')} {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest" suppressHydrationWarning>{t('Next')}</Button>
          </div>
        </div>
      </div>
      
      {/* Dialogs */}
      <Dialog open={isSaveTemplateDialogOpen} onOpenChange={setSaveTemplateDialogOpen}>
        <DialogContent className="rounded-[2rem] border-none shadow-2xl p-8">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{t('Save Current View')}</DialogTitle>
            <DialogDescription className="font-medium text-slate-500">{t('Preserve your current column selection and scaling as a reusable template.')}</DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-2">
            <Label htmlFor="templateName" className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">{t('Save View Layout')}</Label>
            <Input 
              id="templateName" 
              placeholder="e.g. IT Audit View" 
              value={newTemplateName} 
              onChange={(e) => setNewTemplateName(e.target.value)} 
              className="h-12 rounded-xl bg-slate-50 border-slate-100"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setSaveTemplateDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase tracking-widest">{t('Reset')}</Button>
            <Button onClick={handleSaveTemplate} disabled={!newTemplateName.trim()} className="rounded-xl px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest">{t('Save View')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
          <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-3xl font-serif font-bold text-slate-900">{t('New Asset')}</DialogTitle>
              <DialogDescription className="text-slate-500 font-medium">{t('Add a new software entitlement to the organization inventory.')}</DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-8 overflow-y-auto flex-1">
            <LicenseForm license={null} onFormSubmitted={handleActionComplete} />
          </div>
        </DialogContent>
      </Dialog>
      
      {selectedLicense && (
        <>
          <Dialog open={isAssignDialogOpen} onOpenChange={setAssignDialogOpen}>
            <DialogContent className="max-w-3xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
              <div className="bg-slate-50 p-8 border-b border-slate-100">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{t('Manage')} {t('Seat Inventory')}: {selectedLicense.name}</DialogTitle>
                  <DialogDescription className="mt-2">
                    <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                      <Users className="h-3.5 w-3.5" />
                      {selectedLicense.total_seats - (selectedLicense.assignments?.length || 0)} {t('Free')}
                    </span>
                  </DialogDescription>
                </DialogHeader>
              </div>
              <div className="p-8">
                <AssignLicenseDialog license={selectedLicense} onAssignmentChanged={handleActionComplete} />
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader>
                  <DialogTitle className="text-3xl font-serif font-bold text-slate-900">{t('Edit Asset')}</DialogTitle>
                  <DialogDescription className="font-medium text-slate-500">{t('Update technical metadata for')}: <span className="text-primary font-bold">{selectedLicense.name}</span></DialogDescription>
                </DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <LicenseForm license={selectedLicense} onFormSubmitted={handleActionComplete} />
              </div>
            </DialogContent>
          </Dialog>

          <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
              <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
                  <AlertDialogHeader className="space-y-4">
                    <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
                      <Trash2 className="h-8 w-8 text-destructive" />
                    </div>
                    <div className="space-y-2">
                      <AlertDialogTitle className="text-2xl font-bold text-slate-900">{t('Delete Asset?')}</AlertDialogTitle>
                      <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                        {t('This will permanently remove')} <strong>"{selectedLicense.name}"</strong> {t('and all its associated seat assignment records. This action is final and cannot be reversed.')}
                      </AlertDialogDescription>
                    </div>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="mt-10 gap-3">
                    <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">{t('Keep Record')}</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg shadow-destructive/20">{t('Delete Permanently')}</AlertDialogAction>
                  </AlertDialogFooter>
              </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </AppLayout>
  );
}

export default function LicensesPage() {
    return (
        <Suspense fallback={<LicensesSkeleton />}>
            <LicensesPageContent />
        </Suspense>
    )
}