'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from '@/components/ui/table';
import { format, startOfMonth, isAfter, differenceInDays, getDaysInMonth, isValid } from 'date-fns';
import type { SparePart, Project } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Calculator, Tag, List, Layers, GripVertical, ArrowUpDown, Banknote, ShieldCheck, CheckCircle2, ChevronRight } from 'lucide-react';
import Papa from 'papaparse';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Link from 'next/link';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, horizontalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/contexts/LanguageContext';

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
    <TableHead ref={setNodeRef} style={style} {...attributes} className={cn("px-4 py-4 h-12 bg-slate-50/50", className)}>
      <div className="relative flex items-center justify-center h-full w-full group">
        <span {...listeners} className="absolute left-0 cursor-grab p-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <GripVertical className="h-3.5 w-3.5 text-slate-400" />
        </span>
        {sortable ? (
          <button
            onClick={() => onSort?.(id)}
            className="flex items-center justify-center w-full h-full px-6 transition-colors focus:outline-none group/btn"
          >
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 group-hover/btn:text-slate-900 text-center line-clamp-1">{t(label)}</span>
            <ArrowUpDown className="absolute right-0 h-3 w-3 opacity-30 group-hover/btn:opacity-100 transition-opacity" />
          </button>
        ) : (
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t(label)}</span>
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
  { id: 'yearlyDepr', label: 'YEAR DEPR.', className: 'text-right' },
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
  { id: 'yearlyDepr', label: 'YEAR DEPR.', className: 'text-right' },
  { id: 'accumulated', label: 'TOTAL ACCUM.', className: 'text-right' },
  { id: 'nbv', label: 'NBV', className: 'text-right' },
  { id: 'percentDepr', label: '%', className: 'text-center' },
];

