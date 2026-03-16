'use client';

import { useEffect, useState, useRef, useMemo } from 'react';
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
import { 
  Archive, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Calendar as CalendarIcon,
  ChevronRight,
  History,
  Activity,
  ShieldAlert,
  Package,
  Layers,
  Banknote,
  Search,
  CheckCircle2,
  Clock,
  MapPin,
  ArrowRight,
  Loader2,
  FlaskConical,
  Boxes
} from 'lucide-react';
import { startOfMonth, endOfMonth, eachDayOfInterval, format, isToday } from 'date-fns';
import { TransactionType } from '@/types';
import type { Location, PartType, Transaction } from '@/types';
import { Bar, BarChart, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Bar as RechartsBar } from 'recharts';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import type { DateRange } from 'react-day-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';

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
  const [lowStockCount, setLowStockCount] = useState(0);
  const [lowStockItems, setLowStockItems] = useState<any[]>([]);

  const [monthlyReceived, setMonthlyReceived] = useState({ spare_parts: 0, inventory_parts: 0, asset_parts: 0 });
  const [monthlyIssued, setMonthlyIssued] = useState({ spare_parts: 0, inventory_parts: 0, asset_parts: 0 });
  const [monthlySummaryData, setMonthlySummaryData] = useState<MonthlySummaryData[]>([]);
  const [recentActivity, setRecentActivity] = useState<Transaction[]>([]);
  
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const [locationFilter, setLocationFilter] = useState('all');

  const router = useRouter();
  const sessionRef = useRef<AuthSession | null>(null);

  useEffect(() => {
    setDateRange({
      from: startOfMonth(new Date()),
      to: endOfMonth(new Date()),
    });

    let cancelled = false;
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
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

        // 1. Fetch current catalog states
        let spQuery = supabase.from('spare_parts').select('*, uom(name)');
        let ipQuery = supabase.from('inventory_parts').select('*, uom(name)');
        let apQuery = supabase.from('asset_parts').select('id', { count: 'exact', head: true });
        
        if (locationFilter !== 'all') {
            spQuery = spQuery.eq('location_id', locationFilter);
            ipQuery = ipQuery.eq('location_id', locationFilter);
            apQuery = apQuery.eq('location_id', locationFilter);
        }

        // 2. Fetch ALL transactions to calculate accurate on-hand balances for inventory
        let allTransQuery = supabase.from('transactions').select('*');
        if (locationFilter !== 'all') {
            allTransQuery = allTransQuery.eq('location_id', locationFilter);
        }

        const [
          { data: spData },
          { data: ipData },
          { count: apCount },
          { data: allTransactions },
          { data: locationsData },
          { data: projectsData }
        ] = await Promise.all([
          spQuery,
          ipQuery,
          apQuery,
          allTransQuery,
          supabase.from('locations').select('*').order('name', { ascending: true }),
          supabase.from('projects').select('*').order('name', { ascending: true })
        ]);

        const transMap = new Map<string, { received: number, issued: number }>();
        (allTransactions || []).forEach(t => {
            const key = `${t.part_type}_${String(t.item_code).trim()}_${t.location_id || ''}`;
            const current = transMap.get(key) || { received: 0, issued: 0 };
            if (t.transaction_type === 'Receive') current.received += (t.received_quantity || 0);
            else if (t.transaction_type === 'Issue') current.issued += (t.issued_quantity || 0);
            transMap.set(key, current);
        });

        // Calculate accurate remaining quantities for Spare Parts
        const spWithStock = (spData || []).map(p => {
            const key = `spare_parts_${String(p.item_code).trim()}_${p.location_id || ''}`;
            const aggs = transMap.get(key) || { received: 0, issued: 0 };
            const remaining = (p.opening_balance_quantity || 0) + aggs.received - aggs.issued;
            return { ...p, remaining_quantity: remaining, registry: 'Spares' };
        });

        // Calculate accurate remaining quantities for Bulk Inventory
        const ipWithStock = (ipData || []).map(p => {
            const key = `inventory_parts_${String(p.item_code).trim()}_${p.location_id || ''}`;
            const aggs = transMap.get(key) || { received: 0, issued: 0 };
            const remaining = (p.opening_balance_quantity || 0) + aggs.received - aggs.issued;
            return { ...p, remaining_quantity: remaining, registry: 'Inventory' };
        });

        setSparePartsCount(spWithStock.length);
        setInventoryPartsCount(ipWithStock.reduce((acc, p) => acc + p.remaining_quantity, 0));
        setAssetPartsCount(apCount || 0);
        setAllLocations(locationsData || []);

        // Filter activities for the selected date range
        const periodTransactions = (allTransactions || []).filter(t => {
            const d = new Date(t.created_at);
            return d >= startDate && d <= endDate;
        });
        setRecentActivity(periodTransactions.slice(0, 5) as any);

        // Calculate critical stock thresholds using accurate remaining values
        const lowStock = [
            ...spWithStock.filter(p => (p.minimum_quantity || 0) > 0 && p.remaining_quantity < (p.minimum_quantity || 0)),
            ...ipWithStock.filter(p => (p.minimum_quantity || 0) > 0 && p.remaining_quantity < (p.minimum_quantity || 0))
        ].sort((a, b) => (a.remaining_quantity || 0) - (b.remaining_quantity || 0));

        setLowStockCount(lowStock.length);
        setLowStockItems(lowStock.slice(0, 10));

        // Period Summary Data
        const receivedTotals = { spare_parts: 0, inventory_parts: 0, asset_parts: 0 };
        const issuedTotals = { spare_parts: 0, inventory_parts: 0, asset_parts: 0 };
        const daysInInterval = eachDayOfInterval({ start: startDate, end: endDate });
        const chartData: MonthlySummaryData[] = daysInInterval.map(day => ({
            name: format(day, 'd'),
            received: 0,
            issued: 0
        }));

        periodTransactions.forEach(t => {
            if (t.part_type && t.part_type in receivedTotals) {
                if (t.transaction_type === TransactionType.Receive) (receivedTotals as any)[t.part_type] += t.received_quantity || 0;
                else if (t.transaction_type === TransactionType.Issue) (issuedTotals as any)[t.part_type] += t.issued_quantity || 0;
            }

            const txDate = new Date(t.created_at);
            const dayIndex = daysInInterval.findIndex(d => 
                d.getDate() === txDate.getDate() && 
                d.getMonth() === txDate.getMonth() && 
                d.getFullYear() === txDate.getFullYear()
            );

            if(dayIndex > -1 && chartData[dayIndex]) {
                if (t.transaction_type === TransactionType.Receive) chartData[dayIndex].received += t.received_quantity || 0;
                else if (t.transaction_type === TransactionType.Issue) chartData[dayIndex].issued += t.issued_quantity || 0;
            }
        });
        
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

  const totalReceivedCount = useMemo(() => {
    return monthlyReceived.inventory_parts + monthlyReceived.spare_parts;
  }, [monthlyReceived]);

  const totalIssuedCount = useMemo(() => {
    return monthlyIssued.inventory_parts + monthlyIssued.spare_parts;
  }, [monthlyIssued]);

  const StatCard = ({ icon: Icon, label, value, sublabel, color, trend, href }: { icon: any, label: string, value: string | number, sublabel: string, color: string, trend?: number, href?: string }) => {
    const cardContent = (
      <CardContent className="p-1 px-3 flex items-center gap-3 h-full">
        <div className={cn("relative size-9 flex items-center justify-center shrink-0")}>
          <Icon className={cn("absolute inset-0 size-full opacity-5 transition-transform group-hover:scale-110 duration-500", color.replace('bg-', 'text-'))} />
          <div className={cn("size-6 rounded-full flex items-center justify-center bg-white shadow-md z-10", color.replace('bg-', 'text-'))}>
            <Icon className="h-3 w-3" />
          </div>
        </div>
        <div className="space-y-0.5 min-w-0 flex-1">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate">{label}</p>
            {trend !== undefined && (
              <span className={cn("text-[8px] font-bold px-1.5 py-0.5 rounded-full", trend >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive")}>
                {trend > 0 ? '+' : ''}{trend}%
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-lg font-bold text-slate-900 leading-tight">{value}</h3>
            <span className="text-[8px] font-bold text-slate-300 uppercase tracking-tighter truncate">{sublabel}</span>
          </div>
        </div>
      </CardContent>
    );

    return (
      <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
        {href ? (
          <Link href={href} className="block h-full cursor-pointer">
            {cardContent}
          </Link>
        ) : (
          cardContent
        )}
      </Card>
    );
  };

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-3 bg-[#F8FAFC] min-h-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">
              <span>Analytics</span>
              <ChevronRight className="h-3 w-3" />
              <span className="text-primary">Inventory Hub</span>
            </div>
            <h1 className="text-2xl font-serif font-bold text-slate-900 tracking-tight">System Overview</h1>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
          <StatCard 
            icon={ArrowDownLeft} 
            label="Inventory Received" 
            value={totalReceivedCount.toLocaleString()} 
            sublabel="Bulk inbound units" 
            color="bg-success" 
            href="/receive"
          />
          <StatCard 
            icon={FlaskConical} 
            label="Bulk Inventory" 
            value={inventoryPartsCount.toLocaleString()} 
            sublabel="Total Volume" 
            color="bg-success" 
            trend={5}
            href="/inventory"
          />
          <StatCard 
            icon={ArrowUpRight} 
            label="Inventory Issued" 
            value={totalIssuedCount.toLocaleString()} 
            sublabel="Bulk outbound units" 
            color="bg-amber-500" 
            href="/issue"
          />
          <StatCard 
            icon={ShieldAlert} 
            label="Stock Alerts" 
            value={lowStockCount} 
            sublabel="Below Minimum" 
            color="bg-amber-50" 
            trend={-2}
            href="/inventory"
          />
        </div>

        <div className="flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
            <div className="flex flex-wrap items-center gap-2 flex-1 w-full px-1">
                <div className="flex items-center bg-white rounded-xl px-3 h-10 border-none shadow-sm gap-2 min-w-[180px] flex-1 sm:flex-none">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <Select value={locationFilter} onValueChange={setLocationFilter}>
                        <SelectTrigger className="border-none shadow-none focus:ring-0 p-0 h-auto w-full text-[10px] font-bold uppercase tracking-widest text-slate-600">
                            <SelectValue placeholder="All Sites" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-none shadow-2xl">
                            <SelectItem value="all" className="text-xs">Global Inventory</SelectItem>
                            {allLocations.map(loc => <SelectItem key={loc.id} value={loc.id}> {loc.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>

                <Popover>
                    <PopoverTrigger asChild>
                        <Button variant="outline" className="h-10 px-4 rounded-xl bg-white border-none shadow-sm flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-600 flex-1 sm:flex-none">
                            <CalendarIcon className="h-3.5 w-3.5 text-primary" />
                            {dateRange?.from ? (
                                dateRange.to ? `${format(dateRange.from, "MMM d")} - ${format(dateRange.to, "MMM d, y")}` : format(dateRange.from, "MMM d, y")
                            ) : "Reporting Period"}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-[2rem] overflow-hidden" align="start">
                        <Calendar mode="range" selected={dateRange} onSelect={setDateRange} initialFocus numberOfMonths={2} />
                    </PopoverContent>
                </Popover>

                <Button variant="ghost" size="sm" onClick={() => router.push('/inventory')} className="h-10 px-4 rounded-xl text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/5 ml-auto">
                    Inventory <ArrowRight className="ml-2 h-3.5 w-3.5" />
                </Button>
            </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-1.5">
          <Card className="lg:col-span-2 rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden flex flex-col">
            <CardHeader className="bg-slate-50/50 p-8 border-b border-slate-100 flex flex-row items-center justify-between">
              <div className="space-y-1">
                <CardTitle className="text-xl font-bold text-slate-900 tracking-tight">Stock Movement Analytics</CardTitle>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Inventory Velocity • {locationFilter === 'all' ? 'Global' : 'Site-specific'}</p>
              </div>
              <div className="flex gap-2">
                <Badge variant="outline" className="bg-success/5 text-success border-none text-[9px] font-bold uppercase tracking-widest px-2.5 py-1">Stock In</Badge>
                <Badge variant="outline" className="bg-destructive/5 text-destructive border-none text-[9px] font-bold uppercase tracking-widest px-2.5 py-1">Stock Out</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-8 flex-1">
              <div className="h-[320px] w-full">
                {dashboardLoading ? (
                  <div className="h-full w-full flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary/20" /></div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlySummaryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                      <XAxis 
                        dataKey="name" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 10, fontWeight: 600, fill: '#94A3B8' }} 
                        dy={10}
                      />
                      <YAxis 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 10, fontWeight: 600, fill: '#94A3B8' }} 
                      />
                      <Tooltip 
                        cursor={{ fill: '#F8FAFC' }}
                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      />
                      <RechartsBar dataKey="received" name="Stock In" fill="#10B981" radius={[4, 4, 0, 0]} barSize={8} />
                      <RechartsBar dataKey="issued" name="Stock Out" fill="#EF4444" radius={[4, 4, 0, 0]} barSize={8} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
              <CardHeader className="bg-slate-900 py-6 px-8 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl -mr-16 -mt-16" />
                <div className="relative z-10 flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-white/5 backdrop-blur-md flex items-center justify-center border border-white/10 shadow-inner">
                    <Activity className="h-5 w-5 text-primary" />
                  </div>
                  <div className="space-y-0.5">
                    <CardTitle className="text-lg font-bold text-white tracking-tight">Live Activity</CardTitle>
                    <p className="text-[9px] font-bold text-white/40 uppercase tracking-widest">Latest transactions</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[380px]">
                  {recentActivity.length > 0 ? (
                    recentActivity.map((tx, i) => (
                      <div key={tx.id} className="flex items-center justify-between p-5 border-b border-slate-50 last:border-0 group hover:bg-slate-50 transition-all duration-300">
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "size-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm",
                            tx.transaction_type === 'Receive' ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                          )}>
                            {tx.transaction_type === 'Receive' ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
                          </div>
                          <div className="space-y-0.5">
                            <p className="text-xs font-bold text-slate-900 group-hover:text-primary transition-colors truncate max-w-[120px]">{tx.item_name}</p>
                            <p className="text-[10px] text-slate-400 font-medium">Qty: {tx.received_quantity || tx.issued_quantity}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold text-slate-900">{format(new Date(tx.created_at), 'HH:mm')}</p>
                          <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">{format(new Date(tx.created_at), 'MMM d')}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full p-8 text-center space-y-3">
                      <div className="size-16 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-200"><History className="h-8 w-8" /></div>
                      <p className="text-xs text-slate-400 font-medium italic">System normalized. No recent activity.</p>
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pb-12">
          <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
            <CardHeader className="p-8 pb-4 flex flex-row items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="size-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shadow-inner"><ShieldAlert className="h-4 w-4" /></div>
                <CardTitle className="text-base font-bold text-slate-900">Critical Stock Thresholds</CardTitle>
              </div>
              <Link href="/inventory" className="text-[10px] font-bold text-primary uppercase tracking-widest hover:bg-primary/5 px-3 py-1 rounded-lg transition-colors">
                View All
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-transparent">
                    <TableRow className="hover:bg-transparent border-none">
                      <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400 h-12">Identity</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Remaining</TableHead>
                      <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Context</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lowStockItems.length > 0 ? (
                      lowStockItems.map((item, i) => (
                        <TableRow key={`${item.id}-${i}`} className="group hover:bg-slate-50 transition-colors border-none h-16">
                          <TableCell className="px-8">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-xs font-bold text-slate-700">{item.item_name}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {item.item_code}</span>
                                <Badge variant="outline" className="text-[8px] h-4 px-1 border-slate-100 text-slate-400">{item.registry}</Badge>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex flex-col">
                                <span className="font-mono font-bold text-xs text-slate-900">{item.remaining_quantity || 0}</span>
                                <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{item.uom?.name || 'Units'}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right pr-8">
                            <Badge className="bg-amber-50 text-amber-600 border-none text-[8px] font-bold uppercase px-2 py-0.5">
                              Below {item.minimum_quantity}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow className="border-none">
                        <TableCell colSpan={3} className="h-32 text-center text-xs text-slate-400 italic">
                          All technical stock levels within normalized range.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
            <CardHeader className="p-8 pb-4 flex flex-row items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="size-8 rounded-lg bg-primary/5 text-primary flex items-center justify-center shadow-inner"><Activity className="h-4 w-4" /></div>
                <CardTitle className="text-base font-bold text-slate-900">Recent Deployments</CardTitle>
              </div>
              <Link href="/issue" className="text-[10px] font-bold text-primary uppercase tracking-widest hover:bg-primary/5 px-3 py-1 rounded-lg transition-colors">
                History
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-transparent">
                    <TableRow className="hover:bg-transparent border-none">
                      <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400 h-12">Resource</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Recipient</TableHead>
                      <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentActivity.filter(tx => tx.transaction_type === 'Issue').length > 0 ? (
                      recentActivity.filter(tx => tx.transaction_type === 'Issue').map((tx, i) => (
                        <TableRow key={tx.id} className="group hover:bg-slate-50 transition-colors border-none h-16">
                          <TableCell className="px-8 font-bold text-xs text-slate-700">{tx.item_name}</TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-2">
                              <div className="size-5 rounded-full bg-slate-100 flex items-center justify-center text-[8px] font-bold text-slate-500 uppercase">
                                {tx.requested_by?.substring(0,1)}
                              </div>
                              <span className="text-xs font-medium text-slate-600">{tx.requested_by}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right pr-8 text-[10px] font-bold uppercase text-center">{format(new Date(tx.created_at), 'dd MMM')}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow className="border-none">
                        <TableCell colSpan={3} className="h-32 text-center text-xs text-slate-400 italic">
                          No recent field issuances recorded.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}