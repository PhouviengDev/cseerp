'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { format, startOfYear, startOfMonth, endOfMonth, isAfter, differenceInDays } from 'date-fns';
import type { SparePart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download } from 'lucide-react';
import Papa from 'papaparse';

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

const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1));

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
  const [selectedDay, setSelectedDay] = useState<string>(String(new Date().getDate()));
  const [selectedMonth, setSelectedMonth] = useState<string>(String(new Date().getMonth() + 1));
  const [selectedYear, setSelectedYear] = useState<string>(String(new Date().getFullYear()));
  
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

      const { data, error } = await supabase
        .from('asset_parts')
        .select('*, groups(useful_life)')
        .not('purchase_value', 'is', null)
        .order('item_code');

      if (error) {
        toast({ title: 'Error fetching data', description: error.message, variant: 'destructive' });
      } else {
        setAssets(data as any || []);
      }
      setLoading(false);
    };
    getSessionAndData();
  }, [router, toast]);

  const assetSummaries = useMemo(() => {
    const year = parseInt(selectedYear);
    const month = parseInt(selectedMonth);
    const day = parseInt(selectedDay);
    
    // Reference point is the selected date
    // Note: new Date(year, month - 1, day) handles day overflows (e.g. Feb 31 -> Mar 3)
    const referenceDate = new Date(year, month - 1, day);
    const startOfSelectedYear = startOfYear(referenceDate);
    const startOfSelectedMonth = startOfMonth(referenceDate);

    return assets.map(asset => {
      const cost = asset.purchase_value || 0;
      const usdCost = asset.equivalent_in_usd || cost;
      
      const effectiveDateStr = asset.receive_date || asset.purchase_date;
      const purchaseDate = effectiveDateStr ? new Date(effectiveDateStr) : new Date();
      
      const dbUsefulLife = asset.groups?.useful_life;
      let usefulLifeYears = dbUsefulLife || 5; 
      
      if (!dbUsefulLife && asset.depreciation && asset.depreciation > 0) {
        usefulLifeYears = 100 / asset.depreciation;
      }

      const salvageValue = usdCost * 0.05;
      const depreciableAmount = usdCost - salvageValue;
      const yearlyDepr = usefulLifeYears > 0 ? depreciableAmount / usefulLifeYears : 0;
      const dailyDepr = yearlyDepr / 365;

      // Total Accumulated Depreciation: from purchaseDate until referenceDate
      const totalDaysPassed = isAfter(purchaseDate, referenceDate) ? 0 : Math.max(0, differenceInDays(referenceDate, purchaseDate) + 1);
      const accumulated = Math.min(depreciableAmount, totalDaysPassed * dailyDepr);
      
      // Current Year Accumulated Depreciation: from later of (start of selected year, purchaseDate) until referenceDate
      const effectiveCYStart = purchaseDate > startOfSelectedYear ? purchaseDate : startOfSelectedYear;
      const daysInCY = isAfter(purchaseDate, referenceDate) ? 0 : Math.max(0, differenceInDays(referenceDate, effectiveCYStart) + 1);
      const cyAccum = Math.min(depreciableAmount, daysInCY * dailyDepr);

      // Current Month Accumulated: from later of (start of selected month, purchaseDate) until referenceDate
      const effectiveCMStart = purchaseDate > startOfSelectedMonth ? purchaseDate : startOfSelectedMonth;
      const daysInCM = isAfter(purchaseDate, referenceDate) ? 0 : Math.max(0, differenceInDays(referenceDate, effectiveCMStart) + 1);
      const cmAccum = Math.min(depreciableAmount, daysInCM * dailyDepr);

      const nbv = usdCost - accumulated;
      const percentDepr = depreciableAmount > 0 ? (accumulated / depreciableAmount) * 100 : 0;

      return {
        ...asset,
        usdCost,
        usefulLifeDisplay: dbUsefulLife ? `${dbUsefulLife}y` : (asset.depreciation ? `${(100/asset.depreciation).toFixed(1)}y` : 'N/A'),
        usefulLifeYears,
        yearlyDepr,
        accumulated,
        cyAccum,
        cmAccum,
        nbv,
        percentDepr,
      };
    });
  }, [assets, selectedDay, selectedMonth, selectedYear]);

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
    
    toast({ title: 'Export Successful', description: `Report for ${selectedDay} ${monthLabel} ${selectedYear} exported.` });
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
      <div className="p-6 md:p-10 space-y-6 bg-[#F5F2ED] min-h-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold text-slate-900">Depreciation Report</h1>
            <p className="text-slate-500 text-sm mt-1">Status at {selectedDay} {MONTHS.find(m => m.value === selectedMonth)?.label} {selectedYear}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
             <Select value={selectedDay} onValueChange={setSelectedDay}>
                <SelectTrigger className="w-[80px] bg-white border-slate-200">
                    <SelectValue placeholder="Day" />
                </SelectTrigger>
                <SelectContent>
                    {DAYS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
             </Select>
             <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[150px] bg-white border-slate-200">
                    <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent>
                    {MONTHS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
             </Select>
             <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="w-[120px] bg-white border-slate-200">
                    <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                    {YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                </SelectContent>
             </Select>
             <Button variant="outline" className="bg-white border-slate-200" onClick={handleExport}>
                <Download className="mr-2 h-4 w-4" />
                Export CSV
             </Button>
          </div>
        </div>

        <Tabs defaultValue="summary" className="w-full">
          <TabsList className="bg-transparent h-auto p-0 gap-6 mb-6">
            <TabsTrigger 
              value="summary" 
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm px-4 py-2 rounded-md text-sm font-medium border border-transparent data-[state=active]:border-slate-200"
            >
              Asset Summary
            </TabsTrigger>
            <TabsTrigger 
              value="nbv" 
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm px-4 py-2 rounded-md text-sm font-medium border border-transparent data-[state=active]:border-slate-200"
            >
              Net Book Value
            </TabsTrigger>
          </TabsList>

          <TabsContent value="summary">
            <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
              <CardHeader className="py-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold text-slate-800">Depreciation Snapshot: {selectedDay} {MONTHS.find(m => m.value === selectedMonth)?.label} {selectedYear}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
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
                            <TableCell className="text-right text-xs text-slate-700 font-medium text-amber-600">{formatUSD(row.cmAccum)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700 font-medium text-amber-600">{formatUSD(row.cyAccum)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700 font-bold">{formatUSD(row.accumulated)}</TableCell>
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
                            No assets found for summary.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="nbv">
            <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-[#F8F9FA]">
                    <TableRow className="hover:bg-transparent border-none">
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">CODE</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">NAME</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">COST (USD)</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">LIFE</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">YEARLY DEP.</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">ACCUM. DEP.</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">NET BOOK VALUE</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-center">% DEPRECIATED</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assetSummaries.length > 0 ? (
                      assetSummaries.map((row) => (
                        <TableRow key={row.id} className="hover:bg-slate-50 border-slate-100 h-14">
                          <TableCell className="text-[11px] font-bold text-slate-900">{row.item_code}</TableCell>
                          <TableCell className="text-xs font-medium text-slate-700">{row.asset_name || row.item_name}</TableCell>
                          <TableCell className="text-right text-xs font-bold text-slate-900">{formatUSD(row.usdCost)}</TableCell>
                          <TableCell className="text-right text-xs text-slate-700 font-bold">{row.usefulLifeDisplay}</TableCell>
                          <TableCell className="text-right text-xs text-slate-700">{formatUSD(row.yearlyDepr)}</TableCell>
                          <TableCell className="text-right text-xs font-bold text-[#B91C1C]">{formatUSD(row.accumulated)}</TableCell>
                          <TableCell className="text-right text-xs font-bold text-[#059669]">{formatUSD(row.nbv)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-3 justify-center min-w-[140px]">
                              <div className="h-1 w-20 bg-slate-100 rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-[#2563EB]" 
                                  style={{ width: `${Math.min(100, row.percentDepr)}%` }} 
                                />
                              </div>
                              <span className="text-[10px] font-medium text-slate-500 w-10 text-right">{row.percentDepr.toFixed(1)}%</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={8} className="h-24 text-center text-slate-400 text-sm italic">
                          No asset data available for NBV report.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
