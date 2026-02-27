'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Search, Download } from 'lucide-react';
import { format, differenceInMonths } from 'date-fns';
import type { SparePart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

export default function DepreciationReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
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
        .select('*, locations(name), departments(name)')
        .not('purchase_value', 'is', null)
        .order('item_name');

      if (error) {
        toast({ title: 'Error fetching data', description: error.message, variant: 'destructive' });
      } else {
        setAssets(data || []);
      }
      setLoading(false);
    };
    getSessionAndData();
  }, [router, toast]);

  const reportData = useMemo(() => {
    return assets.map(asset => {
      const cost = asset.purchase_value || 0;
      const purchaseDate = asset.purchase_date ? new Date(asset.purchase_date) : new Date();
      
      let usefulLifeYears = 5;
      if (asset.depreciation) {
          if (asset.depreciation > 0 && asset.depreciation <= 100) {
              usefulLifeYears = 100 / asset.depreciation;
          }
      }

      const salvageValue = cost * 0.05;
      const depreciableAmount = cost - salvageValue;
      const monthlyDepr = depreciableAmount / (usefulLifeYears * 12);

      const monthsPassed = Math.max(0, differenceInMonths(new Date(), purchaseDate));
      const totalAccumulated = Math.min(depreciableAmount, monthsPassed * monthlyDepr);
      const netBookValue = cost - totalAccumulated;

      return {
        ...asset,
        cost,
        accumulated: totalAccumulated,
        nbv: netBookValue,
        monthly: monthlyDepr,
        usefulLife: usefulLifeYears
      };
    }).filter(item => 
      item.item_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.item_code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.serial_number?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [assets, searchQuery]);

  const handleExport = () => {
    if (reportData.length === 0) return;
    const csvData = reportData.map(item => ({
      'Item Code': item.item_code,
      'Item Name': item.item_name,
      'Serial Number': item.serial_number,
      'Location': item.locations?.name,
      'Purchase Date': item.purchase_date ? format(new Date(item.purchase_date), 'yyyy-MM-dd') : 'N/A',
      'Cost (USD)': item.cost.toFixed(2),
      'Accumulated Depr.': item.accumulated.toFixed(2),
      'Net Book Value': item.nbv.toFixed(2),
      'Useful Life (Yrs)': item.usefulLife.toFixed(1)
    }));
    const csv = Papa.unparse(csvData);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `depreciation_report_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  if (loading) return <AppLayout session={session}><div className="p-8"><Skeleton className="h-96 w-full" /></div></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-6 md:p-8 space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold">Depreciation Report</h1>
          <Button variant="outline" onClick={handleExport}>
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Asset Value Summary</CardTitle>
            <CardDescription>Consolidated depreciation standing for all capitalized assets.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 mb-6">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Search assets..." 
                  className="pl-10" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Asset Info</TableHead>
                    <TableHead>Purchase Date</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Accumulated</TableHead>
                    <TableHead className="text-right">Net Book Value</TableHead>
                    <TableHead className="text-center">Useful Life</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportData.length > 0 ? reportData.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{item.item_name}</span>
                          <span className="text-xs text-muted-foreground font-mono">{item.item_code}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {item.purchase_date ? format(new Date(item.purchase_date), 'MMM d, yyyy') : 'N/A'}
                      </TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(item.cost)}</TableCell>
                      <TableCell className="text-right text-amber-600">{formatCurrency(item.accumulated)}</TableCell>
                      <TableCell className="text-right font-bold">{formatCurrency(item.nbv)}</TableCell>
                      <TableCell className="text-center text-sm">{item.usefulLife.toFixed(1)} years</TableCell>
                    </TableRow>
                  )) : (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No assets found with purchase value.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
