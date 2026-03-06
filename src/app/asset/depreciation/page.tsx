'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, Lock, PlayCircle, Info, GripVertical } from 'lucide-react';
import { format, differenceInMonths, addMonths, startOfYear, getYear, isAfter, isBefore, endOfYear } from 'date-fns';
import type { SparePart } from '@/types';
import { cn } from '@/lib/utils';

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

const ScheduleHeader = ({ label, className }: { label: string, className?: string }) => (
  <TableHead className={cn("px-4 py-4 h-12 bg-muted/50", className)}>
    <div className="flex items-center gap-1">
      <span className="p-1">
        <GripVertical className="h-4 w-4 text-muted-foreground/40" />
      </span>
      <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
    </div>
  </TableHead>
);

export default function DepreciationSchedulePage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');
  const router = useRouter();

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
        return;
      }

      const { data, error } = await supabase
        .from('asset_parts')
        .select('*')
        .not('purchase_value', 'is', null)
        .order('item_name');

      if (!error && data) {
        setAssets(data);
        if (data.length > 0) setSelectedAssetId(data[0].id);
      }
      setLoading(false);
    };
    getSessionAndData();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const selectedAsset = useMemo(() => {
    return assets.find(a => a.id === selectedAssetId);
  }, [assets, selectedAssetId]);

  const calculations = useMemo(() => {
    if (!selectedAsset) return null;

    const cost = selectedAsset.purchase_value || 0;
    const purchaseDate = selectedAsset.purchase_date ? new Date(selectedAsset.purchase_date) : new Date();
    
    // Determine useful life from depreciation percentage or default to 5 years
    // If depreciation is 20%, life is 5 years. If it's a number like 5, we assume years.
    let usefulLifeYears = 5;
    if (selectedAsset.depreciation) {
        if (selectedAsset.depreciation > 0 && selectedAsset.depreciation <= 100) {
            usefulLifeYears = 100 / selectedAsset.depreciation;
        } else if (selectedAsset.depreciation > 100) {
            usefulLifeYears = 5; // Fallback
        }
    }

    const salvageValue = cost * 0.05; // Assuming 5% salvage value for calculation as per common straight-line mockups
    const depreciableAmount = cost - salvageValue;
    
    const yearlyDepr = depreciableAmount / usefulLifeYears;
    const monthlyDepr = yearlyDepr / 12;
    const dailyDepr = yearlyDepr / 365;

    const monthsPassed = Math.max(0, differenceInMonths(new Date(), purchaseDate));
    const totalAccumulated = Math.min(depreciableAmount, monthsPassed * monthlyDepr);
    const netBookValue = cost - totalAccumulated;
    const deprPercent = (totalAccumulated / depreciableAmount) * 100;

    // Generate Schedule
    const schedule = [];
    const startYear = getYear(purchaseDate);
    const currentYear = getYear(new Date());

    for (let i = 0; i < usefulLifeYears + 1; i++) {
      const year = startYear + i;
      const accumulatedAtYearEnd = Math.min(depreciableAmount, (i + 1) * yearlyDepr);
      const nbvAtYearEnd = cost - accumulatedAtYearEnd;
      
      let status: 'CLOSED' | 'OPEN' | 'FUTURE' = 'FUTURE';
      if (year < currentYear) status = 'CLOSED';
      else if (year === currentYear) status = 'OPEN';

      schedule.push({
        year,
        yearly: yearlyDepr,
        monthly: monthlyDepr,
        daily: dailyDepr,
        accumulated: accumulatedAtYearEnd,
        nbv: nbvAtYearEnd,
        status
      });
      
      if (nbvAtYearEnd <= salvageValue) break;
    }

    return {
      cost,
      salvageValue,
      depreciableAmount,
      yearlyDepr,
      monthlyDepr,
      dailyDepr,
      totalAccumulated,
      netBookValue,
      deprPercent,
      usefulLifeYears,
      schedule
    };
  }, [selectedAsset]);

  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <div className="p-8 space-y-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-6 md:p-10 space-y-8 bg-[#F5F2ED] min-h-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold text-slate-900">Depreciation Schedule</h1>
            <p className="text-slate-500 text-sm">Straight-line depreciation tracking — USD base currency</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="bg-white border-slate-200 shadow-sm h-10">
              <Calendar className="mr-2 h-4 w-4" /> Run Monthly Job
            </Button>
            <Button className="bg-[#1A1A1A] hover:bg-slate-800 text-white shadow-sm h-10">
              <Lock className="mr-2 h-4 w-4" /> Close Fiscal Year
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-[10px] uppercase tracking-widest text-slate-500 font-bold">Select Asset</Label>
          <Select value={selectedAssetId} onValueChange={setSelectedAssetId}>
            <SelectTrigger className="w-full md:w-[400px] bg-white border-slate-200 h-12 text-base shadow-sm">
              <SelectValue placeholder="Select an asset" />
            </SelectTrigger>
            <SelectContent>
              {assets.map(asset => (
                <SelectItem key={asset.id} value={asset.id}>
                  {asset.item_code} — {asset.asset_name || asset.item_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {calculations && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="bg-[#EBE6DE] border-none shadow-none">
                <CardContent className="pt-6">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Yearly Depreciation</p>
                  <h3 className="text-2xl font-bold mt-1">{formatCurrency(calculations.yearlyDepr)}</h3>
                  <p className="text-xs text-slate-400 mt-1">({calculations.usefulLifeYears.toFixed(2)} year useful life)</p>
                </CardContent>
              </Card>
              <Card className="bg-[#EBE6DE] border-none shadow-none">
                <CardContent className="pt-6">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Monthly Depreciation</p>
                  <h3 className="text-2xl font-bold mt-1">{formatCurrency(calculations.monthlyDepr)}</h3>
                  <p className="text-xs text-slate-400 mt-1">Yearly ÷ 12</p>
                </CardContent>
              </Card>
              <Card className="bg-[#EBE6DE] border-none shadow-none">
                <CardContent className="pt-6">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Daily Depreciation</p>
                  <h3 className="text-2xl font-bold mt-1">{formatCurrency(calculations.dailyDepr)}</h3>
                  <p className="text-xs text-slate-400 mt-1">Yearly ÷ 365</p>
                </CardContent>
              </Card>
              <Card className="bg-[#EBE6DE] border-none shadow-none">
                <CardContent className="pt-6">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Current Year Accumulated</p>
                  <h3 className="text-2xl font-bold mt-1">{formatCurrency(calculations.monthlyDepr * (new Date().getMonth() + 1))}</h3>
                  <p className="text-xs text-slate-400 mt-1">FY {getYear(new Date())} — {new Date().getMonth() + 1} months</p>
                </CardContent>
              </Card>
            </div>

            <Card className="border-border bg-card shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between border-b border-border py-4">
                <CardTitle className="text-base font-semibold">Current Depreciation Status</CardTitle>
                <Badge className="bg-success/10 text-success hover:bg-success/10 border-none font-bold text-[10px] uppercase tracking-widest">OPEN</Badge>
              </CardHeader>
              <CardContent className="pt-8 space-y-10">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-y-10 gap-x-6">
                  <div className="text-center md:border-r border-border last:border-0">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-2">Cost (USD)</p>
                    <p className="text-xl font-bold">{formatCurrency(calculations.cost)}</p>
                  </div>
                  <div className="text-center md:border-r border-border last:border-0">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-2">Salvage Value</p>
                    <p className="text-xl font-bold">{formatCurrency(calculations.salvageValue)}</p>
                  </div>
                  <div className="text-center last:border-0">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-2">Depreciable Amount</p>
                    <p className="text-xl font-bold">{formatCurrency(calculations.depreciableAmount)}</p>
                  </div>
                  <div className="text-center md:border-r border-border last:border-0">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-2">Total Accumulated</p>
                    <p className="text-xl font-bold text-amber-600">{formatCurrency(calculations.totalAccumulated)}</p>
                  </div>
                  <div className="text-center md:border-r border-border last:border-0">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-2">Net Book Value</p>
                    <p className="text-xl font-bold text-primary">{formatCurrency(calculations.netBookValue)}</p>
                  </div>
                  <div className="text-center last:border-0">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-2">Depreciation %</p>
                    <p className="text-xl font-bold text-amber-600">{calculations.deprPercent.toFixed(1)}%</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                    <span>Depreciation Progress</span>
                    <span>{calculations.deprPercent.toFixed(1)}%</span>
                  </div>
                  <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-primary transition-all duration-500 shadow-sm" style={{ width: `${calculations.deprPercent}%` }} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <h2 className="text-xl font-serif font-bold text-slate-900">Year-by-Year Schedule</h2>
              <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow className="hover:bg-transparent border-b">
                      <ScheduleHeader label="FISCAL YEAR" />
                      <ScheduleHeader label="YEARLY DEPR." />
                      <ScheduleHeader label="MONTHLY DEPR." />
                      <ScheduleHeader label="DAILY DEPR." />
                      <ScheduleHeader label="ACCUMULATED" />
                      <ScheduleHeader label="NET BOOK VALUE" />
                      <ScheduleHeader label="STATUS" className="text-center" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {calculations.schedule.map((row) => (
                      <TableRow key={row.year} className="group hover:bg-muted/20 transition-colors border-b last:border-0">
                        <TableCell className="px-4 font-bold text-foreground py-4">{row.year}</TableCell>
                        <TableCell className="px-4 text-muted-foreground text-sm">{formatCurrency(row.yearly)}</TableCell>
                        <TableCell className="px-4 text-muted-foreground text-sm">{formatCurrency(row.monthly)}</TableCell>
                        <TableCell className="px-4 text-muted-foreground text-sm">{formatCurrency(row.daily)}</TableCell>
                        <TableCell className="px-4 font-bold text-foreground text-sm">{formatCurrency(row.accumulated)}</TableCell>
                        <TableCell className="px-4 font-bold text-primary text-sm">{formatCurrency(row.nbv)}</TableCell>
                        <TableCell className="px-4 text-center">
                          <Badge className={cn(
                            "font-bold text-[9px] tracking-widest border-none px-2 py-0.5 uppercase",
                            row.status === 'CLOSED' ? "bg-purple-100 text-purple-700" : 
                            row.status === 'OPEN' ? "bg-success/10 text-success" : 
                            "bg-primary/10 text-primary"
                          )}>
                            {row.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