export default function DepreciationReportPage() {
  const { t } = useLanguage();
  const [session, setSession] = useState<AuthSession | null>(null);
  const sessionRef = useRef<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [years, setYears] = useState<string[]>([]);

  const [groupSortColumn, setGroupSortColumn] = useState<string>('name');
  const [groupSortDirection, setGroupSortDirection] = useState<'asc' | 'desc'>('asc');
  const [detailSortColumn, setDetailSortColumn] = useState<string>('item_code');
  const [detailSortDirection, setDetailSortDirection] = useState<'asc' | 'desc'>('asc');

  const [groupColumns, setGroupColumns] = useState(groupColumnDefs);
  const [detailColumns, setDetailColumns] = useState(detailColumnDefs);

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  const router = useRouter();
  const { toast } = useToast();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const daysArray = useMemo(() => {
    if (!mounted || !selectedYear || !selectedMonth) return [];
    const count = getDaysInMonth(new Date(parseInt(selectedYear), parseInt(selectedMonth) - 1));
    return Array.from({ length: count }, (_, i) => String(i + 1));
  }, [selectedMonth, selectedYear, mounted]);

  const assetSummaries = useMemo(() => {
    if (!mounted || !selectedYear || !selectedMonth || !selectedDay) return [];

    const yearNum = parseInt(selectedYear);
    const monthNum = parseInt(selectedMonth);
    const dayNum = parseInt(selectedDay);
    const referenceDate = new Date(yearNum, monthNum - 1, dayNum);
    const startOfSelectedMonth = startOfMonth(referenceDate);

    let filteredAssets = assets;
    if (selectedProjectId !== 'all') {
      filteredAssets = assets.filter(a => a.project_id === selectedProjectId);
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

      const endOfPrevYear = new Date(yearNum - 1, 11, 31, 23, 59, 59);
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
  }, [assets, selectedDay, selectedMonth, selectedYear, selectedProjectId, mounted, detailSortColumn, detailSortDirection]);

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
        const [assetsRes, projectsRes] = await Promise.all([
          supabase.from('asset_parts')
            .select('*, projects(id, name), groups (useful_life, category_id, categories (id, name, code, description))')
            .not('purchase_value', 'is', null)
            .or('status.neq.Disposed,status.is.null')
            .order('item_code'),
          supabase.from('projects').select('*').order('name', { ascending: true })
        ]);
        if (assetsRes.error) throw assetsRes.error;
        if (projectsRes.error) throw projectsRes.error;
        setAssets(assetsRes.data as any[] || []);
        setProjects(projectsRes.data || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    getSessionAndData();
  }, [router]);

  useEffect(() => {
    if (mounted && selectedDay && daysArray.length > 0 && parseInt(selectedDay) > daysArray.length) {
      setSelectedDay(String(daysArray.length));
    }
  }, [daysArray, selectedDay, mounted]);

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

  const handleExportGroups = () => {
    if (categoryAggregates.length === 0) { toast({ title: 'No data to export' }); return; }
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
      'Year Depr. (USD)': row.yearlyDepr.toFixed(2),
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
    if (assetSummaries.length === 0) { toast({ title: 'No data to export' }); return; }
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
      'Year Depr. (USD)': row.yearlyDepr.toFixed(2),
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

  if (!mounted || loading || !session) return <AppLayout session={session}><div className="p-8 space-y-6"><Skeleton className="h-10 w-48" /><Skeleton className="h-[400px] w-full" /></div></AppLayout>;

  const renderGroupCell = (row: any, columnId: string) => {
    switch (columnId) {
      case 'name': return <TableCell key={columnId} className="px-4 text-xs font-semibold text-foreground text-center">{row.name}</TableCell>;
      case 'lakTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-medium text-muted-foreground text-center">{formatLAK(row.lakTotal)}</TableCell>;
      case 'thbTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-medium text-muted-foreground text-center">{formatTHB(row.thbTotal)}</TableCell>;
      case 'usdOrigTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-medium text-muted-foreground text-center">{formatUSD(row.usdOrigTotal)}</TableCell>;
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-center">{formatUSD(row.usdCost)}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium text-center">{formatUSD(row.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium text-center">{formatUSD(row.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium text-center">{formatUSD(row.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium text-center">{formatUSD(row.cmAccum)}</TableCell>;
      case 'yearlyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium text-center">{formatUSD(row.yearlyDepr)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-center">{formatUSD(row.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-primary text-center">{formatUSD(row.nbv)}</TableCell>;
      case 'percent': return <TableCell key={columnId} className="px-4 text-center text-[10px] font-bold">{row.percent.toFixed(1)}%</TableCell>;
      default: return null;
    }
  };

  const renderDetailCell = (row: any, columnId: string) => {
    switch (columnId) {
      case 'item_code': return <TableCell key={columnId} className="px-4 text-[11px] font-medium text-muted-foreground text-center"><Link href={`/asset/${row.id}`} className="hover:underline text-primary">{row.item_code}</Link></TableCell>;
      case 'asset_name': return <TableCell key={columnId} className="px-4 text-xs font-semibold text-center">{row.asset_name || row.item_name}</TableCell>;
      case 'purchase_value': return <TableCell key={columnId} className="px-4 text-right text-xs text-center">{row.purchase_value?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '-'}</TableCell>;
      case 'lak': return <TableCell key={columnId} className="px-4 text-right text-[10px] text-muted-foreground text-center">{row.original_currency === 'LAK' ? row.purchase_value?.toLocaleString() : '-'}</TableCell>;
      case 'thb': return <TableCell key={columnId} className="px-4 text-right text-[10px] text-muted-foreground text-center">{row.original_currency === 'THB' ? row.purchase_value?.toLocaleString() : '-'}</TableCell>;
      case 'usd': return <TableCell key={columnId} className="px-4 text-right text-[10px] text-muted-foreground text-center">{row.original_currency === 'USD' ? row.purchase_value?.toLocaleString() : '-'}</TableCell>;
      case 'original_currency': return <TableCell key={columnId} className="px-4 text-[10px] font-bold text-muted-foreground uppercase text-center">{row.original_currency || 'USD'}</TableCell>;
      case 'receive_date': return <TableCell key={columnId} className="px-4 text-[11px] font-medium text-muted-foreground text-center">{row.receive_date ? format(new Date(row.receive_date), 'dd/MM/yyyy') : '-'}</TableCell>;
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs text-center">{formatUSD(row.usdCost)}</TableCell>;
      case 'usefulLifeDisplay': return <TableCell key={columnId} className="px-4 text-right text-xs text-center">{row.usefulLifeDisplay}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium text-center">{formatUSD(row.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium text-center">{formatUSD(row.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium text-center">{formatUSD(row.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium text-center">{formatUSD(row.cmAccum)}</TableCell>;
      case 'yearlyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-medium text-center">{formatUSD(row.yearlyDepr)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-center">{formatUSD(row.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-primary text-center">{formatUSD(row.nbv)}</TableCell>;
      case 'percentDepr': return <TableCell key={columnId} className="px-4 text-center text-[10px] font-bold">{row.percentDepr.toFixed(1)}%</TableCell>;
      default: return null;
    }
  };

  const renderGroupFooterCell = (columnId: string) => {
    switch (columnId) {
      case 'name': return <TableCell key={columnId} className="px-4 h-12 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('GRAND TOTAL')}</TableCell>;
      case 'lakTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-bold text-center">{formatLAK(totals.lakTotal)}</TableCell>;
      case 'thbTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-bold text-center">{formatTHB(totals.thbTotal)}</TableCell>;
      case 'usdOrigTotal': return <TableCell key={columnId} className="px-4 text-right text-[11px] font-bold text-center">{formatUSD(totals.usdOrigTotal)}</TableCell>;
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-center">{formatUSD(totals.usdCost)}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold text-center">{formatUSD(totals.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold text-center">{formatUSD(totals.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold text-center">{formatUSD(totals.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold text-center">{formatUSD(totals.cmAccum)}</TableCell>;
      case 'yearlyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold text-center">{formatUSD(totals.yearlyDepr)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-center">{formatUSD(totals.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-primary text-center">{formatUSD(totals.nbv)}</TableCell>;
      case 'percent': return <TableCell key={columnId} className="px-4 text-center text-xs font-bold">{totals.usdCost > 0 ? (totals.accumulated / totals.usdCost * 100).toFixed(1) : 0}%</TableCell>;
      default: return <TableCell key={columnId} />;
    }
  };

  const renderDetailFooterCell = (columnId: string) => {
    switch (columnId) {
      case 'item_code': return <TableCell key={columnId} className="px-4 h-12 text-[10px] font-bold uppercase tracking-widest text-slate-400 whitespace-nowrap text-center">{t('GRAND TOTAL (ALL PAGES)')}</TableCell>;
      case 'usdCost': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-center">{formatUSD(totals.usdCost)}</TableCell>;
      case 'prevAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold text-center">{formatUSD(totals.prevAccum)}</TableCell>;
      case 'cyAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold text-center">{formatUSD(totals.cyAccum)}</TableCell>;
      case 'dailyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold text-center">{formatUSD(totals.dailyDepr)}</TableCell>;
      case 'cmAccum': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold text-center">{formatUSD(totals.cmAccum)}</TableCell>;
      case 'yearlyDepr': return <TableCell key={columnId} className="px-4 text-right text-xs text-amber-600 font-bold text-center">{formatUSD(totals.yearlyDepr)}</TableCell>;
      case 'accumulated': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-center">{formatUSD(totals.accumulated)}</TableCell>;
      case 'nbv': return <TableCell key={columnId} className="px-4 text-right text-xs font-bold text-primary text-center">{formatUSD(totals.nbv)}</TableCell>;
      default: return <TableCell key={columnId} />;
    }
  };

  const StatCard = ({ icon: Icon, label, value, sublabel, color }: { icon: any, label: string, value: string | number, sublabel?: string, color: string }) => (
    <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
      <CardContent className="py-1 px-3 flex items-center gap-2.5">
        <div className={cn("size-7 rounded-xl flex items-center justify-center transition-colors shadow-inner", color)}>
          <Icon className="h-4.5 w-4.5" />
        </div>
        <div className="space-y-0.5 min-w-0 flex-1">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
          <div className="flex items-baseline gap-2 min-w-0">
            <h3 className="text-xl font-bold text-slate-900 tracking-tighter truncate" title={String(value)}>{value}</h3>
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
            <span className="text-primary opacity-60">{t('Depreciation')}</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <Banknote className="h-6 w-6 text-primary" />
                </div>
                {t('Depreciation Report')}
              </h1>
              <p className="text-slate-500 text-sm font-medium pl-1">{t('Snapshot context')}: <span className="text-primary font-bold">{selectedDay} {t(MONTHS.find(m => m.value === selectedMonth)?.label || '')} {selectedYear}</span></p>
            </div>
          </div>
        </div>

        {/* Analytical Hub */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <StatCard 
            icon={Calculator} 
            label={t("Total Acquisition")} 
            value={formatUSD(totals.usdCost)} 
            sublabel={t("Cost Basis")} 
            color="bg-primary/5 text-primary" 
          />
          <StatCard 
            icon={ShieldCheck} 
            label={t("Accumulated Depr.")} 
            value={formatUSD(totals.accumulated)} 
            sublabel={t("Recognition to date")} 
            color="bg-amber-50 text-amber-600" 
          />
          <StatCard 
            icon={CheckCircle2} 
            label={t("Net Book Value")} 
            value={formatUSD(totals.nbv)} 
            sublabel={t("Current Valuation")} 
            color="bg-success/5 text-success" 
          />
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-2 flex-1 w-full px-1">
            <div className="flex items-center bg-white rounded-xl px-3 h-10 border-none shadow-sm gap-2 min-w-[160px] flex-1 sm:flex-none">
              <Tag className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                <SelectTrigger className="border-none shadow-none focus:ring-0 p-0 h-auto w-full text-[10px] font-bold uppercase tracking-widest text-slate-600">
                  <SelectValue placeholder={t("All Projects")} />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">
                  <SelectItem value="all" className="text-xs">{t("All Projects")}</SelectItem>
                  {projects.map(p => <SelectItem key={p.id} value={p.id} className="text-xs">{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-center bg-white rounded-xl px-1 h-10 border-none shadow-sm flex-1 sm:flex-none">
              <Select value={selectedDay} onValueChange={setSelectedDay}>
                <SelectTrigger className="w-[50px] sm:w-[60px] border-none shadow-none focus:ring-0 h-8 text-[10px] font-bold p-0 justify-center gap-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">{daysArray.map(d => <SelectItem key={d} value={d} className="text-xs">{d}</SelectItem>)}</SelectContent>
              </Select>
              <Separator orientation="vertical" className="h-4 mx-0.5" />
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[90px] sm:w-[100px] border-none shadow-none focus:ring-0 h-8 text-[10px] font-bold uppercase tracking-widest p-0 text-center justify-center gap-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">{MONTHS.map(m => <SelectItem key={m.value} value={m.value} className="text-xs">{t(m.label)}</SelectItem>)}</SelectContent>
              </Select>
              <Separator orientation="vertical" className="h-4 mx-0.5" />
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="w-[70px] sm:w-[80px] border-none shadow-none focus:ring-0 h-8 text-[10px] font-bold p-0 text-center justify-center gap-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">{years.map(y => <SelectItem key={y} value={y} className="text-xs">{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 px-4 rounded-xl bg-white border-slate-200 shadow-sm hover:bg-slate-50 hover:text-primary transition-all ml-auto">
                  <Download className="h-4 w-4 text-slate-600" />
                  <span className="hidden sm:inline ml-2 text-[10px] font-bold uppercase tracking-widest">{t('Export')}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl border-none shadow-2xl p-1.5 min-w-[200px]">
                <DropdownMenuItem onClick={handleExportGroups} className="rounded-lg text-xs py-2.5 font-medium cursor-pointer">
                  {t('Category Groups Summary')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportDetails} className="rounded-lg text-xs py-2.5 font-medium cursor-pointer">
                  {t('All Depreciation Detail')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <Tabs defaultValue="groups" className="w-full">
          <TabsList className="bg-slate-200/50 p-1 w-full rounded-xl mb-2">
            <TabsTrigger value="groups" className="flex-1 gap-2 px-4 rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">
              <Layers className="h-3.5 w-3.5" /> {t('Logical Groups')}
            </TabsTrigger>
            <TabsTrigger value="details" className="flex-1 gap-2 px-4 rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">
              <List className="h-3.5 w-3.5" /> {t('Dep. Details')} ({assets.length})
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
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Inventory Range')}</span>
                <span className="font-bold text-slate-900 text-center">{assetSummaries.length} {t('Records')}</span>
              </div>
              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Rows:')}</span>
                  <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[70px] h-9 bg-white border-none shadow-sm rounded-xl font-bold text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 25, 50, 100].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>{t('Previous')}</Button>
                  <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">
                    {t('Page')} {page} {t('of')} {totalPages || 1}
                  </div>
                  <Button variant="outline" size="sm" className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>{t('Next')}</Button>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
