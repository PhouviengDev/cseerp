'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import type { SparePart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const formatOriginalCurrency = (amount: number, currency?: string) => {
  if (currency === 'LAK') {
    return `₭${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (currency === 'THB') {
    return `฿${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatUSD = (amount: number) => {
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function DepreciationReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<SparePart[]>([]);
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
        .order('item_code');

      if (error) {
        toast({ title: 'Error fetching data', description: error.message, variant: 'destructive' });
      } else {
        setAssets(data || []);
      }
      setLoading(false);
    };
    getSessionAndData();
  }, [router, toast]);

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
      <div className="p-6 md:p-10 space-y-6 bg-[#F8F9FA] min-h-full">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Reports</h1>
          <p className="text-slate-500 text-sm mt-1">Financial reporting and audit views</p>
        </div>

        <Tabs defaultValue="register" className="w-full">
          <TabsList className="bg-transparent h-auto p-0 gap-6 mb-6">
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

          <TabsContent value="register">
            <Card className="border-slate-200 shadow-sm overflow-hidden">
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
                      const salvage = cost * 0.05; // 5% default salvage

                      return (
                        <TableRow key={asset.id} className="hover:bg-slate-50 border-slate-100 h-14">
                          <TableCell className="font-bold text-slate-900 text-xs">{asset.item_code}</TableCell>
                          <TableCell className="text-slate-700 text-xs font-medium">{asset.asset_name || asset.item_name}</TableCell>
                          <TableCell className="text-slate-600 text-xs">{asset.original_currency || 'USD'}</TableCell>
                          <TableCell className="text-right font-medium text-slate-900 text-xs">
                            {formatOriginalCurrency(cost, asset.original_currency)}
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
            <Card className="p-12 text-center border-dashed">
              <p className="text-slate-400 italic">Depreciation detailed reporting view - Data mapping in progress</p>
            </Card>
          </TabsContent>

          <TabsContent value="multi-currency">
            <Card className="p-12 text-center border-dashed">
              <p className="text-slate-400 italic">Multi-currency financial summary - Data mapping in progress</p>
            </Card>
          </TabsContent>

          <TabsContent value="nbv">
            <Card className="p-12 text-center border-dashed">
              <p className="text-slate-400 italic">Net Book Value audit view - Data mapping in progress</p>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
