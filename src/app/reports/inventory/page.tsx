'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PhetsarathBase64 } from '@/lib/fonts/Phetsarath';
import { cn } from '@/lib/utils';
import { DateRange } from 'react-day-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { 
  Download, 
  ChevronRight, 
  Search, 
  Boxes,
  Banknote,
  History,
  MapPin,
  FileDown,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarIcon,
  Columns,
  List,
  ChevronDown,
  Trash2,
  Save,
  GripVertical,
  ArrowUpDown,
  Briefcase
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import Link from 'next/link';
import { format } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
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

const initialStockColumns = [
  { id: 'item_code', label: 'Tag ID', visible: true, sortable: true },
  { id: 'item_name', label: 'Technical Description', visible: true, sortable: true },
  { id: 'image_url', label: 'Image', visible: true, sortable: false },
  { id: 'category_name', label: 'Category', visible: true, sortable: true },
  { id: 'project_name', label: 'Project', visible: true, sortable: true },
  { id: 'opening_balance_quantity', label: 'Opening', visible: true, sortable: true },
  { id: 'received_quantity', label: 'Received', visible: true, sortable: true },
  { id: 'issued_quantity', label: 'Issued', visible: true, sortable: true },
  { id: 'remaining_quantity', label: 'Balance', visible: true, sortable: true },
  { id: 'uom_name', label: 'UoM', visible: true, sortable: true },
  { id: 'valuation', label: 'Valuation', visible: true, sortable: true },
];

const initialTransactionColumns = [
  { id: 'item_code', label: 'Tag ID', visible: true, sortable: true },
  { id: 'item_name', label: 'Description', visible: true, sortable: true },
  { id: 'transaction_type', label: 'Type', visible: true, sortable: true },
  { id: 'qty', label: 'Total Qty', visible: true, sortable: true },
  { id: 'uom_name', label: 'UoM', visible: true, sortable: true },
  { id: 'unit_price', label: 'Unit Price', visible: true, sortable: true },
  { id: 'total_cost', label: 'Cost USD', visible: true, sortable: true },
];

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
  onSort: (id: string, dir?: 'asc'|'desc') => void, 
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
      className="h-12 border-b border-slate-100 px-2 bg-slate-50/50 group/header relative align-middle"
    >
        <div className="relative flex items-center justify-center h-full w-full group py-2">
            <span {...listeners} className="absolute left-0 cursor-grab p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <GripVertical className="h-3.5 w-3.5 text-slate-400" />
            </span>
            {sortable ? (
                <button 
                  type="button"
                  onClick={() => onSort?.(id)} 
                  className="flex items-center justify-center w-full h-full px-4 transition-colors focus:outline-none group/btn"
                >
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 group-hover/btn:text-slate-900 text-center whitespace-normal break-words leading-tight">
                    {t(label)}
                  </span>
                  <ArrowUpDown className="absolute right-0 h-3 w-3 opacity-0 group-hover/btn:opacity-100 transition-opacity text-slate-400" />
                </button>
            ) : (
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 text-center px-4 whitespace-normal break-words leading-tight flex items-center justify-center w-full h-full">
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

function useTableConfiguration(prefix: string, defaultColumns: any[]) {
  const [columns, setColumns] = useState(defaultColumns);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [savedViews, setSavedViews] = useState<any[]>([]);
  const [selectedViewId, setSelectedViewId] = useState('default');
  const [saveViewDialogOpen, setSaveViewDialogOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedCols = localStorage.getItem(`${prefix}_inv_columns_v1`);
        if (savedCols) {
          const parsed = JSON.parse(savedCols);
          if (Array.isArray(parsed) && parsed.length > 0) {
              const defaultMap = new Map(defaultColumns.map(c => [c.id, c]));
              const parsedIds = new Set(parsed.map((c: any) => c.id));
              const merged = parsed.map((p: any) => {
                  const d = defaultMap.get(p.id);
                  return d ? { ...d, visible: p.visible } : null;
              }).filter(Boolean);
              defaultColumns.forEach(d => { if (!parsedIds.has(d.id)) merged.push(d); });
              setColumns(merged);
          }
        }
        const savedWidths = localStorage.getItem(`${prefix}_inv_widths_v1`);
        if (savedWidths) setColumnWidths(JSON.parse(savedWidths));
        
        const views = localStorage.getItem(`${prefix}_inv_templates_v1`);
        if (views) setSavedViews(JSON.parse(views));
      } catch (e) {
        console.error(e);
      }
    }
  }, [prefix, defaultColumns]);

  const handleResize = useCallback((id: string, newWidth: number) => {
    setColumnWidths(prev => {
      const next = { ...prev, [id]: newWidth };
      if (typeof window !== 'undefined') localStorage.setItem(`${prefix}_inv_widths_v1`, JSON.stringify(next));
      return next;
    });
  }, [prefix]);

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const handleColumnDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setColumns((currentColumns) => {
        const oldIndex = currentColumns.findIndex((col) => col.id === active.id);
        const newIndex = currentColumns.findIndex((col) => col.id === over.id);
        const next = arrayMove(currentColumns, oldIndex, newIndex);
        if (typeof window !== 'undefined') localStorage.setItem(`${prefix}_inv_columns_v1`, JSON.stringify(next));
        return next;
      });
      setSelectedViewId('custom');
    }
  };

  const handleColumnVisibilityChange = (columnId: string, checked: boolean) => {
    setColumns(prev => {
        const next = prev.map(col => col.id === columnId ? { ...col, visible: checked } : col);
        if (typeof window !== 'undefined') localStorage.setItem(`${prefix}_inv_columns_v1`, JSON.stringify(next));
        return next;
    });
    setSelectedViewId('custom');
  };

  const handleApplyView = (viewId: string) => {
    setSelectedViewId(viewId);
    if (viewId === 'default') {
      setColumns(defaultColumns);
      if (typeof window !== 'undefined') localStorage.removeItem(`${prefix}_inv_columns_v1`);
      return;
    }
    const view = savedViews.find(v => v.id === viewId);
    if (view) {
      const visibilityMap = new Map(view.columns.map((c: any) => [c.id, c.visible]));
      setColumns(prev => {
          const next = prev.map(c => ({
            ...c,
            visible: visibilityMap.has(c.id) ? Boolean(visibilityMap.get(c.id)) : c.visible
          }));
          if (typeof window !== 'undefined') localStorage.setItem(`${prefix}_inv_columns_v1`, JSON.stringify(next));
          return next;
      });
      if (view.widths) {
          setColumnWidths(view.widths);
          if (typeof window !== 'undefined') localStorage.setItem(`${prefix}_inv_widths_v1`, JSON.stringify(view.widths));
      }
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
    if (typeof window !== 'undefined') localStorage.setItem(`${prefix}_inv_templates_v1`, JSON.stringify(updated));
    setNewViewName('');
    setSaveViewDialogOpen(false);
    setSelectedViewId(newView.id);
  };

  const destroyView = (id: string) => {
    const updated = savedViews.filter(v => v.id !== id);
    setSavedViews(updated);
    if (typeof window !== 'undefined') localStorage.setItem(`${prefix}_inv_templates_v1`, JSON.stringify(updated));
    if (selectedViewId === id) setSelectedViewId('default');
  }

  const visibleColumns = useMemo(() => columns.filter(c => c.visible), [columns]);

  return {
    columns, setColumns, columnWidths, setColumnWidths, savedViews, selectedViewId,
    saveViewDialogOpen, setSaveViewDialogOpen, newViewName, setNewViewName,
    handleResize, handleSort, handleColumnDragEnd, handleColumnVisibilityChange,
    handleApplyView, handleSaveView, destroyView, visibleColumns, sortColumn, sortDirection
  };
}

