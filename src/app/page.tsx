
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Boxes, FlaskConical, Archive, HelpCircle, FilePlus2, FileOutput } from 'lucide-react';
import { startOfMonth, endOfMonth } from 'date-fns';
import { TransactionType } from '@/types';

export default function Home() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [sparePartsCount, setSparePartsCount] = useState(0);
  const [consumablePartsCount, setConsumablePartsCount] = useState(0);
  const [assetPartsCount, setAssetPartsCount] = useState(0);
  const [monthlyReceivedCount, setMonthlyReceivedCount] = useState(0);
  const [monthlyIssuedCount, setMonthlyIssuedCount] = useState(0);

  const router = useRouter();

  useEffect(() => {
    const getSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
      }
      setLoading(false);
    };

    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        if (!session) {
          router.push('/login');
        }
      }
    );

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [router]);
  
  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!session) return;
      
      setDashboardLoading(true);

      try {
        const now = new Date();
        const startDate = startOfMonth(now).toISOString();
        const endDate = endOfMonth(now).toISOString();

        const [
          { count: spCount, error: spError },
          { count: cpCount, error: cpError },
          { count: apCount, error: apError },
          { data: monthlyTransactions, error: transError },
        ] = await Promise.all([
          supabase.from('spare_parts').select('*', { count: 'exact', head: true }),
          supabase.from('consumable_parts').select('*', { count: 'exact', head: true }),
          supabase.from('asset_parts').select('*', { count: 'exact', head: true }),
          supabase.from('transactions').select('transaction_type, received_quantity, issued_quantity').gte('created_at', startDate).lte('created_at', endDate),
        ]);

        if (spError || cpError || apError || transError) {
          console.error("Error fetching counts:", spError || cpError || apError || transError);
          // Optionally set an error state to show in the UI
          return;
        }

        setSparePartsCount(spCount || 0);
        setConsumablePartsCount(cpCount || 0);
        setAssetPartsCount(apCount || 0);

        if (monthlyTransactions) {
          const receivedTotal = monthlyTransactions
            .filter(t => t.transaction_type === TransactionType.Receive)
            .reduce((sum, t) => sum + (t.received_quantity || 0), 0);

          const issuedTotal = monthlyTransactions
            .filter(t => t.transaction_type === TransactionType.Issue)
            .reduce((sum, t) => sum + (t.issued_quantity || 0), 0);
            
          setMonthlyReceivedCount(receivedTotal);
          setMonthlyIssuedCount(issuedTotal);
        }

      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
      } finally {
        setDashboardLoading(false);
      }
    };
    
    fetchDashboardData();
  }, [session]);


  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <div className="p-4 sm:p-8">
          <h1 className="text-2xl font-bold mb-4">Dashboard</h1>
           <div className="space-y-4">
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <h1 className="text-2xl font-bold mb-4">Dashboard</h1>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Spare Parts</CardTitle>
              <Boxes className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{sparePartsCount.toLocaleString()}</div>
              )}
               <p className="text-xs text-muted-foreground">
                Items in the spare parts catalog
              </p>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Consumables</CardTitle>
               <FlaskConical className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{consumablePartsCount.toLocaleString()}</div>
              )}
               <p className="text-xs text-muted-foreground">
                Items in the consumables catalog
              </p>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Assets</CardTitle>
              <Archive className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
               {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{assetPartsCount.toLocaleString()}</div>
              )}
              <p className="text-xs text-muted-foreground">
                Items in the asset catalog
              </p>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Monthly Received</CardTitle>
               <FilePlus2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{monthlyReceivedCount.toLocaleString()}</div>
              )}
               <p className="text-xs text-muted-foreground">
                Total parts received this month
              </p>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Monthly Issued</CardTitle>
               <FileOutput className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{monthlyIssuedCount.toLocaleString()}</div>
              )}
               <p className="text-xs text-muted-foreground">
                Total parts issued this month
              </p>
            </CardContent>
          </Card>
        </div>
         <Card className="mt-8">
            <CardHeader>
              <CardTitle>Monthly Summary</CardTitle>
            </CardHeader>
            <CardContent>
               <p className="text-muted-foreground">Chart placeholder</p>
            </CardContent>
          </Card>
      </div>
    </AppLayout>
  );
}

