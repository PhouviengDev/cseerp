'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { format, differenceInMonths, getYear } from 'date-fns';
import type { SparePart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// Helper for currency formatting matching the image
const formatReportCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(amount);
};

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
        .select('*')
        .not('purchase_value', 'is', null)
        .order('item_code');

      if (error) {
        toast({ title: 'Error fetching data', description: error.message, variant: 'destructive' });
      } else {
        setAssets(data || []);
        if (data && data.length > 0) setSelectedAssetId(data[0].id);
      }
      setLoading(false);
    };
    getSessionAndData();
  }, [router, toast]);

  const selectedAsset = useMemo(() => {
    return assets.find(a => a.id === selectedAssetId);
  }, [assets, selectedAssetId]);

  const reportSchedule = useMemo(() => {
    if (!selectedAsset) return [];

    const cost = selectedAsset.equivalent_in_usd || selectedAsset.purchase_value || 0;
    const purchaseDate = selectedAsset.purchase_date ? new Date(selectedAsset.purchase_date) : new Date();
    const startYear = getYear(purchaseDate);
    
    let usefulLifeYears = 5;
    if (selectedAsset.depreciation && selectedAsset.depreciation > 0) {
      usefulLifeYears = 100 / selectedAsset.depreciation;
    }

    const salvageValue = cost * 0.05;
    const depreciableAmount = cost - salvageValue;
    const yearlyDepr = usefulLifeYears > 0 ? depreciableAmount / usefulLifeYears : 0;
    const monthlyDepr = yearlyDepr / 12;

    const schedule = [];
    let totalAccum = 0;

    for (let i = 0; i < Math.ceil(usefulLifeYears); i++) {
      const year = startYear + i;
      const yearDeprAmount = Math.min(yearlyDepr, depreciableAmount - totalAccum);
      totalAccum += yearDeprAmount;
      const nbv = cost - totalAccum;

      schedule.push({
        year,
        yearly: yearlyDepr,
        monthly: monthlyDepr,
        yearAccum: yearDeprAmount,
        totalAccum: totalAccum,
        nbv: nbv,
        status: 'OPEN'
      });
    }

    return schedule;
  }, [selectedAsset]);

  // Asset Summaries for the "Asset Summary" tab
  const assetSummaries = useMemo(() => {
    return assets.map(asset => {
      const cost = asset.purchase_value || 0;
      const usdCost = asset.equivalent_in_usd || cost;
      const purchaseDate = asset.purchase_date ? new Date(asset.purchase_date) : new Date();
      
      let usefulLifeYears = 5;
      if (asset.depreciation && asset.depreciation > 0) {
        usefulLifeYears = 100 / asset.depreciation;
      }

      const salvageValue = usdCost * 0.05;
      const depreciableAmount = usdCost - salvageValue;
      const yearlyDepr = usefulLifeYears > 0 ? depreciableAmount / usefulLifeYears : 0;
      const monthlyDepr = yearlyDepr / 12;

      const monthsPassed = Math.max(0, differenceInMonths(new Date(), purchaseDate));
      const accumulated = Math.min(depreciableAmount, monthsPassed * monthlyDepr);
      const nbv = usdCost - accumulated;
      const percentDepr = depreciableAmount > 0 ? (accumulated / depreciableAmount) * 100 : 0;

      return {
        ...asset,
        usdCost,
        yearlyDepr,
        accumulated,
        nbv,
        percentDepr,
      };
    });
  }, [assets]);

  const totalSummary = useMemo(() => {
    return assetSummaries.reduce((acc, curr) => ({
      cost: acc.cost + curr.usdCost,
      accum: acc.accum + curr.accumulated,
      nbv: acc.nbv + curr.nbv
    }), { cost: 0, accum: 0, nbv: 0 });
  }, [assetSummaries]);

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
              value="register" 
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm px-4 py-2 rounded-md text-sm font-medium border border-transparent data-[state=active]:border-slate-200"
            >
              Asset Register
            </TabsTrigger>
            <TabsTrigger 
              value="depreciation" 
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm px-4 py-2 rounded-md text-sm font-medium border border-transparent data-[state=active]:border-slate-200"
            >
              Depreciation Report
            </TabsTrigger>
            <TabsTrigger 
              value="multi-currency" 
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm px-4 py-2 rounded-md text-sm font-medium border border-transparent data-[state=active]:border-slate-200"
            >
              Multi-Currency Summary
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
                <Table>
                  <TableHeader className="bg-[#EBE6DE]/50">
                    <TableRow className="hover:bg-transparent border-none">
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">CODE</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">ASSET NAME</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">CURRENCY</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">COST (USD)</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">YEARLY DEPR.</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">ACCUMULATED</TableHead>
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
                          <TableCell className="text-right text-xs text-slate-700">{formatUSD(row.usdCost)}</TableCell>
                          <TableCell className="text-right text-xs text-slate-700">{formatUSD(row.yearlyDepr)}</TableCell>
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
                        <TableCell colSpan={9} className="h-24 text-center text-slate-400 text-sm italic">
                          No assets found for summary.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="register">
            <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
              <Table>
                <TableHeader className="bg-[#F8F9FA]">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider h-12">CODE</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider h-12">NAME</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider h-12">CURRENCY</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider h-12 text-right">ORIGINAL COST</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider h-12 text-right">USD COST</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider h-12 text-center">LIFE</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider h-12 text-right">SALVAGE</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider h-12">PURCHASE</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider h-12 text-center">STATUS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assets.length > 0 ? (
                    assets.map((asset) => {
                      const cost = asset.purchase_value || 0;
                      const usefulLife = asset.depreciation && asset.depreciation > 0 ? (100 / asset.depreciation).toFixed(0) : '5';
                      const salvage = (asset.equivalent_in_usd || cost) * 0.05;

                      return (
                        <TableRow key={asset.id} className="hover:bg-slate-50 border-slate-100 h-14">
                          <TableCell className="font-bold text-slate-900 text-xs">{asset.item_code}</TableCell>
                          <TableCell className="text-slate-700 text-xs font-medium">{asset.asset_name || asset.item_name}</TableCell>
                          <TableCell className="text-slate-600 text-xs">{asset.original_currency || 'USD'}</TableCell>
                          <TableCell className="text-right font-medium text-slate-900 text-xs">
                            {asset.purchase_value ? `${asset.original_currency || 'USD'} ${asset.purchase_value.toLocaleString()}` : '-'}
                          </TableCell>
                          <TableCell className="text-right font-bold text-slate-900 text-xs">
                            {formatUSD(asset.equivalent_in_usd || cost)}
                          </TableCell>
                          <TableCell className="text-center text-slate-600 text-xs">{usefulLife}y</TableCell>
                          <TableCell className="text-right font-medium text-slate-900 text-xs">
                            {formatUSD(salvage)}
                          </TableCell>
                          <TableCell className="text-slate-600 text-xs">
                            {asset.purchase_date ? format(new Date(asset.purchase_date), 'MMM d, yyyy') : '-'}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge className="bg-[#E6F4EA] text-[#1E8E3E] hover:bg-[#E6F4EA] border-none px-3 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider">
                              ACTIVE
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={9} className="h-24 text-center text-slate-400 text-sm italic">
                        No assets found in the register.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="depreciation">
            <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
              <CardHeader className="py-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    {selectedAsset?.item_code} <span className="font-normal text-slate-400">{selectedAsset?.asset_name || selectedAsset?.item_name}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-[#F8F9FA]">
                    <TableRow className="hover:bg-transparent border-none">
                      <TableHead className="text-[10px] font-bold text-slate-400 uppercase tracking-widest h-10">YEAR</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-400 uppercase tracking-widest h-10 text-right">YEARLY</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-400 uppercase tracking-widest h-10 text-right">MONTHLY</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-400 uppercase tracking-widest h-10 text-right">YEAR ACCUM.</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-400 uppercase tracking-widest h-10 text-right">TOTAL ACCUM.</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-400 uppercase tracking-widest h-10 text-right">NBV</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-400 uppercase tracking-widest h-10 text-center">STATUS</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reportSchedule.length > 0 ? (
                      reportSchedule.map((row) => (
                        <TableRow key={row.year} className="hover:bg-slate-50 border-slate-100 h-12">
                          <TableCell className="text-xs font-semibold text-slate-700">{row.year}</TableCell>
                          <TableCell className="text-right text-xs font-bold text-slate-900">{formatReportCurrency(row.yearly)}</TableCell>
                          <TableCell className="text-right text-xs text-slate-500">{formatReportCurrency(row.monthly)}</TableCell>
                          <TableCell className="text-right text-xs font-bold text-slate-900">{formatReportCurrency(row.yearAccum)}</TableCell>
                          <TableCell className="text-right text-xs font-bold text-[#B91C1C]">{formatReportCurrency(row.totalAccum)}</TableCell>
                          <TableCell className="text-right text-xs font-bold text-[#059669]">{formatReportCurrency(row.nbv)}</TableCell>
                          <TableCell className="text-center">
                            <Badge className="bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE] hover:bg-[#EFF6FF] px-3 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider">
                              {row.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center text-slate-400 text-sm italic">
                          Please select an asset to view its depreciation report.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="multi-currency">
            <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
              <CardHeader className="py-4 border-b border-slate-100">
                <CardTitle className="text-sm font-bold text-slate-800 uppercase tracking-wider">Asset Financial Summary — Multi-Currency</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-[#F8F9FA]">
                    <TableRow className="hover:bg-transparent border-none">
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">CODE</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">NAME</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10">ORIGINAL CURRENCY</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">ORIGINAL COST</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">EXCHANGE RATE</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">COST (USD)</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">ACCUM. DEP. (USD)</TableHead>
                      <TableHead className="text-[10px] font-bold text-slate-500 uppercase tracking-widest h-10 text-right">NBV (USD)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assetSummaries.length > 0 ? (
                      assetSummaries.map((row) => (
                        <TableRow key={row.id} className="hover:bg-slate-50 border-slate-100 h-12">
                          <TableCell className="text-[11px] font-bold text-slate-900">{row.item_code}</TableCell>
                          <TableCell className="text-xs text-slate-700">{row.asset_name || row.item_name}</TableCell>
                          <TableCell className="text-xs text-slate-600 font-medium">{row.original_currency || 'USD'}</TableCell>
                          <TableCell className="text-right text-xs font-medium text-slate-700">{formatOriginalCost(row.purchase_value, row.original_currency)}</TableCell>
                          <TableCell className="text-right text-xs font-mono text-slate-500">{(row.exchange_rate || 1).toFixed(6)}</TableCell>
                          <TableCell className="text-right text-xs font-bold text-slate-900">{formatUSD(row.usdCost)}</TableCell>
                          <TableCell className="text-right text-xs font-bold text-[#B91C1C]">{formatUSD(row.accumulated)}</TableCell>
                          <TableCell className="text-right text-xs font-bold text-[#059669]">{formatUSD(row.nbv)}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={8} className="h-24 text-center text-slate-400 text-sm italic">
                          No asset data available.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                  <TableFooter className="bg-slate-50/80">
                    <TableRow className="hover:bg-transparent border-t-2 border-slate-200">
                      <TableCell colSpan={5} className="text-xs font-bold text-slate-900">TOTAL</TableCell>
                      <TableCell className="text-right text-xs font-bold text-slate-900">{formatUSD(totalSummary.cost)}</TableCell>
                      <TableCell className="text-right text-xs font-bold text-[#B91C1C]">{formatUSD(totalSummary.accum)}</TableCell>
                      <TableCell className="text-right text-xs font-bold text-[#059669]">{formatUSD(totalSummary.nbv)}</TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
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
                        <TableCell colSpan={7} className="h-24 text-center text-slate-400 text-sm italic">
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