export default function InventoryReportPage() {
  const { t } = useLanguage();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [parts, setParts] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedProject, setSelectedProject] = useState('all');
  const [activeTab, setActiveTab] = useState('stock');
  const [date, setDate] = useState<DateRange | undefined>(undefined);

  const router = useRouter();
  const { toast } = useToast();

  const stockCfg = useTableConfiguration('inv_stock', initialStockColumns);
  const txCfg = useTableConfiguration('inv_transactions', initialTransactionColumns);
  
  const activeCfg = activeTab === 'stock' ? stockCfg : txCfg;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    const getData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (!currentSession) {
        router.push('/login');
        return;
      }
      setSession(currentSession);

      try {
        const [partsRes, transRes, projectsRes, catsRes] = await Promise.all([
          supabase.from('inventory_parts').select('*, groups(id, name, code, category_id, categories(id, name, code)), locations(id, name), uom(name)'),
          supabase.from('transactions').select('item_code, location_id, transaction_type, received_quantity, issued_quantity').eq('part_type', 'inventory_parts'),
          supabase.from('projects').select('id, name'),
          supabase.from('categories').select('id, name').eq('module', 'inventory_parts').order('name'),
        ]);
        
        if (partsRes.error) throw partsRes.error;
        if (transRes.error) throw transRes.error;
        if (projectsRes.error) throw projectsRes.error;
        if (catsRes.error) throw catsRes.error;

        const transMap = new Map<string, { received: number, issued: number }>();
        (transRes.data || []).forEach((t: any) => {
          if (!t.item_code) return;
          const normalizedCode = String(t.item_code).trim();
          const key = `${normalizedCode}_${t.location_id || ''}`;
          const current = transMap.get(key) || { received: 0, issued: 0 };
          if (t.transaction_type === 'Receive') current.received += (t.received_quantity || 0);
          else if (t.transaction_type === 'Issue') current.issued += (t.issued_quantity || 0);
          transMap.set(key, current);
        });

        const mergedParts = (partsRes.data || []).map((part: any) => {
          const normalizedCode = String(part.item_code).trim();
          const key = `${normalizedCode}_${part.location_id || ''}`;
          const aggregates = transMap.get(key) || { received: 0, issued: 0 };
          const remaining = (part.opening_balance_quantity || 0) + aggregates.received - aggregates.issued;
          return {
            ...part,
            received_quantity: aggregates.received,
            issued_quantity: aggregates.issued,
            remaining_quantity: remaining,
          };
        });

        setParts(mergedParts);
        setCategories(catsRes.data || []);
        setProjects(projectsRes.data || []);
        
        // Fetch all transactions for the details tabs
        const { data: allTrans, error: allTransErr } = await supabase.from('transactions').select('*').eq('part_type', 'inventory_parts').order('created_at', { ascending: false });
        if (allTransErr) throw allTransErr;
        setTransactions(allTrans || []);

      } catch (error: any) {
        console.error(error);
        toast({ title: 'Error fetching report data', description: error.message || 'Unknown error', variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    getData();
  }, [router, toast]);

  const filteredParts = useMemo(() => {
    let result = parts.filter(p => {
      const matchesSearch = (p.item_name || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                           (p.item_code || '').toLowerCase().includes(searchQuery.toLowerCase());
      const actualCategoryId = p.category_id || p.groups?.categories?.id || p.groups?.category_id || '';
      const matchesCategory = selectedCategory === 'all' || actualCategoryId === selectedCategory;
      const matchesProject = selectedProject === 'all' || p.project_id === selectedProject;
      return matchesSearch && matchesCategory && matchesProject;
    });

    if (stockCfg.sortColumn) {
      result.sort((a, b) => {
        const getVal = (part: any, col: string) => {
          if (col === 'category_name') return part.groups?.categories?.name;
          if (col === 'project_name') return part.projects?.name;
          if (col === 'uom_name') return part.uom?.name;
          if (col === 'valuation') return (part.remaining_quantity || 0) * (part.unit_price_usd || 0);
          return part[col];
        };
        const aVal = getVal(a, stockCfg.sortColumn!);
        const bVal = getVal(b, stockCfg.sortColumn!);
        if (aVal === bVal) return 0;
        if (aVal === undefined || aVal === null) return 1;
        if (bVal === undefined || bVal === null) return -1;
        const dir = stockCfg.sortDirection === 'asc' ? 1 : -1;
        if (typeof aVal === 'number' && typeof bVal === 'number') return (aVal - bVal) * dir;
        return String(aVal).localeCompare(String(bVal)) * dir;
      });
    }

    return result;
  }, [parts, searchQuery, selectedCategory, selectedProject, stockCfg.sortColumn, stockCfg.sortDirection]);

  const filteredTransactions = useMemo(() => {
    const partsMap = new Map<string, any>();
    parts.forEach(p => partsMap.set(p.item_code, p));

    const rawFiltered = transactions.filter(t => {
      const p = partsMap.get(t.item_code);
      const actualCategoryId = p?.category_id || p?.groups?.categories?.id || p?.groups?.category_id || '';
      
      const matchesSearch = (t.item_name || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                            (t.item_code || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || actualCategoryId === selectedCategory;
      const matchesProject = selectedProject === 'all' || p?.project_id === selectedProject;
                            
      let matchesDate = true;
      if (date?.from) {
        const tDate = new Date(t.created_at);
        if (tDate < date.from) matchesDate = false;
        if (date.to && tDate > new Date(new Date(date.to).setHours(23, 59, 59, 999))) matchesDate = false;
      }
      return matchesSearch && matchesDate && matchesCategory && matchesProject;
    });

    const map = new Map<string, any>();

    rawFiltered.forEach(t => {
      const key = `${t.item_code}_${t.transaction_type}`;
      if (!map.has(key)) {
        const p = partsMap.get(t.item_code);
        map.set(key, {
          id: key,
          item_code: t.item_code,
          item_name: t.item_name,
          transaction_type: t.transaction_type,
          qty: 0,
          uom_name: p?.uom?.name || 'Units',
          unit_price: p?.unit_price_usd || 0,
          total_cost: 0
        });
      }
      const record = map.get(key);
      const qtyToAdd = t.transaction_type === 'Receive' ? (t.received_quantity || 0) : (t.issued_quantity || 0);
      record.qty += qtyToAdd;
      record.total_cost = record.qty * record.unit_price;
    });

    let result = Array.from(map.values());

    if (txCfg.sortColumn) {
      result.sort((a, b) => {
        const aVal = a[txCfg.sortColumn!];
        const bVal = b[txCfg.sortColumn!];
        if (aVal === bVal) return 0;
        if (aVal === undefined || aVal === null) return 1; 
        if (bVal === undefined || bVal === null) return -1;
        const dir = txCfg.sortDirection === 'asc' ? 1 : -1;
        if (typeof aVal === 'number' && typeof bVal === 'number') return (aVal - bVal) * dir;
        return String(aVal).localeCompare(String(bVal)) * dir;
      });
    }

    return result;
  }, [transactions, parts, searchQuery, date, txCfg.sortColumn, txCfg.sortDirection]);

  const receiveTransactions = useMemo(() => filteredTransactions.filter(t => t.transaction_type === 'Receive'), [filteredTransactions]);
  const issueTransactions = useMemo(() => filteredTransactions.filter(t => t.transaction_type === 'Issue'), [filteredTransactions]);

  const stats = useMemo(() => {
    const total = filteredParts.length;
    const totalValue = filteredParts.reduce((acc, curr) => acc + (curr.remaining_quantity * (curr.unit_price_usd || 0)), 0);
    const lowStock = filteredParts.filter(p => (p.minimum_quantity || 0) > 0 && (p.remaining_quantity || 0) < p.minimum_quantity).length;
    return { total, totalValue, lowStock };
  }, [filteredParts]);

  const handleExportCSV = () => {
    let exportData: any[] = [];
    if (activeTab === 'stock') {
      if (filteredParts.length === 0) return toast({ title: "No data to export" });
      const exportCols = stockCfg.visibleColumns.filter(c => c.id !== 'image_url');
      exportData = filteredParts.map(p => {
         const obj: Record<string, any> = {};
         exportCols.forEach(col => {
           if (col.id === 'item_code') obj['Tag ID'] = p.item_code;
           if (col.id === 'item_name') obj['Description'] = p.item_name;
           if (col.id === 'category_name') obj['Category'] = p.groups?.categories?.name;
           if (col.id === 'project_name') obj['Project'] = p.projects?.name;
           if (col.id === 'opening_balance_quantity') obj['Opening'] = p.opening_balance_quantity;
           if (col.id === 'received_quantity') obj['Received'] = p.received_quantity;
           if (col.id === 'issued_quantity') obj['Issued'] = p.issued_quantity;
           if (col.id === 'remaining_quantity') obj['Balance'] = p.remaining_quantity;
           if (col.id === 'uom_name') obj['UoM'] = p.uom?.name;
           if (col.id === 'valuation') obj['Total Value (USD)'] = (p.remaining_quantity || 0) * (p.unit_price_usd || 0);
         });
         return obj;
      });
    } else {
      let dataToExport = filteredTransactions;
      if (activeTab === 'receive') dataToExport = receiveTransactions;
      if (activeTab === 'issue') dataToExport = issueTransactions;
      
      if (dataToExport.length === 0) return toast({ title: "No data to export" });
      exportData = dataToExport.map(t => {
         const obj: Record<string, any> = {};
         txCfg.visibleColumns.forEach(col => {
           if (col.id === 'item_code') obj['Tag ID'] = t.item_code;
           if (col.id === 'item_name') obj['Description'] = t.item_name;
           if (col.id === 'transaction_type') obj['Type'] = t.transaction_type;
           if (col.id === 'qty') obj['Total Qty'] = t.qty;
           if (col.id === 'uom_name') obj['UoM'] = t.uom_name;
           if (col.id === 'unit_price') obj['Unit Price'] = t.unit_price;
           if (col.id === 'total_cost') obj['Cost USD'] = t.total_cost;
         });
         return obj;
      });
    }

    const csv = Papa.unparse(exportData);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', `inventory_report_${format(new Date(), 'yyyyMMdd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "CSV Exported" });
  };

  const handleExportPDF = () => {
    const doc = new jsPDF('landscape');
    doc.addFileToVFS('Phetsarath-Regular.ttf', PhetsarathBase64);
    doc.addFont('Phetsarath-Regular.ttf', 'Phetsarath', 'normal');
    doc.addFont('Phetsarath-Regular.ttf', 'Phetsarath', 'bold');
    doc.setFont('Phetsarath');
    
    doc.setFontSize(18);
    let title = 'Inventory Registry Report';
    if (activeTab === 'receive') title = 'Inventory Receive Report';
    if (activeTab === 'issue') title = 'Inventory Issue Report';
    if (activeTab === 'all') title = 'Inventory Receive & Issue Report';
    
    doc.text(title, 14, 22);
    
    doc.setFontSize(10);
    doc.setTextColor(150);
    doc.text(`Generated on: ${format(new Date(), 'MMMM do, yyyy h:mm a')}`, 14, 30);
    
    let head = [[] as string[]];
    let body: any[] = [];
    
    if (activeTab === 'stock') {
       const exportCols = stockCfg.visibleColumns.filter(c => c.id !== 'image_url');
       head[0] = exportCols.map(c => c.label);
       body = filteredParts.map(p => {
         return exportCols.map(col => {
           if (col.id === 'item_code') return p.item_code || '';
           if (col.id === 'item_name') return p.item_name || '';
           if (col.id === 'category_name') return p.groups?.categories?.name || 'Unset';
           if (col.id === 'project_name') return p.projects?.name || 'N/A';
           if (col.id === 'opening_balance_quantity') return p.opening_balance_quantity || 0;
           if (col.id === 'received_quantity') return p.received_quantity || 0;
           if (col.id === 'issued_quantity') return p.issued_quantity || 0;
           if (col.id === 'remaining_quantity') return p.remaining_quantity || 0;
           if (col.id === 'uom_name') return p.uom?.name || 'Units';
           if (col.id === 'valuation') return `$${((p.remaining_quantity || 0) * (p.unit_price_usd || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
           return '';
         });
       });
    } else {
       let dataToExport = filteredTransactions;
       if (activeTab === 'receive') { dataToExport = receiveTransactions; }
       if (activeTab === 'issue') { dataToExport = issueTransactions; }
       
       head[0] = txCfg.visibleColumns.map(c => c.label);
       body = dataToExport.map(t => {
         return txCfg.visibleColumns.map(col => {
           if (col.id === 'item_code') return t.item_code || '';
           if (col.id === 'item_name') return t.item_name || '';
           if (col.id === 'transaction_type') return t.transaction_type;
           if (col.id === 'qty') return t.qty || 0;
           if (col.id === 'uom_name') return t.uom_name || '';
           if (col.id === 'unit_price') return `$${(t.unit_price || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
           if (col.id === 'total_cost') return `$${(t.total_cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
           return '';
         });
       });
    }

    autoTable(doc, {
      startY: 36,
      head: head,
      body: body,
      styles: { font: 'Phetsarath', fontStyle: 'normal', fontSize: 9, cellPadding: 3 },
      headStyles: { font: 'helvetica', fontStyle: 'bold', fillColor: [79, 126, 237], textColor: 255 },
      alternateRowStyles: { fillColor: [249, 250, 251] },
      didParseCell: function(data) {
        if (data.cell.raw && typeof data.cell.raw === 'string' && !/[\u0E80-\u0EFF]/.test(data.cell.raw)) {
            data.cell.styles.font = 'helvetica';
        }
      }
    });

    doc.save(`Inventory_Report_${format(new Date(), 'yyyyMMdd_HHmmss')}.pdf`);
  };

  const renderStockCell = (part: any, columnId: string) => {
    switch (columnId) {
      case 'image_url': return (
        <div className="flex justify-center">
            {part.image_url ? (
                <div className="size-10 rounded-lg overflow-hidden border bg-white shadow-sm hover:scale-105 transition-transform flex items-center justify-center">
                    <img src={part.image_url} alt="" className="h-full w-full object-cover" />
                </div>
            ) : (
                <div className="size-10 rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-center">
                    <Boxes className="h-4 w-4 text-slate-300" />
                </div>
            )}
        </div>
      );
      case 'item_code': return <span className="font-bold text-foreground hover:text-primary transition-colors font-mono text-[10px] block text-center truncate">{part.item_code || 'N/A'}</span>;
      case 'item_name': return <span className="font-bold text-[11px] block text-center whitespace-normal break-words leading-tight px-2">{part.item_name || 'N/A'}</span>;
      case 'category_name': return <span className="text-[10px] font-bold text-muted-foreground block text-center">{part.groups?.categories?.name || 'N/A'}</span>;
      case 'project_name': return <span className="text-[10px] font-medium flex items-center justify-center gap-1 truncate px-2 text-slate-600"><Briefcase className="h-3 w-3 text-muted-foreground opacity-60 no-print" /> {part.projects?.name || 'N/A'}</span>;
      case 'opening_balance_quantity': return <span className="text-[11px] font-bold text-slate-500 block text-center">{part.opening_balance_quantity || 0}</span>;
      case 'received_quantity': return <span className="text-[11px] font-bold text-success block text-center">+{part.received_quantity || 0}</span>;
      case 'issued_quantity': return <span className="text-[11px] font-bold text-destructive block text-center">-{part.issued_quantity || 0}</span>;
      case 'remaining_quantity': return (
        <div className="flex justify-center">
            <Badge variant={(part.remaining_quantity || 0) < (part.minimum_quantity || 0) ? "destructive" : "success"} className={cn(
            "text-[9px] font-bold uppercase rounded-md py-0.5",
            (part.remaining_quantity || 0) < (part.minimum_quantity || 0) ? "bg-destructive/5 text-destructive border-destructive/20" : "bg-success/5 text-success border-success/20"
            )}>
              {part.remaining_quantity}
            </Badge>
        </div>
      );
      case 'uom_name': return <span className="text-[10px] block text-center text-muted-foreground">{part.uom?.name || 'Units'}</span>;
      case 'valuation': return <span className="font-mono text-[10px] font-bold text-foreground block text-center">${((part.remaining_quantity || 0) * (part.unit_price_usd || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>;
      default: return null;
    }
  };

  const renderTxCell = (t: any, columnId: string) => {
    switch (columnId) {
      case 'item_code': return <span className="font-bold text-foreground transition-colors font-mono text-[10px] block text-center truncate">{t.item_code || 'N/A'}</span>;
      case 'item_name': return <span className="font-bold text-[11px] block text-center whitespace-normal break-words leading-tight px-2">{t.item_name || 'N/A'}</span>;
      case 'transaction_type': return (
        <div className="flex justify-center">
          <Badge variant="outline" className={cn(
            "text-[9px] font-bold uppercase rounded-md py-0.5 whitespace-nowrap",
            t.transaction_type === 'Receive' ? "bg-success/5 text-success border-success/20" : "bg-destructive/5 text-destructive border-destructive/20"
          )}>
            {t.transaction_type === 'Receive' ? <ArrowDownLeft className="h-2.5 w-2.5 mr-1" /> : <ArrowUpRight className="h-2.5 w-2.5 mr-1" />}
            {t.transaction_type}
          </Badge>
        </div>
      );
      case 'qty': return (
        <div className="flex justify-center">
          <span className={cn(
            "text-[10px] font-bold text-center block",
            t.transaction_type === 'Receive' ? 'text-success' : 'text-destructive'
          )}>
            {t.transaction_type === 'Receive' ? '+' : '-'}{t.qty}
          </span>
        </div>
      );
      case 'uom_name': return <span className="text-[10px] block text-center text-muted-foreground">{t.uom_name || 'Units'}</span>;
      case 'unit_price': return <span className="font-mono text-[10px] font-medium block text-center text-slate-500">${(t.unit_price || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>;
      case 'total_cost': return <span className="font-mono text-[10px] font-bold text-foreground block text-center">${(t.total_cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>;
      default: return null;
    }
  };

  if (loading || !session) return <AppLayout session={session}><div className="p-8 space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4 bg-[#F5F2ED] min-h-full font-body print:bg-white print:p-0">
        <div className="space-y-4">
          <div className="no-print flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <Link href="/" className="hover:text-primary transition-colors">{t('Dashboard')}</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Reports')}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary opacity-60">{t('Inventory Analysis')}</span>
          </div>
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3 print:text-2xl">
            <Boxes className="h-8 w-8 text-primary print:h-6 print:w-6" />
            {t('Inventory Report')}
          </h1>
          <p className="hidden print:block text-xs text-slate-500 font-bold uppercase tracking-widest">
            {t('Audit Snapshot:')} {format(new Date(), 'PPP p')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4 print:border print:shadow-none">
            <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary print:bg-slate-50"><Boxes className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Inventory SKUs')}</p><h3 className="text-xl font-bold">{stats.total}</h3></div>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4 print:border print:shadow-none">
            <div className="size-10 rounded-xl bg-success/5 flex items-center justify-center text-success print:bg-slate-50"><Banknote className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Inventory Valuation')}</p><h3 className="text-xl font-bold">${stats.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3></div>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4 print:border print:shadow-none">
            <div className="size-10 rounded-xl bg-destructive/5 flex items-center justify-center text-destructive print:bg-slate-50"><History className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('Low Stock Alerts')}</p><h3 className="text-xl font-bold text-destructive">{stats.lowStock}</h3></div>
          </Card>
        </div>

        <div className="no-print flex flex-col xl:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="relative flex-1 w-full flex items-center px-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input 
              placeholder={t('Filter by item name or code...')} 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
              className="pl-10 h-10 bg-white border-none shadow-sm rounded-2xl text-xs font-medium w-full" 
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 px-1">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant={"outline"} className={cn("h-10 w-full sm:w-[240px] justify-start text-left font-normal bg-white border-none shadow-sm rounded-xl text-[10px] font-bold uppercase tracking-wider", !date && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date?.from ? (date.to ? <>{format(date.from, "LLL dd, y")} - {format(date.to, "LLL dd, y")}</> : format(date.from, "LLL dd, y")) : <span>{t('Filter transactions by Date')}</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0 rounded-[2rem] border-none shadow-2xl overflow-hidden" align="end">
                <Calendar initialFocus mode="range" defaultMonth={date?.from} selected={date} onSelect={setDate} numberOfMonths={2} className="bg-white" />
              </PopoverContent>
            </Popover>
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="h-10 w-32 bg-white border-none shadow-sm rounded-xl text-[10px] font-bold uppercase tracking-wider">
                <SelectValue placeholder={t('Category')} />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                <SelectItem value="all" className="text-xs">{t('All Categories')}</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={selectedProject} onValueChange={setSelectedProject}>
              <SelectTrigger className="h-10 w-32 bg-white border-none shadow-sm rounded-xl text-[10px] font-bold uppercase tracking-wider">
                <SelectValue placeholder={t('Project')} />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                <SelectItem value="all" className="text-xs">{t('All Projects')}</SelectItem>
                {projects.map(p => <SelectItem key={p.id} value={p.id} className="text-xs">{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <Button type="button" variant="outline" onClick={handleExportCSV} className="h-10 px-3 rounded-xl bg-white border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-primary hover:text-white transition-all">
                <Download className="mr-1.5 h-4 w-4 text-primary" /> <span className="hidden sm:inline">{t('Export CSV')}</span>
              </Button>
              <Button type="button" variant="outline" onClick={handleExportPDF} className="h-10 px-3 rounded-xl bg-white border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-primary hover:text-white transition-all">
                <FileDown className="mr-1.5 h-4 w-4 text-primary" /> <span className="hidden sm:inline">{t('Export PDF')}</span>
              </Button>
            </div>
            
            <div className="w-[1px] h-6 bg-slate-200 mx-1 hidden xl:block" />

            <div className="flex items-center gap-1">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="h-10 px-3 rounded-xl bg-white border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-primary min-w-[32px] justify-center">
                        <Columns className="h-4 w-4 sm:mr-1.5 text-primary" /> <span className="hidden sm:inline">{t('Layout')}</span>
                    </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="h-96 w-64 p-2 rounded-2xl shadow-xl border-none" align="end">
                    <ScrollArea className="h-full">
                        <div className="px-3 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 mb-2">{t('Visible Columns')}</div>
                        {activeCfg.columns.map(col => (
                        <DropdownMenuCheckboxItem 
                            key={col.id} 
                            checked={col.visible} 
                            onCheckedChange={(v) => activeCfg.handleColumnVisibilityChange(col.id, v)} 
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
                    <Button variant="outline" className="h-10 px-3 rounded-xl bg-white border-none shadow-sm min-w-[80px] justify-between text-[10px] font-bold uppercase tracking-widest text-primary">
                        <div className="flex items-center">
                        <List className="h-4 w-4 mr-1.5 text-primary" />
                        <span className="truncate hidden sm:inline">
                            {activeCfg.selectedViewId === 'default' ? t('Default View') : 
                            activeCfg.selectedViewId === 'custom' ? t('Custom View') : 
                            activeCfg.savedViews.find(v => v.id === activeCfg.selectedViewId)?.name || t('View')}
                        </span>
                        </div>
                        <ChevronDown className="h-3 w-3 opacity-50 ml-1 hidden sm:block" />
                    </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-[240px] p-2 rounded-2xl shadow-xl border-none">
                    <DropdownMenuItem onClick={() => activeCfg.handleApplyView('default')} className="rounded-xl text-xs py-2.5 font-semibold">
                        {t('Restore Default View')}
                    </DropdownMenuItem>
                    {activeCfg.selectedViewId === 'custom' && (
                        <DropdownMenuItem disabled className="text-[10px] italic text-muted-foreground px-3 py-1">
                        {t('Unsaved Custom View')}
                        </DropdownMenuItem>
                    )}
                    {activeCfg.savedViews.length > 0 && <DropdownMenuSeparator className="bg-slate-50" />}
                    {activeCfg.savedViews.map(view => (
                        <div key={view.id} className="flex items-center justify-between group px-1 py-0.5">
                        <DropdownMenuItem onClick={() => activeCfg.handleApplyView(view.id)} className="flex-1 rounded-xl text-xs py-2.5 font-semibold">{view.name}</DropdownMenuItem>
                        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive/5 rounded-lg" onClick={(e) => { e.stopPropagation(); activeCfg.destroyView(view.id); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                    ))}
                    <DropdownMenuSeparator className="bg-slate-50" />
                    <DropdownMenuItem onClick={() => activeCfg.setSaveViewDialogOpen(true)} className="rounded-xl text-xs py-3 text-primary font-bold"><Save className="h-4 w-4 mr-2" /> {t('Save Current View')}</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <TabsList className="bg-white/60 border border-white/60 shadow-sm rounded-xl h-12 p-1 overflow-x-auto flex-nowrap w-full sm:w-auto justify-start">
              <TabsTrigger value="stock" className="rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white whitespace-nowrap">{t('Stock Balance')}</TabsTrigger>
              <TabsTrigger value="receive" className="rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white whitespace-nowrap">{t('Inventory Receive')}</TabsTrigger>
              <TabsTrigger value="issue" className="rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white whitespace-nowrap">{t('Inventory Issue')}</TabsTrigger>
              <TabsTrigger value="all" className="rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white whitespace-nowrap">{t('Inventory Receive & Issue')}</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="stock" className="m-0 space-y-4">
            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden print:border print:shadow-none print:rounded-none">
                <DndContext id="stock-dnd" sensors={sensors} collisionDetection={closestCenter} onDragEnd={stockCfg.handleColumnDragEnd}>
                    <div className="overflow-x-auto">
                    <Table className="font-body table-fixed w-full">
                        <TableHeader className="bg-slate-50/50 print:bg-slate-100">
                        <TableRow className="h-12 border-b border-slate-100 bg-slate-50/50">
                            <SortableContext items={stockCfg.visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                            {stockCfg.visibleColumns.map((col) => (
                                <SortableHeader 
                                key={col.id} 
                                id={col.id} 
                                label={col.label} 
                                onSort={stockCfg.handleSort} 
                                sortable={col.sortable} 
                                width={stockCfg.columnWidths[col.id] || 150}
                                onResize={stockCfg.handleResize}
                                />
                            ))}
                            </SortableContext>
                        </TableRow>
                        </TableHeader>
                        <TableBody>
                        {filteredParts.length > 0 ? filteredParts.map(p => (
                            <TableRow key={p.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-16 print:h-12">
                            {stockCfg.visibleColumns.map(col => (
                                <TableCell key={col.id} className="py-2 align-middle border-none">
                                    {renderStockCell(p, col.id)}
                                </TableCell>
                            ))}
                            </TableRow>
                        )) : (
                            <TableRow><TableCell colSpan={stockCfg.visibleColumns.length} className="h-64 text-center text-slate-300 font-bold uppercase tracking-widest italic border-none">{t('No data found in registry scope.')}</TableCell></TableRow>
                        )}
                        </TableBody>
                    </Table>
                    </div>
                </DndContext>
            </Card>
          </TabsContent>

          {['receive', 'issue', 'all'].map(tabValue => {
            const data = tabValue === 'receive' ? receiveTransactions : tabValue === 'issue' ? issueTransactions : filteredTransactions;
            return (
                <TabsContent key={tabValue} value={tabValue} className="m-0 space-y-4">
                    <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden print:border print:shadow-none print:rounded-none">
                        <DndContext id={`tx-dnd-${tabValue}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={txCfg.handleColumnDragEnd}>
                            <div className="overflow-x-auto">
                            <Table className="font-body table-fixed w-full">
                                <TableHeader className="bg-slate-50/50 print:bg-slate-100">
                                <TableRow className="h-12 border-b border-slate-100 bg-slate-50/50">
                                    <SortableContext items={txCfg.visibleColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                                    {txCfg.visibleColumns.map((col) => (
                                        <SortableHeader 
                                        key={col.id} 
                                        id={col.id} 
                                        label={col.label} 
                                        onSort={txCfg.handleSort} 
                                        sortable={col.sortable} 
                                        width={txCfg.columnWidths[col.id] || 150}
                                        onResize={txCfg.handleResize}
                                        />
                                    ))}
                                    </SortableContext>
                                </TableRow>
                                </TableHeader>
                                <TableBody>
                                {data.length > 0 ? data.map(t => (
                                    <TableRow key={t.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-16 print:h-12">
                                    {txCfg.visibleColumns.map(col => (
                                        <TableCell key={col.id} className="py-2 align-middle border-none">
                                            {renderTxCell(t, col.id)}
                                        </TableCell>
                                    ))}
                                    </TableRow>
                                )) : (
                                    <TableRow><TableCell colSpan={txCfg.visibleColumns.length} className="h-64 text-center text-slate-300 font-bold uppercase tracking-widest italic border-none">{t('No transactions found in selected period.')}</TableCell></TableRow>
                                )}
                                </TableBody>
                            </Table>
                            </div>
                        </DndContext>
                    </Card>
                </TabsContent>
            );
          })}
        </Tabs>

        <Dialog open={activeCfg.saveViewDialogOpen} onOpenChange={activeCfg.setSaveViewDialogOpen}>
          <DialogContent className="rounded-[2.5rem] border-none shadow-2xl p-8 max-w-sm">
            <DialogHeader className="space-y-3">
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900 tracking-tight">{t('Save View Layout')}</DialogTitle>
              <DialogDescription className="text-xs font-bold uppercase tracking-widest text-slate-400">{t('Template your visible columns and widths for quick access.')}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 ml-1">{t('View Name')}</Label>
                <Input 
                  placeholder={t('e.g. Audit Ready Layout...')} 
                  value={activeCfg.newViewName} 
                  onChange={(e) => activeCfg.setNewViewName(e.target.value)}
                  className="h-12 bg-slate-50 border-none shadow-sm rounded-2xl text-sm font-semibold px-4 focus-visible:ring-primary/20"
                />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0 mt-4">
              <Button type="button" variant="ghost" onClick={() => activeCfg.setSaveViewDialogOpen(false)} className="rounded-xl font-bold h-12 hover:bg-slate-100">{t('Cancel')}</Button>
              <Button type="button" onClick={activeCfg.handleSaveView} className="rounded-xl font-bold px-8 h-12 shadow-lg shadow-primary/20 bg-primary hover:bg-primary/90 text-white">{t('Save View')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
