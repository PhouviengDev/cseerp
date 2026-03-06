'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from '@/components/ui/table';
import { format, startOfYear, startOfMonth, isAfter, differenceInMonths, differenceInDays, getDaysInMonth, endOfYear } from 'date-fns';
import type { SparePart, Category } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Calculator, Tag, List, Layers, Info, ChevronDown, GripVertical, ArrowUpDown } from 'lucide-react';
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
    <TableHead ref={setNodeRef} style={style} {...attributes} className={cn("px-4 py-4 h-12 bg-muted/50", className)}>
      <div className="flex items-center gap-1">
        <span {...listeners} className="cursor-grab p-1">
          <GripVertical className="h-4 w-4 text-muted-foreground/40" />
        </span>
        {sortable ? (
          <Button 
            variant="ghost" 
            onClick={() => onSort?.(id)}
            className="h-auto p-0 hover:bg-transparent hover:text-foreground flex items-center gap-1.5"
          >
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
            <ArrowUpDown className="h-3 w-3 opacity-50" />
          </Button>
        ) : (
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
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
            .neq('status', 'Disposed') // Exclude disposed assets from report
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

      // Total accumulated from Receive Date to Snapshot Date
      const totalDays = isAfter(receiveDate, referenceDate) ? 0 : differenceInDays(referenceDate, receiveDate) + 1;
      const accumulated = Math.min(usdCost, Math.max(0, totalDays * dailyDepr));
      
      // Opening Accumulated: From Receive Date until the end of the previous year
      const endOfPrevYear = new Date(year - 1, 11, 31, 23, 59, 59);
      const daysUntilEndPrevYear = isAfter(receiveDate, endOfPrevYear) ? 0 : differenceInDays(endOfPrevYear, receiveDate) + 1;
      const prevAccum = Math.min(usdCost, Math.max(0, daysUntilEndPrevYear * dailyDepr));

      // Current Year Accumulated: The portion of depreciation occurred in the current year up to the snapshot date
      const cyAccum = Math.max(0, accumulated - prevAccum);

      // Current Month Accumulated: Within the selected month up to snapshot date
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

    // Apply Sorting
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

    // Apply Sorting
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
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs">{formatUSD(row.usdCost)}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(row.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(row.prevAccum + row.cyAccum)}</TableCell>; // Total year to date
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(row.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(row.cmAccum)}</TableCell>;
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
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(row.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(row.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(row.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(row.cmAccum)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold">{formatUSD(row.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-primary">{formatUSD(row.nbv)}</TableCell>;
      case 'percentDepr': return <TableCell key={columnId} className="px-4 text-center text-[10px] font-bold">{row.percentDepr.toFixed(1)}%</TableCell>;
      default: return null;
    }
  };

  const renderGroupFooterCell = (columnId: string) => {
    switch (columnId) {
      case 'name': return <TableCell key={columnId} className="px-4 h-12">GRAND TOTAL</TableCell>;
      case 'lakTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px]">{formatLAK(totals.lakTotal)}</TableCell>;
      case 'thbTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px]">{formatTHB(totals.thbTotal)}</TableCell>;
      case 'usdOrigTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px]">{formatUSD(totals.usdOrigTotal)}</TableCell>;
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs">{formatUSD(totals.usdCost)}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(totals.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(totals.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(totals.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(totals.cmAccum)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs">{formatUSD(totals.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs text-primary">{formatUSD(totals.nbv)}</TableCell>;
      case 'percent': return <TableCell key={columnId} className="px-4 text-center text-xs">{totals.usdCost > 0 ? (totals.accumulated / totals.usdCost * 100).toFixed(1) : 0}%</TableCell>;
      default: return <TableCell key={columnId} />;
    }
  };

  const renderDetailFooterCell = (columnId: string) => {
    switch (columnId) {
      case 'item_code': return <TableCell key={columnId} className="px-4 h-12 text-xs font-bold whitespace-nowrap">GRAND TOTAL (ALL PAGES)</TableCell>;
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs">{formatUSD(totals.usdCost)}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(totals.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(totals.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(totals.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600">{formatUSD(totals.cmAccum)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs">{formatUSD(totals.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs text-primary">{formatUSD(totals.nbv)}</TableCell>;
      default: return <TableCell key={columnId} />;
    }
  };

  if (!mounted || loading) return <AppLayout session={session}><div className="p-8 space-y-6"><Skeleton className="h-10 w-48" /><Skeleton className="h-[400px] w-full" /></div></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-6 md:p-10 pb-12 space-y-6 bg-[#F5F2ED] min-h-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div><h1 className="text-3xl font-serif font-bold text-slate-900">Depreciation Report</h1><p className="text-slate-500 text-sm mt-1">Snapshot at {selectedDay} {MONTHS.find(m => m.value === selectedMonth)?.label} {selectedYear}</p></div>
          <div className="flex flex-wrap items-center gap-2">
             <div className="flex items-center bg-white border border-slate-200 rounded-md px-3 h-10 gap-2"><Tag className="h-4 w-4 text-slate-400" /><Select value={selectedCategoryId} onValueChange={setSelectedCategoryId}><SelectTrigger className="border-none shadow-none focus:ring-0 p-0 h-auto w-[150px]"><SelectValue placeholder="All Categories" /></SelectTrigger><SelectContent><SelectItem value="all">All Categories</SelectItem>{categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
             <Select value={selectedDay} onValueChange={setSelectedDay}><SelectTrigger className="w-[80px] bg-white border-slate-200 h-10"><SelectValue /></SelectTrigger><SelectContent>{daysArray.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select>
             <Select value={selectedMonth} onValueChange={setSelectedMonth}><SelectTrigger className="w-[120px] bg-white border-slate-200 h-10"><SelectValue /></SelectTrigger><SelectContent>{MONTHS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent></Select>
             <Select value={selectedYear} onValueChange={setSelectedYear}><SelectTrigger className="w-[100px] bg-white border-slate-200 h-10"><SelectValue /></SelectTrigger><SelectContent>{years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select>
             
             <DropdownMenu>
               <DropdownMenuTrigger asChild>
                 <Button variant="outline" className="bg-white border-slate-200 h-10 shadow-sm">
                   <Download className="mr-2 h-4 w-4" /> Export CSV
                 </Button>
               </DropdownMenuTrigger>
               <DropdownMenuContent align="end">
                 <DropdownMenuItem onClick={handleExportGroups}>
                   Category Groups Summary
                 </DropdownMenuItem>
                 <DropdownMenuItem onClick={handleExportDetails}>
                   Full Asset Details
                 </DropdownMenuItem>
               </DropdownMenuContent>
             </DropdownMenu>
          </div>
        </div>

        <Collapsible defaultOpen={false} className="w-full">
          <Card className="bg-slate-50 border-slate-200 border-dashed overflow-hidden">
            <CollapsibleTrigger asChild>
              <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-100 transition-colors group">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-slate-400" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Methodology & Definitions</span>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="py-6 flex items-start gap-4 pt-0">
                <Calculator className="h-6 w-6 text-slate-400 mt-1 shrink-0" />
                <div className="space-y-4">
                  <div className="space-y-1">
                    <p className="font-bold uppercase tracking-wider text-slate-500 text-xs">Method: Straight-Line (Standard)</p>
                    <p className="text-xs text-slate-600">Calculations are performed on a daily pro-rata basis from the receive date.</p>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3">
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1.5"><Info className="h-3.5 w-3.5" /> Opening Accum.</p>
                      <p className="text-xs text-slate-600 leading-relaxed">Depreciation accumulated from the asset's receive date until the end of the previous fiscal year.</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1.5"><Info className="h-3.5 w-3.5" /> CY Accum.</p>
                      <p className="text-xs text-slate-600 leading-relaxed">Current Year Accumulated: Depreciation expense recognized from Jan 1st of the selected year up to the snapshot date.</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1.5"><Info className="h-3.5 w-3.5" /> Month Depr.</p>
                      <p className="text-xs text-slate-600 leading-relaxed">Depreciation recognized specifically within the selected month, up to the snapshot date.</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1.5"><Info className="h-3.5 w-3.5" /> Total Accum.</p>
                      <p className="text-xs text-slate-600 leading-relaxed">The sum of Opening Accum. and CY Accum. Represents all depreciation to date.</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1.5"><Info className="h-3.5 w-3.5" /> Total NBV</p>
                      <p className="text-xs text-slate-600 leading-relaxed">Net Book Value: The remaining value of the asset (Total Cost minus Total Accumulated Depreciation).</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1.5"><Info className="h-3.5 w-3.5" /> % Depr.</p>
                      <p className="text-xs text-slate-600 leading-relaxed">The percentage of the total cost that has been depreciated as of the snapshot date.</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        <Tabs defaultValue="groups" className="w-full">
          <TabsList className="bg-slate-200/50 p-1">
            <TabsTrigger value="groups" className="gap-2">
              <Layers className="h-4 w-4" /> Category Groups
            </TabsTrigger>
            <TabsTrigger value="details" className="gap-2">
              <List className="h-4 w-4" /> Asset Details ({assets.length})
            </TabsTrigger>
          </TabsList>
          <TabsContent value="groups" className="pt-4">
            <Card className="border-border shadow-sm overflow-hidden bg-card">
              <CardContent className="p-0">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleGroupDragEnd}>
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow className="hover:bg-transparent border-b">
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
                        <TableRow key={row.name} className="hover:bg-muted/20 transition-colors border-b last:border-0 h-14">
                          {groupColumns.map(column => renderGroupCell(row, column.id))}
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter className="bg-muted/30 font-bold border-t">
                      <TableRow>
                        {groupColumns.map(column => renderGroupFooterCell(column.id))}
                      </TableRow>
                    </TableFooter>
                  </Table>
                </DndContext>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="details" className="pt-4">
            <div className="space-y-4">
              <Card className="border-border shadow-sm overflow-hidden bg-card">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDetailDragEnd}>
                      <Table>
                        <TableHeader className="bg-muted/50">
                          <TableRow className="hover:bg-transparent border-b">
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
                            <TableRow key={row.id} className="hover:bg-muted/20 transition-colors border-b last:border-0 h-14">
                              {detailColumns.map(column => renderDetailCell(row, column.id))}
                            </TableRow>
                          ))}
                        </TableBody>
                        <TableFooter className="bg-muted/30 font-bold border-t">
                          <TableRow>
                            {detailColumns.map(column => renderDetailFooterCell(column.id))}
                          </TableRow>
                        </TableFooter>
                      </Table>
                    </DndContext>
                  </div>
                </CardContent>
              </Card>

              {/* Pagination Controls */}
              <div className="flex items-center justify-between bg-card p-4 rounded-lg border border-border">
                <div className="text-sm text-muted-foreground">
                  Showing {Math.min(assetSummaries.length, (page - 1) * rowsPerPage + 1)} to {Math.min(assetSummaries.length, page * rowsPerPage)} of {assetSummaries.length} assets
                </div>
                <div className="flex flex-wrap items-center gap-6">
                  <div className="flex items-center gap-2">
                    <p className="text-sm text-muted-foreground font-medium">Rows per page:</p>
                    <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                      <SelectTrigger className="w-20 h-9 bg-background">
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
                    <Button variant="outline" size="sm" className="h-9 px-4 bg-background" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                      Previous
                    </Button>
                    <Button variant="outline" size="sm" className="h-9 px-4 bg-background" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
                      Next
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
