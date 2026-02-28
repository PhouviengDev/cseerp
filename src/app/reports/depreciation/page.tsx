'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { format, startOfYear, startOfMonth, isAfter, differenceInDays, getDaysInMonth, endOfMonth } from 'date-fns';
import type { SparePart, Category } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Info, Calculator, Tag, List, Layers } from 'lucide-react';
import Papa from 'papaparse';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const formatUSD = (amount: number | null | undefined) => {
  const val = amount || 0;
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const getCurrencySymbol = (currency?: string | null) => {
  if (currency === 'LAK') return '₭';
  if (currency === 'THB') return '฿';
  return '$';
};

const formatOriginalCost = (amount: number | null | undefined, currency?: string | null) => {
  const val = amount || 0;
  const symbol = getCurrencySymbol(currency);
  return `${symbol}${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const MONTHS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

const YEARS = Array.from({ length: 11 }, (_, i) => String(new Date().getFullYear() - 5 + i));

export default function DepreciationReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>(String(new Date().getDate()));
  const [selectedMonth, setSelectedMonth] = useState<string>(String(new Date().getMonth() + 1));
  const [selectedYear, setSelectedYear] = useState<string>(String(new Date().getFullYear()));
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
        return;
      }

      setLoading(true);
      try {
        const [assetsRes, categoriesRes] = await Promise.all([
          supabase
            .from('asset_parts')
            .select(`
              *,
              groups (
                useful_life,
                category_id,
                categories (
                  id,
                  name
                )
              )
            `)
            .not('purchase_value', 'is', null)
            .order('item_code'),
          supabase.from('categories').select('*').order('name', { ascending: true })
        ]);

        if (assetsRes.error) throw assetsRes.error;
        if (categoriesRes.error) throw categoriesRes.error;

        setAssets(assetsRes.data as any[] || []);
        setCategories(categoriesRes.data || []);
      } catch (error) {
        toast({ 
          title: 'Error fetching report data', 
          description: (error as Error).message, 
          variant: 'destructive' 
        });
      } finally {
        setLoading(false);
      }
    };
    
    getSessionAndData();
  }, [router, toast]);

  useEffect(() => {
    const year = parseInt(selectedYear);
    const month = parseInt(selectedMonth);
    const daysInMonth = getDaysInMonth(new Date(year, month - 1));
    
    if (parseInt(selectedDay) > daysInMonth) {
      setSelectedDay(String(daysInMonth));
    }
  }, [selectedMonth, selectedYear, selectedDay]);

  const daysArray = useMemo(() => {
    const year = parseInt(selectedYear);
    const month = parseInt(selectedMonth);
    const count = getDaysInMonth(new Date(year, month - 1));
    return Array.from({ length: count }, (_, i) => String(i + 1));
  }, [selectedMonth, selectedYear]);

  const assetSummaries = useMemo(() => {
    const year = parseInt(selectedYear);
    const month = parseInt(selectedMonth);
    const day = parseInt(selectedDay);
    
    const referenceDate = new Date(year, month - 1, day);
    const startOfSelectedYear = startOfYear(referenceDate);
    const startOfSelectedMonth = startOfMonth(referenceDate);

    let filteredAssets = assets;
    if (selectedCategoryId !== 'all') {
      filteredAssets = assets.filter(a => a.groups?.categories?.id === selectedCategoryId);
    }

    return filteredAssets.map(asset => {
      const cost = asset.purchase_value || 0;
      const usdCost = asset.equivalent_in_usd || cost;
      
      const effectiveDateStr = asset.receive_date || asset.purchase_date;
      const purchaseDate = effectiveDateStr ? new Date(effectiveDateStr) : new Date();
      
      const dbUsefulLife = asset.groups?.useful_life;
      let usefulLifeYears = dbUsefulLife || 5; 
      
      if (!dbUsefulLife && asset.depreciation && asset.depreciation > 0) {
        usefulLifeYears = asset.depreciation;
      }

      const depreciableAmount = usdCost;
      const yearlyDepr = usefulLifeYears > 0 ? depreciableAmount / usefulLifeYears : 0;
      const dailyDepr = yearlyDepr / 365;

      const totalDaysPassed = isAfter(purchaseDate, referenceDate) ? 0 : Math.max(0, differenceInDays(referenceDate, purchaseDate) + 1);
      const accumulated = Math.min(depreciableAmount, totalDaysPassed * dailyDepr);
      
      const effectiveCYStart = purchaseDate > startOfSelectedYear ? purchaseDate : startOfSelectedYear;
      const daysInCY = isAfter(purchaseDate, referenceDate) ? 0 : Math.max(0, differenceInDays(referenceDate, effectiveCYStart) + 1);
      const cyAccum = Math.min(depreciableAmount, daysInCY * dailyDepr);

      const effectiveCMStart = purchaseDate > startOfSelectedMonth ? purchaseDate : startOfSelectedMonth;
      const daysInCM = isAfter(purchaseDate, referenceDate) ? 0 : Math.max(0, differenceInDays(referenceDate, effectiveCMStart) + 1);
      const cmAccum = Math.min(depreciableAmount, daysInCM * dailyDepr);

      const nbv = usdCost - accumulated;
      const percentDepr = depreciableAmount > 0 ? (accumulated / depreciableAmount) * 100 : 0;

      return {
        ...asset,
        usdCost,
        usefulLifeDisplay: `${usefulLifeYears}y`,
        usefulLifeYears,
        yearlyDepr,
        accumulated,
        cyAccum,
        cmAccum,
        nbv,
        percentDepr,
      };
    });
  }, [assets, selectedDay, selectedMonth, selectedYear, selectedCategoryId]);

  const totals = useMemo(() => {
    return assetSummaries.reduce((acc, curr) => {
      acc.usdCost += curr.usdCost;
      acc.yearlyDepr += curr.yearlyDepr;
      acc.cmAccum += curr.cmAccum;
      acc.cyAccum += curr.cyAccum;
      acc.accumulated += curr.accumulated;
      acc.nbv += curr.nbv;
      return acc;
    }, {
      usdCost: 0,
      yearlyDepr: 0,
      cmAccum: 0,
      cyAccum: 0,
      accumulated: 0,
      nbv: 0
    });
  }, [assetSummaries]);

  const categoryAggregates = useMemo(() => {
    const aggregates = new Map<string, typeof totals>();
    
    assetSummaries.forEach(asset => {
      const categoryName = asset.groups?.categories?.name || 'Uncategorized';
      const existing = aggregates.get(categoryName) || {
        usdCost: 0,
        yearlyDepr: 0,
        cmAccum: 0,
        cyAccum: 0,
        accumulated: 0,
        nbv: 0
      };
      
      aggregates.set(categoryName, {
        usdCost: existing.usdCost + asset.usdCost,
        yearlyDepr: existing.yearlyDepr + asset.yearlyDepr,
        cmAccum: existing.cmAccum + asset.cmAccum,
        cyAccum: existing.cyAccum + asset.cyAccum,
        accumulated: existing.accumulated + asset.accumulated,
        nbv: existing.nbv + asset.nbv
      });
    });
    
    return Array.from(aggregates.entries()).map(([name, stats]) => ({
      name,
      ...stats
    })).sort((a, b) => a.name.localeCompare(b.name));
  }, [assetSummaries]);

  const handleExport = () => {
    if (assetSummaries.length === 0) {
      toast({ title: 'No data to export' });
      return;
    }

    const monthLabel = MONTHS.find(m => m.value === selectedMonth)?.label;
    const filename = `Depreciation_Report_${selectedDay}_${monthLabel}_${selectedYear}.csv`;

    const exportData = assetSummaries.map(row => ({
      'Item Code': row.item_code,
      'Asset Name': row.asset_name || row.item_name,
      'Category': row.groups?.categories?.name || 'N/A',
      'Receive Date': row.receive_date ? format(new Date(row.receive_date), 'yyyy-MM-dd') : 'N/A',
      'Currency': row.original_currency || 'USD',
      'Original Cost': row.purchase_value,
      'Exchange Rate': row.exchange_rate,
      'Cost (USD)': row.usdCost.toFixed(2),
      'Useful Life': row.usefulLifeDisplay,
      'Yearly Depr.': row.yearlyDepr.toFixed(2),
      'Current Month Depr.': row.cmAccum.toFixed(2),
      'CY Accum. Depr.': row.cyAccum.toFixed(2),
      'Total Accum. Depr.': row.accumulated.toFixed(2),
      'Net Book Value': row.nbv.toFixed(2),
      '% Depreciated': row.percentDepr.toFixed(2),
    }));

    const csv = Papa.unparse(exportData);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast({ title: 'Export Successful', description: `Report exported for ${selectedDay} ${monthLabel} ${selectedYear}.` });
  };

  if (loading) {
    return (
      <AppLayout session={session}>
        <div className="p-8 space-y-6">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-6 md:p-10 pb-12 md:pb-16 space-y-6 bg-[#F5F2ED] min-h-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold text-slate-900">Depreciation Report</h1>
            <p className="text-slate-500 text-sm mt-1">Status at {selectedDay} {MONTHS.find(m => m.value === selectedMonth)?.label} {selectedYear}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
             <div className="flex items-center bg-white border border-slate-200 rounded-md px-3 h-10 gap-2">
                <Tag className="h-4 w-4 text-slate-400" />
                <Select value={selectedCategoryId} onValueChange={setSelectedCategoryId}>
                    <SelectTrigger className="border-none shadow-none focus:ring-0 p-0 h-auto w-[150px]">
                        <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                </Select>
             </div>
             <Select value={selectedDay} onValueChange={setSelectedDay}>
                <SelectTrigger className="w-[80px] bg-white border-slate-200 h-10">
                    <SelectValue placeholder="Day" />
                </SelectTrigger>
                <SelectContent>
                    {daysArray.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
             </Select>
             <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[150px] bg-white border-slate-200 h-10">
                    <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent>
                    {MONTHS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
             </Select>
             <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="w-[120px] bg-white border-slate-200 h-10">
                    <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                    {YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                </SelectContent>
             </Select>
             <Button variant="outline" className="bg-white border-slate-200 h-10" onClick={handleExport}>
                <Download className="mr-2 h-4 w-4" />
                Export CSV
             </Button>
          </div>
        </div>

        <Card className="bg-slate-50 border-slate-200 border-dashed">
          <CardContent className="py-4 flex items-start gap-3">
            <Calculator className="h-5 w-5 text-slate-400 mt-0.5" />
            <div className="text-xs text-slate-600 space-y-1">
              <p className="font-bold uppercase tracking-wider text-slate-500">Calculation Method (Straight-Line, No Salvage Value)</p>
              <p>• <span className="font-semibold">Yearly Depreciation</span> = Cost USD / Useful Life (Years)</p>
              <p>• <span className="font-semibold">Daily Depreciation</span> = Yearly Depreciation / 365</p>
              <p>• <span className="font-semibold">Current Month</span> = Daily Depreciation * days elapsed in selected month (from start of month or receive date) up to snapshot date.</p>
              <p>• <span className="font-semibold">CY Accum.</span> = Daily Depreciation * days elapsed in selected year up to snapshot date.</p>
              <p>• <span className="font-semibold">Total Accumulated</span> = Sum of daily depreciation from receive date until snapshot date.</p>
              <p>• <span className="font-semibold">Net Book Value</span> = Cost USD - Total Accumulated Depreciation.</p>
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="details" className="w-full">
          <TabsList className="bg-slate-200/50 p-1">
            <TabsTrigger value="details" className="gap-2">
              <List className="h-4 w-4" /> Depreciation List Details
            </TabsTrigger>
            <TabsTrigger value="groups" className="gap-2">
              <Layers className="h-4 w-4" /> Category Groups
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="details" className="pt-4">
            <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
              <CardHeader className="py-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold text-slate-800">
                    Asset Details Snapshot: {selectedDay} {MONTHS.find(m => m.value === selectedMonth)?.label} {selectedYear}
                    {selectedCategoryId !== 'all' && <Badge variant="secondary" className="ml-3 font-normal">{categories.find(c => c.id === selectedCategoryId)?.name}</Badge>}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <TooltipProvider>
                  <Table>
                    <TableHeader className="bg-[#EBE6DE]/50">
                      <TableRow className="hover:bg-transparent border-none">
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">CODE</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">ASSET NAME</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">RECEIVE DATE</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">CURR</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">ORIGINAL COST</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">EXCH. RATE</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">COST (USD)</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">LIFE</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">YEARLY DEPR.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">CURRENT MONTH</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">CY ACCUM.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">TOTAL ACCUM.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">NBV</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-center">% DEPR.</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {assetSummaries.length > 0 ? (
                        assetSummaries.map((row) => (
                          <TableRow key={row.id} className="hover:bg-slate-50 border-slate-100 h-14">
                            <TableCell className="text-[11px] font-medium text-slate-600">{row.item_code}</TableCell>
                            <TableCell className="text-xs font-semibold text-slate-800">{row.asset_name || row.item_name}</TableCell>
                            <TableCell className="text-[11px] text-slate-600">{row.receive_date ? format(new Date(row.receive_date), 'yyyy-MM-dd') : 'N/A'}</TableCell>
                            <TableCell>
                              <Badge className={cn(
                                "border-none text-[9px] font-bold px-2 py-0 h-5 flex w-fit items-center",
                                row.original_currency === 'THB' ? "bg-blue-100 text-blue-600" :
                                row.original_currency === 'LAK' ? "bg-amber-100 text-amber-700" :
                                "bg-green-100 text-green-600"
                              )}>
                                {row.original_currency || 'USD'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right text-xs text-slate-700">{formatOriginalCost(row.purchase_value, row.original_currency)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700">{(row.exchange_rate || 1).toFixed(4)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700">{formatUSD(row.usdCost)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700 font-bold">{row.usefulLifeDisplay}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700">{formatUSD(row.yearlyDepr)}</TableCell>
                            <TableCell className="text-right text-xs font-medium text-amber-600">{formatUSD(row.cmAccum)}</TableCell>
                            <TableCell className="text-right text-xs font-medium text-amber-600">{formatUSD(row.cyAccum)}</TableCell>
                            <TableCell className="text-right text-xs font-bold text-slate-700">{formatUSD(row.accumulated)}</TableCell>
                            <TableCell className="text-right text-xs font-bold text-slate-900">{formatUSD(row.nbv)}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-3 justify-center min-w-[120px]">
                                <div className="h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-amber-700" 
                                    style={{ width: `${Math.min(100, row.percentDepr)}%` }} 
                                  />
                                </div>
                                <span className="text-[10px] font-bold text-slate-500">{row.percentDepr.toFixed(1)}%</span>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={14} className="h-24 text-center text-slate-400 text-sm italic">
                            No assets found for the selected filters.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                    <TableFooter className="bg-slate-50 font-bold">
                        <TableRow>
                            <TableCell colSpan={4} className="h-12 text-slate-900">GRAND TOTAL</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">-</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">-</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">{formatUSD(totals.usdCost)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">-</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">{formatUSD(totals.yearlyDepr)}</TableCell>
                            <TableCell className="text-right text-xs text-amber-600">{formatUSD(totals.cmAccum)}</TableCell>
                            <TableCell className="text-right text-xs text-amber-600">{formatUSD(totals.cyAccum)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">{formatUSD(totals.accumulated)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">{formatUSD(totals.nbv)}</TableCell>
                            <TableCell className="text-center text-xs text-slate-900">
                                {totals.usdCost > 0 ? (totals.accumulated / totals.usdCost * 100).toFixed(1) : 0}%
                            </TableCell>
                        </TableRow>
                    </TableFooter>
                  </Table>
                  </TooltipProvider>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="groups" className="pt-4">
            <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
              <CardHeader className="py-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold text-slate-800">
                    Category Group Aggregates: {selectedDay} {MONTHS.find(m => m.value === selectedMonth)?.label} {selectedYear}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-[#EBE6DE]/50">
                      <TableRow className="hover:bg-transparent border-none">
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">CATEGORY</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">TOTAL COST (USD)</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">YEARLY DEPR.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">CURRENT MONTH</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">CY ACCUM.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">TOTAL ACCUM.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">TOTAL NBV</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-center">% DEPR.</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {categoryAggregates.length > 0 ? (
                        categoryAggregates.map((row) => (
                          <TableRow key={row.name} className="hover:bg-slate-50 border-slate-100 h-14">
                            <TableCell className="text-xs font-semibold text-slate-800">{row.name}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700">{formatUSD(row.usdCost)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700">{formatUSD(row.yearlyDepr)}</TableCell>
                            <TableCell className="text-right text-xs font-medium text-amber-600">{formatUSD(row.cmAccum)}</TableCell>
                            <TableCell className="text-right text-xs font-medium text-amber-600">{formatUSD(row.cyAccum)}</TableCell>
                            <TableCell className="text-right text-xs font-bold text-slate-700">{formatUSD(row.accumulated)}</TableCell>
                            <TableCell className="text-right text-xs font-bold text-slate-900">{formatUSD(row.nbv)}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-3 justify-center min-w-[120px]">
                                <div className="h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-amber-700" 
                                    style={{ width: `${Math.min(100, (row.accumulated / row.usdCost) * 100)}%` }} 
                                  />
                                </div>
                                <span className="text-[10px] font-bold text-slate-500">
                                    {row.usdCost > 0 ? ((row.accumulated / row.usdCost) * 100).toFixed(1) : 0}%
                                </span>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={8} className="h-24 text-center text-slate-400 text-sm italic">
                            No data available for category grouping.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                    <TableFooter className="bg-slate-50 font-bold">
                        <TableRow>
                            <TableCell className="h-12 text-slate-900">GRAND TOTAL</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">{formatUSD(totals.usdCost)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">{formatUSD(totals.yearlyDepr)}</TableCell>
                            <TableCell className="text-right text-xs text-amber-600">{formatUSD(totals.cmAccum)}</TableCell>
                            <TableCell className="text-right text-xs text-amber-600">{formatUSD(totals.cyAccum)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">{formatUSD(totals.accumulated)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-900">{formatUSD(totals.nbv)}</TableCell>
                            <TableCell className="text-center text-xs text-slate-900">
                                {totals.usdCost > 0 ? (totals.accumulated / totals.usdCost * 100).toFixed(1) : 0}%
                            </TableCell>
                        </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
