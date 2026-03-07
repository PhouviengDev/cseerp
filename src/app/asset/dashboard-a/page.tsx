
'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Undo2,
  CalendarClock,
  ShieldAlert,
  Bell,
  ChevronRight,
  RefreshCw,
  Cpu,
  Package,
  Calendar as CalendarIcon,
  Activity,
  ArrowUpRight,
  ShieldCheck,
  TrendingUp,
  KeyRound,
  DollarSign,
  ArrowDownLeft,
  ChevronDown
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { startOfToday, format, isSameDay, subDays, addDays } from 'date-fns';
import { cn } from '@/lib/utils';
import { Calendar } from '@/components/ui/calendar';

// Mock trend data for the line chart
const trendData = [
  { name: 'May 01', value: 45, value2: 30 },
  { name: 'May 02', value: 52, value2: 40 },
  { name: 'May 03', value: 48, value2: 35 },
  { name: 'May 04', value: 61, value2: 45 },
  { name: 'May 05', value: 55, value2: 42 },
  { name: 'May 06', value: 67, value2: 50 },
  { name: 'May 07', value: 70, value2: 55 },
];

const acquisitionData = [
  { name: 'Mar 1 - 7', value: 2400 },
  { name: 'Mar 8 - 14', value: 3200 },
  { name: 'Mar 15 - 21', value: 2800 },
  { name: 'Mar 22 - 28', value: 3500 },
  { name: 'Mar 30', value: 4200 },
];

