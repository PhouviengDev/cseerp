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
import { format, differenceInDays, getYear, startOfYear, startOfMonth, isAfter } from 'date-fns';
import type { SparePart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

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

export default function DepreciationReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');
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
        if (data && data.length > 0) setSelectedAssetId(data[0].id);
      }
      setLoading(false);
    };
    getSessionAndData();
  }, [router, toast]);

  const assetSummaries = useMemo(() => {
    const today = new Date();
    return assets.map(asset => {
      const cost = asset.purchase_value || 0;
      const usdCost = asset.equivalent_in_usd || cost;
      
      // Use receive_date as the primary date for depreciation, fallback to purchase_date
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
      const monthlyDepr = yearlyDepr / 12;
      const dailyDepr = yearlyDepr / 365;

      // Total Accumulated Depreciation: from purchaseDate until today
      const totalDaysPassed = isAfter(purchaseDate, today) ? 0 : Math.max(0, differenceInDays(today, purchaseDate));
      const accumulated = Math.min(depreciableAmount, totalDaysPassed * dailyDepr);
      
      // Current Year Accumulated Depreciation: from later of (start of CY, purchaseDate) until today
      const startOfCY = startOfYear(today);
      const effectiveCYStart = purchaseDate > startOfCY ? purchaseDate : startOfCY;
      const daysInCY = isAfter(purchaseDate, today) ? 0 : Math.max(0, differenceInDays(today, effectiveCYStart));
      const cyAccum = Math.min(depreciableAmount, daysInCY * dailyDepr);

      // Current Month Accumulated Depreciation: from later of (start of CM, purchaseDate) until today
      const startOfCM = startOfMonth(today);
      const effectiveCMStart = purchaseDate > startOfCM ? purchaseDate : startOfCM;
      const daysInCM = isAfter(purchaseDate, today) ? 0 : Math.max(0, differenceInDays(today, effectiveCMStart));
      const cmAccum = Math.min(depreciableAmount, daysInCM * dailyDepr);

      const nbv = usdCost - accumulated;
      const percentDepr = depreciableAmount > 0 ? (accumulated / depreciableAmount) * 100 : 0;

      return {
        ...asset,
        usdCost,
        usefulLifeDisplay: dbUsefulLife ? `${dbUsefulLife}y` : (asset.depreciation ? `${(100/asset.depreciation).toFixed(1)}y` : 'N/A'),
        usefulLifeYears,
        yearlyDepr,
        monthlyDepr,
        dailyDepr,
        cmAccum,
        cyAccum,
        accumulated,
        nbv,
        percentDepr,
      };
    });
  }, [assets]);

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
            <h1 className="text-3xl font-serif font-bold text-slate-900">Reports</h1>
            <p className="text-slate-500 text-sm mt-1">Financial reporting and audit views</p>
          </div>
          <div className="w-full md:w-auto">
             <Select value={selectedAssetId} onValueChange={setSelectedAssetId}>
                <SelectTrigger className="w-full md:w-[350px] bg-white border-slate-200 h-10">
                    <SelectValue placeholder="Select an asset for report" />
                </SelectTrigger>
                <SelectContent>
                    {assets.map(a => (
                        <SelectItem key={a.id} value={a.id}>{a.item_code} — {a.asset_name || a.item_name}</SelectItem>
                    ))}
                </SelectContent>
             </Select>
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
                <CardTitle className="text-sm font-bold text-slate-800">All Assets – Current Depreciation Status</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-[#EBE6DE]/50">
                      <TableRow className="hover:bg-transparent border-none">
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">CODE</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">ASSET NAME</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">RECEIVE DATE</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">CURRENCY</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">ORIGINAL COST</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">EXCHANGE RATE</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">COST (USD)</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">LIFE</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">YEARLY DEPR.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">MONTHLY DEPR.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">DAILY DEPR.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">CURRENT MONTH</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">CY ACCUM.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">TOTAL ACCUM.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">NBV</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-center">% DEPR.</TableHead>
                        <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-center">STATUS</TableHead>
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
                            <TableCell className="text-right text-xs text-slate-700">{formatUSD(row.monthlyDepr)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700">{formatUSD(row.dailyDepr)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700 font-medium text-amber-600">{formatUSD(row.cmAccum)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700 font-medium text-amber-600">{formatUSD(row.cyAccum)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700">{formatUSD(row.accumulated)}</TableCell>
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
                            <TableCell className="text-center">
                              <Badge className="bg-[#E6F4EA] text-[#1E8E3E] hover:bg-[#E6F4EA] border-none px-3 py-0.5 text-[9px] font-bold rounded-full uppercase tracking-wider">
                                ACTIVE
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={17} className="h-24 text-center text-slate-400 text-sm italic">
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
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-center">STATUS</TableHead>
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
                          <TableCell className="text-center">
                            <Badge className="bg-[#E6F4EA] text-[#1E8E3E] hover:bg-[#E6F4EA] border-none px-3 py-0.5 text-[9px] font-bold rounded-full uppercase tracking-wider">
                              ACTIVE
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={9} className="h-24 text-center text-slate-400 text-sm italic">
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
