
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
  CardDescription,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Boxes, FlaskConical, Archive, FilePlus2, FileOutput, ArrowDown, ArrowUp } from 'lucide-react';
import { startOfMonth, endOfMonth, eachDayOfInterval, format } from 'date-fns';
import { TransactionType, PartType } from '@/types';
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';
import { ChartTooltip, ChartTooltipContent, ChartContainer } from '@/components/ui/chart';


interface MonthlySummaryData {
    name: string;
    received: number;
    issued: number;
}

export default function Home() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  
  const [sparePartsCount, setSparePartsCount] = useState(0);
  const [consumablePartsCount, setConsumablePartsCount] = useState(0);
  const [assetPartsCount, setAssetPartsCount] = useState(0);

  const [monthlyReceived, setMonthlyReceived] = useState({ spare_parts: 0, consumable_parts: 0, asset_parts: 0 });
  const [monthlyIssued, setMonthlyIssued] = useState({ spare_parts: 0, consumable_parts: 0, asset_parts: 0 });
  const [monthlySummaryData, setMonthlySummaryData] = useState<MonthlySummaryData[]>([]);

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
        const startDate = startOfMonth(now);
        const endDate = endOfMonth(now);

        const [
          { count: spCount, error: spError },
          { count: cpCount, error: cpError },
          { count: apCount, error: apError },
          { data: monthlyTransactions, error: transError },
        ] = await Promise.all([
          supabase.from('spare_parts').select('*', { count: 'exact', head: true }),
          supabase.from('consumable_parts').select('*', { count: 'exact', head: true }),
          supabase.from('asset_parts').select('*', { count: 'exact', head: true }),
          supabase.from('transactions').select('transaction_type, received_quantity, issued_quantity, part_type, created_at').gte('created_at', startDate.toISOString()).lte('created_at', endDate.toISOString()),
        ]);

        if (spError || cpError || apError || transError) {
          console.error("Error fetching counts:", spError || cpError || apError || transError);
          return;
        }

        setSparePartsCount(spCount || 0);
        setConsumablePartsCount(cpCount || 0);
        setAssetPartsCount(apCount || 0);

        if (monthlyTransactions) {
            const receivedTotals = { spare_parts: 0, consumable_parts: 0, asset_parts: 0 };
            const issuedTotals = { spare_parts: 0, consumable_parts: 0, asset_parts: 0 };

            for(const t of monthlyTransactions) {
                if (t.part_type) {
                    if (t.transaction_type === TransactionType.Receive) {
                        receivedTotals[t.part_type as PartType] += t.received_quantity || 0;
                    } else if (t.transaction_type === TransactionType.Issue) {
                        issuedTotals[t.part_type as PartType] += t.issued_quantity || 0;
                    }
                }
            }
            setMonthlyReceived(receivedTotals);
            setMonthlyIssued(issuedTotals);

            // Prepare data for the bar chart
            const daysInMonth = eachDayOfInterval({ start: startDate, end: endDate });
            const chartData: MonthlySummaryData[] = daysInMonth.map(day => ({
                name: format(day, 'd'),
                received: 0,
                issued: 0
            }));

            monthlyTransactions.forEach(t => {
                const dayIndex = new Date(t.created_at).getDate() - 1;
                if(chartData[dayIndex]) {
                    if (t.transaction_type === TransactionType.Receive) {
                        chartData[dayIndex].received += t.received_quantity || 0;
                    } else if (t.transaction_type === TransactionType.Issue) {
                        chartData[dayIndex].issued += t.issued_quantity || 0;
                    }
                }
            });
            setMonthlySummaryData(chartData);
        }

      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
      } finally {
        setDashboardLoading(false);
      }
    };
    
    if (session) {
      fetchDashboardData();
    }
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Spare Parts</CardTitle>
              <Boxes className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{sparePartsCount.toLocaleString()}</div>
              )}
               <p className="text-xs text-muted-foreground">
                Total items in catalog
              </p>
               <div className="mt-4 flex space-x-4 text-sm">
                  <div className="flex items-center text-green-600">
                    <ArrowDown className="h-4 w-4 mr-1" />
                    <span>{monthlyReceived.spare_parts.toLocaleString()} Received</span>
                  </div>
                  <div className="flex items-center text-red-600">
                     <ArrowUp className="h-4 w-4 mr-1" />
                    <span>{monthlyIssued.spare_parts.toLocaleString()} Issued</span>
                  </div>
               </div>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Consumables</CardTitle>
               <FlaskConical className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{consumablePartsCount.toLocaleString()}</div>
              )}
               <p className="text-xs text-muted-foreground">
                 Total items in catalog
              </p>
               <div className="mt-4 flex space-x-4 text-sm">
                  <div className="flex items-center text-green-600">
                    <ArrowDown className="h-4 w-4 mr-1" />
                    <span>{monthlyReceived.consumable_parts.toLocaleString()} Received</span>
                  </div>
                  <div className="flex items-center text-red-600">
                     <ArrowUp className="h-4 w-4 mr-1" />
                    <span>{monthlyIssued.consumable_parts.toLocaleString()} Issued</span>
                  </div>
               </div>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Assets</CardTitle>
              <Archive className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
               {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{assetPartsCount.toLocaleString()}</div>
              )}
              <p className="text-xs text-muted-foreground">
                Total items in catalog
              </p>
               <div className="mt-4 flex space-x-4 text-sm">
                  <div className="flex items-center text-green-600">
                    <ArrowDown className="h-4 w-4 mr-1" />
                    <span>{monthlyReceived.asset_parts.toLocaleString()} Received</span>
                  </div>
                  <div className="flex items-center text-red-600">
                     <ArrowUp className="h-4 w-4 mr-1" />
                    <span>{monthlyIssued.asset_parts.toLocaleString()} Issued</span>
                  </div>
               </div>
            </CardContent>
          </Card>
        </div>
         <Card className="mt-8">
            <CardHeader>
              <CardTitle>Monthly Summary ({format(new Date(), 'MMMM yyyy')})</CardTitle>
              <CardDescription>Daily received vs. issued parts activity for the current month.</CardDescription>
            </CardHeader>
            <CardContent className="pl-2">
               {dashboardLoading ? (
                 <Skeleton className="h-[350px] w-full" />
               ) : (
                <ChartContainer config={{
                    received: { label: 'Received', color: 'hsl(var(--chart-2))' },
                    issued: { label: 'Issued', color: 'hsl(var(--chart-5))' },
                }} className="h-[350px] w-full">
                    <BarChart data={monthlySummaryData} accessibilityLayer>
                        <XAxis
                            dataKey="name"
                            stroke="#888888"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                        />
                        <YAxis
                            stroke="#888888"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(value) => `${value}`}
                        />
                        <ChartTooltip
                            cursor={false}
                            content={<ChartTooltipContent indicator="dot" />}
                        />
                        <Bar dataKey="received" fill="var(--color-received)" radius={4} />
                        <Bar dataKey="issued" fill="var(--color-issued)" radius={4} />
                    </BarChart>
                </ChartContainer>
               )}
            </CardContent>
          </Card>
      </div>
    </AppLayout>
  );
}
