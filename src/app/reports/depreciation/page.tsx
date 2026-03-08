'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from '@/components/ui/table';
import { format, startOfYear, startOfMonth, isAfter, differenceInMonths, differenceInDays, getDaysInMonth, endOfYear } from 'date-fns';
import type { SparePart, Category } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Calculator, Tag, List, Layers, Info, ChevronDown, GripVertical, ArrowUpDown, ChevronRight, Banknote, ShieldCheck, Clock, RefreshCw, CheckCircle2 } from 'lucide-react';
import Papa from 'papaparse';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Link from 'next/link';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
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
import { Separator } from '@/components/ui/separator';

const formatUSD = (amount: number | null | undefined) => {
  const val = amount || 0;
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatLAK = (amount: number | null | undefined) => {
  const val = amount || 0;
  return `${val.toLocaleString('en-US')} ₭`;
};

const formatTHB = (amount: number | null | undefined) => {
  const val = amount || 0;
  return `${val.toLocaleString('en-US')} ฿`;
};

const MONTHS = [
  { value: '1', label: 'January' }, { value: '2', label: 'February' }, { value: '3', label: 'March' },
  { value: '4', label: 'April' }, { value: '5', label: 'May' }, { value: '6', label: 'June' },
  { value: '7', label: 'July' }, { value: '8', label: 'August' }, { value: '9', label: 'September' },
  { value: '10', label: 'October' }, { value: '11', label: 'November' }, { value: '12', label: 'December' },
];

const SortableReportHeader = ({ 
  id, 
  label, 
  className, 
  onSort, 
  sortable = true 
}: { 
  id: string, 
  label: string, 
  className?: string,
  onSort?: (id: string) => void,
  sortable?: boolean
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative',
    zIndex: isDragging ? 10 : 0,
  };

  return (
    <TableHead ref={setNodeRef} style={style} {...attributes} className={cn("px-4 py-4 h-12 bg-slate-50/50", className)}>
      <div className="flex items-center gap-1">
        <span {...listeners} className="cursor-grab p-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <GripVertical className="h-3.5 w-3.5 text-slate-400" />
        </span>
        {sortable ? (
          <Button 
            variant="ghost" 
            onClick={() => onSort?.(id)}
            className="h-auto p-0 hover:bg-transparent hover:text-slate-900 flex items-center gap-1.5"
          >
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{label}</span>
            <ArrowUpDown className="h-3 w-3 opacity-50" />
          </Button>
        ) : (
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{label}</span>
        )}
      </div>
    </TableHead>
  );
};

const groupColumnDefs = [
  { id: 'name', label: 'CATEGORY', className: '' },
  { id: 'lakTotal', label: 'LAK', className: 'text-right' },
  { id: 'thbTotal', label: 'THB', className: 'text-right' },
  { id: 'usdOrigTotal', label: 'USD', className: 'text-right' },
  { id: 'usdCost', label: 'TOTAL COST (USD)', className: 'text-right' },
  { id: 'prevAccum', label: 'OPENING ACCUM.', className: 'text-right' },
  { id: 'cyAccum', label: 'CY ACCUM.', className: 'text-right' },
  { id: 'dailyDepr', label: 'DAY DEPR.', className: 'text-right' },
  { id: 'cmAccum', label: 'MONTH DEPR.', className: 'text-right' },
  { id: 'accumulated', label: 'TOTAL ACCUM.', className: 'text-right' },
  { id: 'nbv', label: 'TOTAL NBV', className: 'text-right' },
  { id: 'percent', label: '% DEPR.', className: 'text-center' },
];

const detailColumnDefs = [
  { id: 'item_code', label: 'CODE', className: '' },
  { id: 'asset_name', label: 'NAME', className: '' },
  { id: 'purchase_value', label: 'PURCHASE COST', className: 'text-right' },
  { id: 'lak', label: 'LAK', className: 'text-right' },
  { id: 'thb', label: 'THB', className: 'text-right' },
  { id: 'usd', label: 'USD', className: 'text-right' },
  { id: 'original_currency', label: 'CURR.', className: '' },
  { id: 'receive_date', label: 'RECEIVE DATE', className: '' },
  { id: 'usdCost', label: 'COST (USD)', className: 'text-right' },
  { id: 'usefulLifeDisplay', label: 'LIFE', className: 'text-right' },
  { id: 'prevAccum', label: 'OPENING ACCUM.', className: 'text-right' },
  { id: 'cyAccum', label: 'CY ACCUM.', className: 'text-right' },
  { id: 'dailyDepr', label: 'DAY DEPR.', className: 'text-right' },
  { id: 'cmAccum', label: 'MONTH DEPR.', className: 'text-right' },
  { id: 'accumulated', label: 'TOTAL ACCUM.', className: 'text-right' },
  { id: 'nbv', label: 'NBV', className: 'text-right' },
  { id: 'percentDepr', label: '%', className: 'text-center' },
];

export default function DepreciationReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const sessionRef = useRef<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [years, setYears] = useState<string[]>([]);
  
  // Sorting states
  const [groupSortColumn, setGroupSortColumn] = useState<string>('name');
  const [groupSortDirection, setGroupSortDirection] = useState<'asc' | 'desc'>('asc');
  
  const [detailSortColumn, setDetailSortColumn] = useState<string>('item_code');
  const [detailSortDirection, setDetailSortDirection] = useState<'asc' | 'desc'>('asc');

  // Column rearrangement states
  const [groupColumns, setGroupColumns] = useState(groupColumnDefs);
  const [detailColumns, setDetailColumns] = useState(detailColumnDefs);

  // Pagination state
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  
  const router = useRouter();
  const { toast } = useToast();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleGroupDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setGroupColumns((current) => {
        const oldIndex = current.findIndex((col) => col.id === active.id);
        const newIndex = current.findIndex((col) => col.id === over.id);
        return arrayMove(current, oldIndex, newIndex);
      });
    }
  };

  const handleDetailDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setDetailColumns((current) => {
        const oldIndex = current.findIndex((col) => col.id === active.id);
        const newIndex = current.findIndex((col) => col.id === over.id);
        return arrayMove(current, oldIndex, newIndex);
      });
    }
  };

  const handleGroupSort = (columnId: string) => {
    if (groupSortColumn === columnId) {
      setGroupSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setGroupSortColumn(columnId);
      setGroupSortDirection('asc');
    }
  };

  const handleDetailSort = (columnId: string) => {
    if (detailSortColumn === columnId) {
      setDetailSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setDetailSortColumn(columnId);
      setDetailSortDirection('asc');
    }
  };

  useEffect(() => {
    setMounted(true);
    const now = new Date();
    setSelectedDay(String(now.getDate()));
    setSelectedMonth(String(now.getMonth() + 1));
    setSelectedYear(String(now.getFullYear()));
    setYears(Array.from({ length: 11 }, (_, i) => String(now.getFullYear() - 5 + i)));

    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (currentSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = currentSession;
        setSession(currentSession);
      }
      if (!currentSession) {
        router.push('/login');
        return;
      }

      setLoading(true);
      try {
        const [assetsRes, categoriesRes] = await Promise.all([
          supabase.from('asset_parts')
            .select('*, groups (useful_life, category_id, categories (id, name, code, description))')
            .not('purchase_value', 'is', null)
            .neq('status', 'Disposed')
            .order('item_code'),
          supabase.from('categories').select('*').order('name', { ascending: true })
        ]);
        if (assetsRes.error) throw assetsRes.error;
        if (categoriesRes.error) throw categoriesRes.error;
        setAssets(assetsRes.data as any[] || []);
        setCategories(categoriesRes.data || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    getSessionAndData();
  }, [router]);

  const daysArray = useMemo(() => {
    if (!mounted || !selectedYear || !selectedMonth) return [];
    const count = getDaysInMonth(new Date(parseInt(selectedYear), parseInt(selectedMonth) - 1));
    return Array.from({ length: count }, (_, i) => String(i + 1));
  }, [selectedMonth, selectedYear, mounted]);

  useEffect(() => {
    if (mounted && selectedDay && daysArray.length > 0 && parseInt(selectedDay) > daysArray.length) {
      setSelectedDay(String(daysArray.length));
    }
  }, [daysArray, selectedDay, mounted]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [selectedCategoryId, selectedDay, selectedMonth, selectedYear]);

  const assetSummaries = useMemo(() => {
    if (!mounted || !selectedYear || !selectedMonth || !selectedDay) return [];
    
    const year = parseInt(selectedYear);
    const month = parseInt(selectedMonth);
    const day = parseInt(selectedDay);
    const referenceDate = new Date(year, month - 1, day);
    const startOfSelectedMonth = startOfMonth(referenceDate);

    let filteredAssets = assets;
    if (selectedCategoryId !== 'all') {
      filteredAssets = assets.filter(a => a.groups?.categories?.id === selectedCategoryId);
    }

    const processed = filteredAssets.map(asset => {
      const usdCost = asset.equivalent_in_usd || asset.purchase_value || 0;
      const receiveDateRaw = asset.receive_date || asset.purchase_date;
      const receiveDate = receiveDateRaw ? new Date(receiveDateRaw) : new Date();
      const usefulLifeYears = asset.useful_life || asset.groups?.useful_life || 5;
      const yearlyDepr = usefulLifeYears > 0 ? usdCost / usefulLifeYears : 0;
      const dailyDepr = yearlyDepr / 365;

      const totalDays = isAfter(receiveDate, referenceDate) ? 0 : differenceInDays(referenceDate, receiveDate) + 1;
      const accumulated = Math.min(usdCost, Math.max(0, totalDays * dailyDepr));
      
      const endOfPrevYear = new Date(year - 1, 11, 31, 23, 59, 59);
      const daysUntilEndPrevYear = isAfter(receiveDate, endOfPrevYear) ? 0 : differenceInDays(endOfPrevYear, receiveDate) + 1;
      const prevAccum = Math.min(usdCost, Math.max(0, daysUntilEndPrevYear * dailyDepr));

      const cyAccum = Math.max(0, accumulated - prevAccum);

      const cmAccumStart = receiveDate > startOfSelectedMonth ? receiveDate : startOfSelectedMonth;
      const daysInCM = isAfter(receiveDate, referenceDate) ? 0 : Math.max(0, differenceInDays(referenceDate, cmAccumStart) + 1);
      const cmAccum = Math.min(accumulated, Math.max(0, daysInCM * dailyDepr));

      return {
        ...asset,
        usdCost,
        usefulLifeDisplay: `${usefulLifeYears}y`,
        yearlyDepr,
        dailyDepr,
        accumulated,
        cyAccum,
        cmAccum,
        prevAccum,
        nbv: usdCost - accumulated,
        percentDepr: usdCost > 0 ? (accumulated / usdCost) * 100 : 0,
        lak: asset.original_currency === 'LAK' ? asset.purchase_value : 0,
        thb: asset.original_currency === 'THB' ? asset.purchase_value : 0,
        usd: asset.original_currency === 'USD' ? asset.purchase_value : 0,
      };
    });

    if (detailSortColumn) {
      processed.sort((a, b) => {
        let aValue = (a as any)[detailSortColumn];
        let bValue = (b as any)[detailSortColumn];

        if (detailSortColumn === 'receive_date') {
          aValue = aValue ? new Date(aValue).getTime() : 0;
          bValue = bValue ? new Date(bValue).getTime() : 0;
        }

        if (aValue === bValue) return 0;
        const order = detailSortDirection === 'asc' ? 1 : -1;
        
        if (typeof aValue === 'number' && typeof bValue === 'number') return (aValue - bValue) * order;
        return String(aValue).localeCompare(String(bValue)) * order;
      });
    }

    return processed;
  }, [assets, selectedDay, selectedMonth, selectedYear, selectedCategoryId, mounted, detailSortColumn, detailSortDirection]);

  const totals = useMemo(() => {
    return assetSummaries.reduce((acc, curr) => {
      acc.usdCost += curr.usdCost;
      acc.yearlyDepr += curr.yearlyDepr;
      acc.dailyDepr += curr.dailyDepr;
      acc.cmAccum += curr.cmAccum;
      acc.cyAccum += curr.cyAccum;
      acc.prevAccum += curr.prevAccum;
      acc.accumulated += curr.accumulated;
      acc.nbv += curr.nbv;
      
      if (curr.original_currency === 'LAK') acc.lakTotal += (curr.purchase_value || 0);
      if (curr.original_currency === 'THB') acc.thbTotal += (curr.purchase_value || 0);
      if (curr.original_currency === 'USD') acc.usdOrigTotal += (curr.purchase_value || 0);
      
      return acc;
    }, { usdCost: 0, yearlyDepr: 0, dailyDepr: 0, cmAccum: 0, cyAccum: 0, prevAccum: 0, accumulated: 0, nbv: 0, lakTotal: 0, thbTotal: 0, usdOrigTotal: 0 });
  }, [assetSummaries]);

  const categoryAggregates = useMemo(() => {
    const aggregates = new Map<string, { 
      usdCost: number, yearlyDepr: number, dailyDepr: number, cmAccum: number, cyAccum: number, prevAccum: number, accumulated: number, nbv: number,
      lakTotal: number, thbTotal: number, usdOrigTotal: number
    }>();

    assetSummaries.forEach(asset => {
      const catName = asset.groups?.categories?.name || 'Uncategorized';
      const catDescription = asset.groups?.categories?.description;
      const catCode = asset.groups?.categories?.code;
      
      let categoryDisplayName = catName;
      if (catDescription || catCode) {
        const parts = [];
        if (catDescription) parts.push(catDescription);
        if (catCode) parts.push(`"${catCode}"`);
        categoryDisplayName += ` (${parts.join(' ')})`;
      }

      const existing = aggregates.get(categoryDisplayName) || { 
        usdCost: 0, yearlyDepr: 0, dailyDepr: 0, cmAccum: 0, cyAccum: 0, prevAccum: 0, accumulated: 0, nbv: 0,
        lakTotal: 0, thbTotal: 0, usdOrigTotal: 0
      };
      
      const newStats = {
        usdCost: existing.usdCost + asset.usdCost,
        yearlyDepr: existing.yearlyDepr + asset.yearlyDepr,
        dailyDepr: existing.dailyDepr + asset.dailyDepr,
        cmAccum: existing.cmAccum + asset.cmAccum,
        cyAccum: existing.cyAccum + asset.cyAccum,
        prevAccum: existing.prevAccum + asset.prevAccum,
        accumulated: existing.accumulated + asset.accumulated,
        nbv: existing.nbv + asset.nbv,
        lakTotal: existing.lakTotal + (asset.original_currency === 'LAK' ? (asset.purchase_value || 0) : 0),
        thbTotal: existing.thbTotal + (asset.original_currency === 'THB' ? (asset.purchase_value || 0) : 0),
        usdOrigTotal: existing.usdOrigTotal + (asset.original_currency === 'USD' ? (asset.purchase_value || 0) : 0),
      };
      
      aggregates.set(categoryDisplayName, newStats);
    });

    const result = Array.from(aggregates.entries()).map(([name, stats]) => ({ 
      name, 
      ...stats, 
      percent: stats.usdCost > 0 ? (stats.accumulated / stats.usdCost) * 100 : 0 
    }));

    if (groupSortColumn) {
      result.sort((a, b) => {
        let aValue = (a as any)[groupSortColumn];
        let bValue = (b as any)[groupSortColumn];

        if (aValue === bValue) return 0;
        const order = groupSortDirection === 'asc' ? 1 : -1;
        
        if (typeof aValue === 'number' && typeof bValue === 'number') return (aValue - bValue) * order;
        return String(aValue).localeCompare(String(bValue)) * order;
      });
    }

    return result;
  }, [assetSummaries, groupSortColumn, groupSortDirection]);

  const paginatedAssetSummaries = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return assetSummaries.slice(startIndex, startIndex + rowsPerPage);
  }, [assetSummaries, page, rowsPerPage]);

  const totalPages = Math.ceil(assetSummaries.length / rowsPerPage);

  const handleExportGroups = () => {
    if (categoryAggregates.length === 0) {
      toast({ title: 'No data to export' });
      return;
    }
    const filename = `Depreciation_Groups_Summary_${selectedDay}_${selectedMonth}_${selectedYear}.csv`;
    const exportData = categoryAggregates.map(row => ({
      'Category': row.name,
      'Total LAK': row.lakTotal.toFixed(0),
      'Total THB': row.thbTotal.toFixed(0),
      'Total USD': row.usdOrigTotal.toFixed(2),
      'Total Cost (USD Equivalent)': row.usdCost.toFixed(2),
      'Opening Accum. (USD)': row.prevAccum.toFixed(2),
      'CY Accum. (USD)': row.cyAccum.toFixed(2),
      'Day Depr. (USD)': row.dailyDepr.toFixed(2),
      'Month Depr. (USD)': row.cmAccum.toFixed(2),
      'Total Accum. Depr.': row.accumulated.toFixed(2),
      'Total NBV': row.nbv.toFixed(2),
      '% Depreciated': row.percent.toFixed(2)
    }));
    const csv = Papa.unparse(exportData);
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' })));
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful' });
  };

  const handleExportDetails = () => {
    if (assetSummaries.length === 0) {
      toast({ title: 'No data to export' });
      return;
    }
    const filename = `Depreciation_Asset_Details_${selectedDay}_${selectedMonth}_${selectedYear}.csv`;
    const exportData = assetSummaries.map(row => ({
      'Code': row.item_code,
      'Name': row.asset_name || row.item_name,
      'Purchase Cost': row.purchase_value,
      'LAK': row.original_currency === 'LAK' ? row.purchase_value : 0,
      'THB': row.original_currency === 'THB' ? row.purchase_value : 0,
      'USD': row.original_currency === 'USD' ? row.purchase_value : 0,
      'Currency': row.original_currency || 'USD',
      'Receive Date': row.receive_date ? format(new Date(row.receive_date), 'dd/MM/yyyy') : '-',
      'Cost (USD)': row.usdCost.toFixed(2),
      'Useful Life': row.usefulLifeDisplay,
      'Opening Accum. (USD)': row.prevAccum.toFixed(2),
      'CY Accum. (USD)': row.cyAccum.toFixed(2),
      'Day Depr. (USD)': row.dailyDepr.toFixed(2),
      'Month Depr. (USD)': row.cmAccum.toFixed(2),
      'Total Accum. (USD)': row.accumulated.toFixed(2),
      'Total NBV': row.nbv.toFixed(2),
      '% Depreciated': row.percentDepr.toFixed(2)
    }));
    const csv = Papa.unparse(exportData);
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' })));
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful' });
  };

  const renderGroupCell = (row: any, columnId: string) => {
    switch (columnId) {
      case 'name': return <TableCell key={columnId} className="px-4 text-xs font-semibold text-foreground">{row.name}</TableCell>;
      case 'lakTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-medium text-muted-foreground">{formatLAK(row.lakTotal)}</TableCell>;
      case 'thbTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-medium text-muted-foreground">{formatTHB(row.thbTotal)}</TableCell>;
      case 'usdOrigTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-medium text-muted-foreground">{formatUSD(row.usdOrigTotal)}</TableCell>;
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold">{formatUSD(row.usdCost)}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium">{formatUSD(row.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium">{formatUSD(row.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium">{formatUSD(row.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium">{formatUSD(row.cmAccum)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold">{formatUSD(row.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-primary">{formatUSD(row.nbv)}</TableCell>;
      case 'percent': return <TableCell key={columnId} className="px-4 text-center text-[10px] font-bold">{row.percent.toFixed(1)}%</TableCell>;
      default: return null;
    }
  };

  const renderDetailCell = (row: any, columnId: string) => {
    switch (columnId) {
      case 'item_code': return <TableCell key={columnId} className="px-4 text-[11px] font-medium text-muted-foreground"><Link href={`/asset/${row.id}`} className="hover:underline text-primary">{row.item_code}</Link></TableCell>;
      case 'asset_name': return <TableCell key={columnId} className="px-4 text-xs font-semibold">{row.asset_name || row.item_name}</TableCell>;
      case 'purchase_value': return <TableCell key={columnId} className="px-4 text-right text-xs">{row.purchase_value?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '-'}</TableCell>;
      case 'lak': return <TableCell key={columnId} className="px-4 text-right text-[10px] text-muted-foreground">{row.original_currency === 'LAK' ? row.purchase_value?.toLocaleString() : '-'}</TableCell>;
      case 'thb': return <TableCell key={columnId} className="px-4 text-right text-[10px] text-muted-foreground">{row.original_currency === 'THB' ? row.purchase_value?.toLocaleString() : '-'}</TableCell>;
      case 'usd': return <TableCell key={columnId} className="px-4 text-right text-[10px] text-muted-foreground">{row.original_currency === 'USD' ? row.purchase_value?.toLocaleString() : '-'}</TableCell>;
      case 'original_currency': return <TableCell key={columnId} className="px-4 text-[10px] font-bold text-muted-foreground uppercase">{row.original_currency || 'USD'}</TableCell>;
      case 'receive_date': return <TableCell key={columnId} className="px-4 text-[11px] font-medium text-muted-foreground">{row.receive_date ? format(new Date(row.receive_date), 'dd/MM/yyyy') : '-'}</TableCell>;
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs">{formatUSD(row.usdCost)}</TableCell>;
      case 'usefulLifeDisplay': return <TableCell key={columnId} className="px-4 text-right text-xs">{row.usefulLifeDisplay}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium">{formatUSD(row.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium">{formatUSD(row.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium">{formatUSD(row.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium">{formatUSD(row.cmAccum)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold">{formatUSD(row.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-primary">{formatUSD(row.nbv)}</TableCell>;
      case 'percentDepr': return <TableCell key={columnId} className="px-4 text-center text-[10px] font-bold">{row.percentDepr.toFixed(1)}%</TableCell>;
      default: return null;
    }
  };

  const renderGroupFooterCell = (columnId: string) => {
    switch (columnId) {
      case 'name': return <TableCell key={columnId} className="px-4 h-12 text-[10px] font-bold uppercase tracking-widest text-slate-400">GRAND TOTAL</TableCell>;
      case 'lakTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-bold">{formatLAK(totals.lakTotal)}</TableCell>;
      case 'thbTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-bold">{formatTHB(totals.thbTotal)}</TableCell>;
      case 'usdOrigTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-bold">{formatUSD(totals.usdOrigTotal)}</TableCell>;
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold">{formatUSD(totals.usdCost)}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold">{formatUSD(totals.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold">{formatUSD(totals.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold">{formatUSD(totals.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold">{formatUSD(totals.cmAccum)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold">{formatUSD(totals.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-primary">{formatUSD(totals.nbv)}</TableCell>;
      case 'percent': return <TableCell key={columnId} className="px-4 text-center text-xs font-bold">{totals.usdCost > 0 ? (totals.accumulated / totals.usdCost * 100).toFixed(1) : 0}%</TableCell>;
      default: return <TableCell key={columnId} />;
    }
  };

  const renderDetailFooterCell = (columnId: string) => {
    switch (columnId) {
      case 'item_code': return <TableCell key={columnId} className="px-4 h-12 text-[10px] font-bold uppercase tracking-widest text-slate-400 whitespace-nowrap">GRAND TOTAL (ALL PAGES)</TableCell>;
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold">{formatUSD(totals.usdCost)}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold">{formatUSD(totals.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold">{formatUSD(totals.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold">{formatUSD(totals.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold">{formatUSD(totals.cmAccum)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold">{formatUSD(totals.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-primary">{formatUSD(totals.nbv)}</TableCell>;
      default: return <TableCell key={columnId} />;
    }
  };

  const StatCard = ({ icon: Icon, label, value, sublabel, color }: { icon: any, label: string, value: string | number, sublabel?: string, color: string }) => (
    <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
      <CardContent className="p-5 flex items-center gap-4">
        <div className={cn("size-12 rounded-2xl flex items-center justify-center transition-colors shadow-inner", color)}>
          <Icon className="h-6 w-6" />
        </div>
        <div className="space-y-0.5 min-w-0 flex-1">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
          <div className="flex items-baseline gap-2 min-w-0">
            <h3 className="text-sm sm:text-base md:text-lg font-bold text-slate-900 tracking-tighter truncate" title={String(value)}>{value}</h3>
            {sublabel && <span className="text-[10px] font-bold text-slate-300 uppercase tracking-tighter shrink-0">{sublabel}</span>}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  if (!mounted || loading) return <AppLayout session={session}><div className="p-8 space-y-6"><Skeleton className="h-10 w-48" /><Skeleton className="h-[400px] w-full" /></div></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href="/" className="hover:text-primary transition-colors">Dashboard</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Reports</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary opacity-60">Depreciation</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <Banknote className="h-6 w-6 text-primary" />
                </div>
                Valuation Report
              </h1>
              <p className="text-slate-500 text-sm font-medium pl-1">Snapshot context: <span className="text-primary font-bold">{selectedDay} {MONTHS.find(m => m.value === selectedMonth)?.label} {selectedYear}</span></p>
            </div>
          </div>
        </div>

        {/* Analytical Hub */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard 
            icon={Calculator} 
            label="Total Acquisition" 
            value={formatUSD(totals.usdCost)} 
            sublabel="Cost Basis" 
            color="bg-primary/5 text-primary" 
          />
          <StatCard 
            icon={ShieldCheck} 
            label="Accumulated Depr." 
            value={formatUSD(totals.accumulated)} 
            sublabel="Recognition to date" 
            color="bg-amber-50 text-amber-600" 
          />
          <StatCard 
            icon={CheckCircle2} 
            label="Net Book Value" 
            value={formatUSD(totals.nbv)} 
            sublabel="Current Valuation" 
            color="bg-success/5 text-success" 
          />
        </div>

        {/* Glass-morphism Filter Bar */}
        <div className="flex flex-col xl:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-2 flex-1 w-full px-2">
            <div className="flex items-center bg-white rounded-xl px-3 h-10 border-none shadow-sm gap-2">
              <Tag className="h-3.5 w-3.5 text-slate-400" />
              <Select value={selectedCategoryId} onValueChange={setSelectedCategoryId}>
                <SelectTrigger className="border-none shadow-none focus:ring-0 p-0 h-auto w-[140px] text-[10px] font-bold uppercase tracking-widest text-slate-600">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">
                  <SelectItem value="all" className="text-xs">All Categories</SelectItem>
                  {categories.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center bg-white rounded-xl px-1 h-10 border-none shadow-sm">
              <Select value={selectedDay} onValueChange={setSelectedDay}>
                <SelectTrigger className="w-[60px] border-none shadow-none focus:ring-0 h-8 text-[10px] font-bold text-center"><SelectValue /></SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">{daysArray.map(d => <SelectItem key={d} value={d} className="text-xs">{d}</SelectItem>)}</SelectContent>
              </Select>
              <Separator orientation="vertical" className="h-4 mx-1" />
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[100px] border-none shadow-none focus:ring-0 h-8 text-[10px] font-bold uppercase tracking-widest"><SelectValue /></SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">{MONTHS.map(m => <SelectItem key={m.value} value={m.value} className="text-xs">{m.label}</SelectItem>)}</SelectContent>
              </Select>
              <Separator orientation="vertical" className="h-4 mx-1" />
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="w-[80px] border-none shadow-none focus:ring-0 h-8 text-[10px] font-bold"><SelectValue /></SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">{years.map(y => <SelectItem key={y} value={y} className="text-xs">{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2 px-2 w-full xl:w-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 px-6 rounded-xl bg-slate-900 text-white hover:bg-slate-800 border-none shadow-lg font-bold text-[10px] uppercase tracking-widest transition-all active:scale-95">
                  <Download className="mr-2 h-3.5 w-3.5" /> Export Report
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl border-none shadow-2xl p-1.5 min-w-[200px]">
                <DropdownMenuItem onClick={handleExportGroups} className="rounded-lg text-xs py-2.5 font-medium cursor-pointer">
                  Category Groups Summary
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportDetails} className="rounded-lg text-xs py-2.5 font-medium cursor-pointer">
                  Full Asset Audit Details
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <Collapsible defaultOpen={false} className="w-full">
          <Card className="bg-white/40 border-white/60 border-dashed overflow-hidden rounded-2xl backdrop-blur-sm">
            <CollapsibleTrigger asChild>
              <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-white/60 transition-colors group">
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-lg bg-slate-100 flex items-center justify-center">
                    <Info className="h-4 w-4 text-slate-400" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Methodology & Logic Definitions</span>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400 transition-transform duration-300 group-data-[state=open]:rotate-180" />
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="animate-in fade-in slide-in-from-top-2 duration-300">
              <CardContent className="py-6 flex items-start gap-6 pt-0 border-t border-white/40">
                <div className="space-y-5 w-full">
                  <div className="space-y-1">
                    <p className="font-bold uppercase tracking-wider text-slate-900 text-[10px]">Method: Straight-Line Valuation</p>
                    <p className="text-xs text-slate-500 leading-relaxed max-w-3xl">Calculations are performed on a daily pro-rata basis starting from the verified acquisition date. This ensures GAAP-compliant precision for mid-month asset onboarding.</p>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-12 gap-y-4">
                    <div className="space-y-1.5">
                      <p className="text-[9px] font-bold text-slate-400 uppercase flex items-center gap-2 tracking-widest"><Clock className="h-3 w-3" /> Opening Accum.</p>
                      <p className="text-[11px] text-slate-600 leading-relaxed">Depreciation recognition from the asset's receive date until the termination of the previous fiscal year cycle.</p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[9px] font-bold text-slate-400 uppercase flex items-center gap-2 tracking-widest"><RefreshCw className="h-3 w-3" /> CY Accum.</p>
                      <p className="text-[11px] text-slate-600 leading-relaxed">Current Year Accumulated: Expense recognized from Jan 1st of the selected year up to the designated snapshot date.</p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[9px] font-bold text-slate-400 uppercase flex items-center gap-2 tracking-widest"><CheckCircle2 className="h-3 w-3" /> Total NBV</p>
                      <p className="text-[11px] text-slate-600 leading-relaxed">Net Book Value: Residual asset valuation (Total Acquisition Cost minus Total Accumulated Depreciation).</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        <Tabs defaultValue="groups" className="w-full">
          <TabsList className="bg-slate-200/50 p-1 w-fit rounded-xl mb-6">
            <TabsTrigger value="groups" className="gap-2 px-6 rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">
              <Layers className="h-3.5 w-3.5" /> Logical Groups
            </TabsTrigger>
            <TabsTrigger value="details" className="gap-2 px-6 rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">
              <List className="h-3.5 w-3.5" /> Audit Detail ({assets.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="groups" className="animate-in fade-in-50 duration-500">
            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleGroupDragEnd}>
                  <Table>
                    <TableHeader className="bg-slate-50/50">
                      <TableRow className="hover:bg-transparent border-b border-slate-100">
                        <SortableContext items={groupColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                          {groupColumns.map((column) => (
                            <SortableReportHeader 
                              key={column.id} 
                              id={column.id} 
                              label={column.label} 
                              className={column.className}
                              onSort={handleGroupSort}
                            />
                          ))}
                        </SortableContext>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {categoryAggregates.map(row => (
                        <TableRow key={row.name} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-16">
                          {groupColumns.map(column => renderGroupCell(row, column.id))}
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter className="bg-slate-50 font-bold border-t border-slate-100">
                      <TableRow className="h-16">
                        {groupColumns.map(column => renderGroupFooterCell(column.id))}
                      </TableRow>
                    </TableFooter>
                  </Table>
                </DndContext>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="details" className="animate-in fade-in-50 duration-500 space-y-6">
            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDetailDragEnd}>
                    <Table>
                      <TableHeader className="bg-slate-50/50">
                        <TableRow className="hover:bg-transparent border-b border-slate-100">
                          <SortableContext items={detailColumns.map(c => c.id)} strategy={horizontalListSortingStrategy}>
                            {detailColumns.map((column) => (
                              <SortableReportHeader 
                                key={column.id} 
                                id={column.id} 
                                label={column.label} 
                                className={column.className}
                                onSort={handleDetailSort}
                              />
                            ))}
                          </SortableContext>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedAssetSummaries.map(row => (
                          <TableRow key={row.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-16">
                            {detailColumns.map(column => renderDetailCell(row, column.id))}
                          </TableRow>
                        ))}
                      </TableBody>
                      <TableFooter className="bg-slate-50 font-bold border-t border-slate-100">
                        <TableRow className="h-16">
                          {detailColumns.map(column => renderDetailFooterCell(column.id))}
                        </TableRow>
                      </TableFooter>
                    </Table>
                  </DndContext>
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
              <div className="flex items-center gap-2 px-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Inventory Range</span>
                <span className="font-bold text-slate-900">{assetSummaries.length} Records</span>
              </div>
              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Page Size:</span>
                  <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[70px] h-9 bg-white border-none shadow-sm rounded-xl font-bold text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 25, 50, 100].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
                  <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">
                    Page {page} of {totalPages || 1}
                  </div>
                  <Button variant="outline" size="sm" className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Next</Button>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