export default function AssetDashboardPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  
  const router = useRouter();
  const { toast } = useToast();

  const fetchDashboardData = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const [assetsRes, licensesRes, transactionsRes] = await Promise.all([
        supabase.from('asset_parts').select('*, groups(*, categories(*))'),
        supabase.from('licenses').select('*'),
        supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(5),
      ]);

      if (assetsRes.error) throw assetsRes.error;
      if (licensesRes.error) throw licensesRes.error;
      if (transactionsRes.error) throw transactionsRes.error;

      const assets = assetsRes.data || [];
      const totalValue = assets.reduce((acc, a) => acc + (a.purchase_value || 0), 0);
      const netValue = assets.reduce((acc, a) => acc + (a.equivalent_in_usd || 0), 0);

      setDashboardData({
        totalAssets: assets.length,
        totalValue,
        netValue,
        recentPurchases: 8658, // Mocked for UI match
        recentActivity: transactionsRes.data || [],
      });

    } catch (error) {
      toast({ title: "Error fetching dashboard data", description: (error as Error).message, variant: "destructive" });
    } finally {
      setDashboardLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const getSession = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
        return;
      }
      setLoading(false);
      fetchDashboardData();
    };
    getSession();
  }, [router, fetchDashboardData]);

  const KPICard = ({ icon: Icon, title, value, color, sublabel }: { icon: LucideIcon, title: string, value: string | number, color: string, sublabel: string }) => (
    <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
      <CardContent className="p-8 flex flex-col items-center text-center space-y-6">
        <div className="relative size-20 flex items-center justify-center">
          {/* Circular Ring SVG */}
          <svg className="absolute inset-0 size-full -rotate-90">
            <circle cx="40" cy="40" r="36" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-100" />
            <circle cx="40" cy="40" r="36" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="226" strokeDashoffset="60" className={cn("transition-all duration-1000", color)} strokeLinecap="round" />
          </svg>
          <div className={cn("size-12 rounded-full flex items-center justify-center bg-white shadow-lg z-10", color.replace('stroke-', 'text-'))}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
        <div className="space-y-1">
          <h3 className="text-3xl font-bold text-slate-900 tracking-tight">{value}</h3>
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{sublabel}</p>
        </div>
      </CardContent>
    </Card>
  );

  if (loading || !session) return <AppLayout session={session}><div className="p-8"><Skeleton className="h-96 w-full rounded-[2.5rem]" /></div></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-10 space-y-10 bg-[#F8FAFC] min-h-full">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-serif font-bold text-slate-900 tracking-tight">Dashboard</h1>
            <p className="text-slate-400 text-sm font-medium">Dashboard & statistics</p>
          </div>
          <Button variant="outline" className="bg-white rounded-xl shadow-sm h-11 px-5 border-slate-200 font-bold text-xs uppercase tracking-widest text-slate-600" onClick={fetchDashboardData}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <KPICard 
            icon={Activity} 
            title="Total Assets" 
            value={dashboardData?.totalAssets || 0} 
            color="stroke-primary" 
            sublabel="Number of Assets" 
          />
          <KPICard 
            icon={DollarSign} 
            title="Total Value" 
            value={`$${(dashboardData?.totalValue || 0).toLocaleString()}`} 
            color="stroke-orange-500" 
            sublabel="Value of Assets" 
          />
          <KPICard 
            icon={TrendingUp} 
            title="Net Value" 
            value={`$${(dashboardData?.netValue || 0).toLocaleString()}`} 
            color="stroke-purple-500" 
            sublabel="Net Assets Value" 
          />
          <KPICard 
            icon={ShieldCheck} 
            title="Purchases" 
            value={`$${(dashboardData?.recentPurchases || 0).toLocaleString()}`} 
            color="stroke-green-500" 
            sublabel="Purchases in Fiscal Year" 
          />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          <Card className="rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden p-8 space-y-8">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">Asset value</h3>
              <div className="flex items-center gap-2">
                <Select defaultValue="month">
                  <SelectTrigger className="h-8 border-none bg-slate-50 font-bold text-[10px] uppercase tracking-widest w-[100px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="month" className="text-xs">Month</SelectItem>
                    <SelectItem value="year" className="text-xs">Year</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="ghost" size="icon" className="h-8 w-8"><ArrowUpRight className="h-4 w-4 text-slate-400" /></Button>
              </div>
            </div>
            
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fontWeight: 600, fill: '#94A3B8' }} 
                    dy={15}
                  />
                  <YAxis hide />
                  <Tooltip 
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke="#3B82F6" 
                    strokeWidth={3} 
                    dot={{ r: 4, fill: '#3B82F6', strokeWidth: 2, stroke: '#fff' }} 
                    activeDot={{ r: 6, strokeWidth: 0 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="value2" 
                    stroke="#10B981" 
                    strokeWidth={3} 
                    dot={{ r: 4, fill: '#10B981', strokeWidth: 2, stroke: '#fff' }} 
                    activeDot={{ r: 6, strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="flex justify-center gap-2">
              {['1d', '1w', '1m', '3m', '1y', 'all'].map(period => (
                <Button key={period} variant={period === '1m' ? 'default' : 'ghost'} className={cn(
                  "h-8 px-4 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all",
                  period === '1m' ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-slate-400 hover:bg-slate-50"
                )}>
                  {period}
                </Button>
              ))}
            </div>
          </Card>

          <Card className="rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden p-8 space-y-8">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">Monthly Spend</h3>
              <div className="flex items-center gap-2">
                <Select defaultValue="month">
                  <SelectTrigger className="h-8 border-none bg-slate-50 font-bold text-[10px] uppercase tracking-widest w-[100px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="month" className="text-xs">Month</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="ghost" size="icon" className="h-8 w-8"><ArrowUpRight className="h-4 w-4 text-slate-400" /></Button>
              </div>
            </div>

            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={acquisitionData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fontWeight: 600, fill: '#94A3B8' }} 
                    dy={15}
                  />
                  <YAxis hide />
                  <Tooltip 
                    cursor={{ fill: '#F8FAFC' }}
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="value" fill="#3B82F6" radius={[10, 10, 0, 0]} barSize={40}>
                    {acquisitionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === 4 ? '#3B82F6' : '#E2E8F0'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Bottom Row - Feeds & Alerts */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
          {/* Feeds Table */}
          <Card className="xl:col-span-2 rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden flex flex-col">
            <CardHeader className="p-8 pb-4">
              <div className="flex justify-between items-center">
                <CardTitle className="text-xl font-bold text-slate-900">Feeds</CardTitle>
                <div className="flex gap-2">
                  <Badge className="bg-primary text-white hover:bg-primary border-none px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-lg shadow-primary/20 cursor-pointer">Asset Check out</Badge>
                  <Badge variant="outline" className="text-slate-400 border-slate-100 hover:bg-slate-50 px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest cursor-pointer transition-all">Asset under Repair</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <Table>
                <TableHeader className="bg-transparent">
                  <TableRow className="hover:bg-transparent border-none">
                    <TableHead className="px-8 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 h-14">Asset tag ID</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Description</TableHead>
                    <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Due Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dashboardLoading ? (
                    [...Array(5)].map((_, i) => (
                      <TableRow key={i} className="h-16 border-none"><TableCell colSpan={3} className="px-8"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                    ))
                  ) : dashboardData?.recentActivity?.length > 0 ? (
                    dashboardData.recentActivity.map((log: any, index: number) => (
                      <TableRow key={index} className="group hover:bg-slate-50/50 transition-colors border-none h-16">
                        <TableCell className="px-8 font-mono text-[11px] font-bold text-slate-400 group-hover:text-primary transition-colors">
                          {log.item_code || 'A014'}
                        </TableCell>
                        <TableCell className="text-sm font-semibold text-slate-600">
                          {log.item_name || 'Table Computer'}
                        </TableCell>
                        <TableCell className="text-right pr-8">
                          <span className="text-xs font-bold text-slate-300 italic">
                            {log.issue_date ? format(new Date(log.issue_date), 'MMM d, yyyy') : 'No Due Date'}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow className="border-none"><TableCell colSpan={3} className="h-40 text-center text-slate-300 italic font-medium">No recent activity detected.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Alerts Calendar */}
          <Card className="rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden flex flex-col">
            <CardHeader className="p-8 pb-4">
              <div className="flex justify-between items-center">
                <CardTitle className="text-xl font-bold text-slate-900">Alerts</CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">May- Apr 2021</span>
                  <Select defaultValue="month">
                    <SelectTrigger className="h-8 border-none bg-slate-50 font-bold text-[10px] uppercase tracking-widest w-[100px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="month" className="text-xs">Month</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 pt-4 space-y-8 flex-1">
              <div className="bg-slate-50/50 rounded-[2rem] p-4 border border-slate-100/50 shadow-inner">
                {/* Visual Placeholder for the Styled Calendar in image */}
                <div className="grid grid-cols-7 gap-1 text-center mb-2">
                  {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(d => (
                    <span key={d} className="text-[8px] font-bold text-slate-400 tracking-tighter">{d}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: 31 }, (_, i) => i + 1).map(day => {
                    let alertType = '';
                    if (day === 5 || day === 22) alertType = 'bg-purple-500 text-white shadow-md shadow-purple-500/20';
                    if (day === 11 || day === 26) alertType = 'bg-green-500 text-white shadow-md shadow-green-500/20';
                    if (day === 31) alertType = 'bg-orange-500 text-white shadow-md shadow-orange-500/20';
                    if (day === 4) alertType = 'bg-primary text-white shadow-md shadow-primary/20';

                    return (
                      <div key={day} className={cn(
                        "aspect-square flex items-center justify-center text-[10px] font-bold rounded-lg transition-all",
                        alertType || "text-slate-600 hover:bg-white hover:shadow-sm cursor-pointer"
                      )}>
                        {day}
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <div className="flex items-center gap-2">
                  <div className="size-2 rounded-full bg-primary" />
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Assets Past Due</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="size-2 rounded-full bg-purple-500" />
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Maintenance Due</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="size-2 rounded-full bg-orange-500" />
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Warranty Expiring</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="size-2 rounded-full bg-green-500" />
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Safety Check</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
