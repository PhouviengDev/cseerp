
'use client';

import { useEffect, useState, useRef } from 'react';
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
import { Boxes, FlaskConical, Archive, ArrowDown, ArrowUp, Calendar as CalendarIcon } from 'lucide-react';
import { startOfMonth, endOfMonth, eachDayOfInterval, format, subDays } from 'date-fns';
import { TransactionType, PartType } from '@/types';
import type { Location } from '@/types';
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';
import { ChartTooltip, ChartTooltipContent, ChartContainer } from '@/components/ui/chart';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import type { DateRange } from 'react-day-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';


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
  const [inventoryPartsCount, setInventoryPartsCount] = useState(0);
  const [assetPartsCount, setAssetPartsCount] = useState(0);

  const [monthlyReceived, setMonthlyReceived] = useState({ spare_parts: 0, inventory_parts: 0, asset_parts: 0 });
  const [monthlyIssued, setMonthlyIssued] = useState({ spare_parts: 0, inventory_parts: 0, asset_parts: 0 });
  const [monthlySummaryData, setMonthlySummaryData] = useState<MonthlySummaryData[]>([]);
  
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);

  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const [locationFilter, setLocationFilter] = useState('all');

  const router = useRouter();
  const sessionRef = useRef<AuthSession | null>(null);

  useEffect(() => {
    // Set default date range on client only to avoid hydration mismatch
    setDateRange({
      from: startOfMonth(new Date()),
      to: endOfMonth(new Date()),
    });

    let cancelled = false;
    const getSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (cancelled) return;
      sessionRef.current = session;
      setSession(session);
      if (!session) {
        router.push('/login');
      }
      setLoading(false);
    };

    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        if (cancelled) return;
        if (sessionRef.current?.user?.id === newSession?.user?.id) return;
        sessionRef.current = newSession;
        setSession(newSession);
        if (!session) {
          router.push('/login');
        }
      }
    );

    return () => {
      cancelled = true;
      authListener?.subscription.unsubscribe();
    };
  }, [router]);
  
  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!session || !dateRange?.from || !dateRange?.to) return;
      
      setDashboardLoading(true);

      try {
        const startDate = dateRange.from;
        const endDate = dateRange.to;

        // Base queries
        let spQuery = supabase.from('spare_parts').select('*', { count: 'exact', head: true });
        let ipQuery = supabase.from('inventory_parts').select('*', { count: 'exact', head: true });
        let apQuery = supabase.from('asset_parts').select('*', { count: 'exact', head: true });
        let transQuery = supabase.from('transactions').select('transaction_type, received_quantity, issued_quantity, part_type, created_at').gte('created_at', startDate.toISOString()).lte('created_at', endDate.toISOString());

        // Apply location filter if not 'all'
        if (locationFilter !== 'all') {
            spQuery = spQuery.eq('location_id', locationFilter);
            ipQuery = ipQuery.eq('location_id', locationFilter);
            apQuery = apQuery.eq('location_id', locationFilter);
            transQuery = transQuery.eq('location_id', locationFilter);
        }

        const [
          { count: spCount, error: spError },
          { count: ipCount, error: ipError },
          { count: apCount, error: apError },
          { data: monthlyTransactions, error: transError },
          { data: locationsData, error: locError }
        ] = await Promise.all([
          spQuery,
          ipQuery,
          apQuery,
          transQuery,
          supabase.from('locations').select('*').order('name', { ascending: true }) // Fetch locations
        ]);

        if (spError || ipError || apError || transError || locError) {
          console.error("Error fetching data:", { spError, ipError, apError, transError, locError });
          return;
        }

        setSparePartsCount(spCount || 0);
        setInventoryPartsCount(ipCount || 0);
        setAssetPartsCount(apCount || 0);
        setAllLocations(locationsData || []);

        const receivedTotals = { spare_parts: 0, inventory_parts: 0, asset_parts: 0 };
        const issuedTotals = { spare_parts: 0, inventory_parts: 0, asset_parts: 0 };
        const daysInInterval = eachDayOfInterval({ start: startDate, end: endDate });
        const chartData: MonthlySummaryData[] = daysInInterval.map(day => ({
            name: format(day, 'd'),
            received: 0,
            issued: 0
        }));

        if (monthlyTransactions && monthlyTransactions.length > 0) {
            for(const t of monthlyTransactions) {
                if (t.part_type) {
                    if (t.transaction_type === TransactionType.Receive) {
                        (receivedTotals as any)[t.part_type as PartType] += t.received_quantity || 0;
                    } else if (t.transaction_type === TransactionType.Issue) {
                        (issuedTotals as any)[t.part_type as PartType] += t.issued_quantity || 0;
                    }
                }

                const dayOfMonth = new Date(t.created_at).getDate();
                const dayIndex = daysInInterval.findIndex(d => new Date(d).getDate() === dayOfMonth);

                if(dayIndex > -1 && chartData[dayIndex]) {
                    if (t.transaction_type === TransactionType.Receive) {
                        chartData[dayIndex].received += t.received_quantity || 0;
                    } else if (t.transaction_type === TransactionType.Issue) {
                        chartData[dayIndex].issued += t.issued_quantity || 0;
                    }
                }
            }
        }
        
        setMonthlyReceived(receivedTotals);
        setMonthlyIssued(issuedTotals);
        setMonthlySummaryData(chartData);

      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
      } finally {
        setDashboardLoading(false);
      }
    };
    
    if (session) {
      fetchDashboardData();
    }
  }, [session, dateRange, locationFilter]);


  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <div className="p-6 md:p-8">
          <h1 className="text-3xl font-bold mb-6">Dashboard</h1>
           <div className="space-y-6">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
        </div>
      </AppLayout>
    );
  }

  const getChartTitle = () => {
    if (dateRange?.from && dateRange?.to) {
      if (format(dateRange.from, 'yyyy-MM-dd') === format(dateRange.to, 'yyyy-MM-dd')) {
        return format(dateRange.from, 'MMMM d, yyyy');
      }
      return `${format(dateRange.from, 'LLL d')} - ${format(dateRange.to, 'LLL d, yyyy')}`;
    }
    return 'Summary';
  };

  return (
    <AppLayout session={session}>
      <div className="p-6 md:p-8">
        <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <div className="flex flex-wrap items-center gap-2">
                <div className="w-full sm:w-auto">
                    <Select value={locationFilter} onValueChange={setLocationFilter}>
                        <SelectTrigger className="w-full sm:w-[200px]">
                            <SelectValue placeholder="Filter by Location" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Locations</SelectItem>
                            {allLocations.map(loc => (
                                <SelectItem key={loc.id} value={loc.id}>
                                    {loc.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <Popover>
                    <PopoverTrigger asChild>
                    <Button
                        id="date"
                        variant={"outline"}
                        className={cn(
                        "w-full sm:w-[300px] justify-start text-left font-normal",
                        !dateRange && "text-muted-foreground"
                        )}
                    >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {dateRange?.from ? (
                        dateRange.to ? (
                            <>
                            {format(dateRange.from, "LLL dd, y")} -{" "}
                            {format(dateRange.to, "LLL dd, y")}
                            </>
                        ) : (
                            format(dateRange.from, "LLL dd, y")
                        )
                        ) : (
                        <span>Pick a date</span>
                        )}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                    <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={dateRange?.from}
                        selected={dateRange}
                        onSelect={setDateRange}
                        numberOfMonths={2}
                    />
                    </PopoverContent>
                </Popover>
            </div>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-base font-semibold">Spare Parts</CardTitle>
              <Boxes className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{sparePartsCount.toLocaleString()}</div>
              )}
               <p className="text-sm text-muted-foreground">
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
              <CardTitle className="text-base font-semibold">Inventories</CardTitle>
               <FlaskConical className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{inventoryPartsCount.toLocaleString()}</div>
              )}
               <p className="text-sm text-muted-foreground">
                 Total items in catalog
              </p>
               <div className="mt-4 flex space-x-4 text-sm">
                  <div className="flex items-center text-green-600">
                    <ArrowDown className="h-4 w-4 mr-1" />
                    <span>{monthlyReceived.inventory_parts.toLocaleString()} Received</span>
                  </div>
                  <div className="flex items-center text-red-600">
                     <ArrowUp className="h-4 w-4 mr-1" />
                    <span>{monthlyIssued.inventory_parts.toLocaleString()} Issued</span>
                  </div>
               </div>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-base font-semibold">Assets</CardTitle>
              <Archive className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
               {dashboardLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="text-2xl font-bold">{assetPartsCount.toLocaleString()}</div>
              )}
              <p className="text-sm text-muted-foreground">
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
              <CardTitle className="text-2xl font-semibold">Daily Summary ({getChartTitle()})</CardTitle>
              <CardDescription>Daily received vs. issued parts activity for the selected period.</CardDescription>
            </CardHeader>
            <CardContent className="pl-2">
               {dashboardLoading ? (
                 <Skeleton className="h-[350px] w-full" />
               ) : (
                <ChartContainer config={{
                    received: { label: 'Received', color: 'hsl(var(--chart-2))' },
                    issued: { label: 'Issued', color: 'hsl(var(--chart-4))' },
                }} className="h-[350px] w-full">
                    <BarChart data={monthlySummaryData} accessibilityLayer>
                        <XAxis
                            dataKey="name"
                            stroke="hsl(var(--muted-foreground))"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                        />
                        <YAxis
                            stroke="hsl(var(--muted-foreground))"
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
