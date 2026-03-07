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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  RefreshCw,
  Activity,
  ArrowUpRight,
  ShieldCheck,
  TrendingUp,
  DollarSign,
  ChevronRight,
  Plus,
  Minus,
  PieChart as PieChartIcon,
  BarChart3,
  LineChart as LineChartIcon
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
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
  Cell,
  LabelList,
  PieChart,
  Pie
} from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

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

const locationDistribution = [
  { name: 'Vientiane Capital', count: 42, top: 125, left: 35 },
  { name: 'Luang Prabang', count: 18, top: 75, left: 30 },
  { name: 'Savannakhet', count: 25, top: 215, left: 65 },
  { name: 'Champasak', count: 12, top: 310, left: 85 },
  { name: 'Bokeo', count: 8, top: 55, left: 15 },
  { name: 'Khammouane', count: 15, top: 185, left: 60 },
];

const CHART_COLORS = [
  '#3B82F6', // Blue
  '#10B981', // Green
  '#F59E0B', // Amber
  '#8B5CF6', // Violet
  '#EF4444', // Red
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#F97316', // Orange
];

export default function AssetDashboardPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [distributionType, setDistributionType] = useState<'value' | 'count'>('value');
  const [distChartType, setDistChartType] = useState<'bar' | 'pie' | 'line'>('bar');
  
  const router = useRouter();
  const { toast } = useToast();

  const fetchDashboardData = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const [assetsRes, transactionsRes] = await Promise.all([
        supabase.from('asset_parts').select('*, groups(*, categories(*))'),
        supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(5),
      ]);

      if (assetsRes.error) throw assetsRes.error;
      if (transactionsRes.error) throw transactionsRes.error;

      const assets = assetsRes.data || [];
      const totalValue = assets.reduce((acc, a) => acc + (a.purchase_value || 0), 0);
      const netValue = assets.reduce((acc, a) => acc + (a.equivalent_in_usd || 0), 0);

      // Group by category for the distribution chart
      const categoryMap = new Map<string, { value: number, count: number }>();
      assets.forEach(a => {
        const name = a.groups?.categories?.name || 'Other';
        const stats = categoryMap.get(name) || { value: 0, count: 0 };
        categoryMap.set(name, {
          value: stats.value + (a.equivalent_in_usd || 0),
          count: stats.count + 1
        });
      });
      const categoryData = Array.from(categoryMap.entries())
        .map(([name, stats]) => ({ name, ...stats }));

      setDashboardData({
        totalAssets: assets.length,
        totalValue,
        netValue,
        recentPurchases: 8658,
        recentActivity: transactionsRes.data || [],
        categoryData,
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

  const sortedCategoryData = useMemo(() => {
    if (!dashboardData?.categoryData) return [];
    return [...dashboardData.categoryData]
      .sort((a, b) => b[distributionType] - a[distributionType]);
  }, [dashboardData, distributionType]);

  const totalCurrentMetric = useMemo(() => {
    if (!dashboardData?.categoryData) return 0;
    return dashboardData.categoryData.reduce((acc: number, curr: any) => acc + curr[distributionType], 0);
  }, [dashboardData, distributionType]);

  const KPICard = ({ icon: Icon, value, color, sublabel }: { icon: LucideIcon, value: string | number, color: string, sublabel: string }) => (
    <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
      <CardContent className="p-8 flex flex-col items-center text-center space-y-6">
        <div className="relative size-20 flex items-center justify-center">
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
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
              <span>Analytics</span>
              <ChevronRight className="h-3 w-3" />
              <span className="text-primary">Intelligence Hub</span>
            </div>
            <h1 className="text-3xl font-serif font-bold text-slate-900 tracking-tight">Dashboard</h1>
            <p className="text-slate-400 text-sm font-medium">Infrastructure & Lifecycle Statistics</p>
          </div>
          <Button variant="outline" className="bg-white rounded-xl shadow-sm h-11 px-5 border-slate-200 font-bold text-xs uppercase tracking-widest text-slate-600" onClick={fetchDashboardData}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <KPICard 
            icon={Activity} 
            value={dashboardData?.totalAssets || 0} 
            color="stroke-primary" 
            sublabel="Number of Assets" 
          />
          <KPICard 
            icon={DollarSign} 
            value={`$${(dashboardData?.totalValue || 0).toLocaleString()}`} 
            color="stroke-orange-500" 
            sublabel="Value of Assets" 
          />
          <KPICard 
            icon={TrendingUp} 
            value={`$${(dashboardData?.netValue || 0).toLocaleString()}`} 
            color="stroke-purple-500" 
            sublabel="Net Book Value" 
          />
          <KPICard 
            icon={ShieldCheck} 
            value={`$${(dashboardData?.recentPurchases || 0).toLocaleString()}`} 
            color="stroke-green-500" 
            sublabel="Purchases in Fiscal Year" 
          />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
          {/* Asset Value Trend */}
          <Card className="rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden p-8 space-y-8">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">Asset Value</h3>
              <div className="flex items-center gap-2">
                <Select defaultValue="month">
                  <SelectTrigger className="h-8 border-none bg-slate-50 font-bold text-[10px] uppercase tracking-widest w-[100px] rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-2xl">
                    <SelectItem value="month" className="text-xs">Monthly</SelectItem>
                    <SelectItem value="year" className="text-xs">Yearly</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg"><ArrowUpRight className="h-4 w-4 text-slate-400" /></Button>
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

          {/* Category Distribution with View Toggle */}
          <Card className="rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden p-8 space-y-8">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">Category Distribution</h3>
              <div className="flex items-center gap-2">
                <Select value={distributionType} onValueChange={(v) => setDistributionType(v as 'value' | 'count')}>
                  <SelectTrigger className="h-8 border-none bg-slate-50 font-bold text-[10px] uppercase tracking-widest w-[140px] rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-2xl">
                    <SelectItem value="value" className="text-xs">By Value</SelectItem>
                    <SelectItem value="count" className="text-xs">By Count</SelectItem>
                  </SelectContent>
                </Select>
                
                <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl">
                  <Button 
                    variant={distChartType === 'bar' ? 'secondary' : 'ghost'} 
                    size="icon" 
                    className="h-7 w-7 rounded-lg"
                    onClick={() => setDistChartType('bar')}
                  >
                    <BarChart3 className={cn("h-3.5 w-3.5", distChartType === 'bar' ? "text-primary" : "text-slate-400")} />
                  </Button>
                  <Button 
                    variant={distChartType === 'pie' ? 'secondary' : 'ghost'} 
                    size="icon" 
                    className="h-7 w-7 rounded-lg"
                    onClick={() => setDistChartType('pie')}
                  >
                    <PieChartIcon className={cn("h-3.5 w-3.5", distChartType === 'pie' ? "text-primary" : "text-slate-400")} />
                  </Button>
                  <Button 
                    variant={distChartType === 'line' ? 'secondary' : 'ghost'} 
                    size="icon" 
                    className="h-7 w-7 rounded-lg"
                    onClick={() => setDistChartType('line')}
                  >
                    <LineChartIcon className={cn("h-3.5 w-3.5", distChartType === 'line' ? "text-primary" : "text-slate-400")} />
                  </Button>
                </div>
              </div>
            </div>

            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                {distChartType === 'bar' ? (
                  <BarChart data={sortedCategoryData} margin={{ top: 25 }}>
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
                      formatter={(value: number) => distributionType === 'value' ? `$${value.toLocaleString()}` : `${value} Assets`}
                    />
                    <Bar dataKey={distributionType} fill="#3B82F6" radius={[10, 10, 0, 0]} barSize={40}>
                      <LabelList 
                        dataKey={distributionType} 
                        position="top" 
                        fontSize={10} 
                        fontWeight={700} 
                        fill="#64748B"
                        formatter={(value: number) => distributionType === 'value' 
                          ? `$${(value / 1000).toFixed(1)}k` 
                          : value
                        }
                      />
                      {sortedCategoryData.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                ) : distChartType === 'pie' ? (
                  <PieChart>
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      formatter={(value: number) => distributionType === 'value' ? `$${value.toLocaleString()}` : `${value} Assets`}
                    />
                    <Pie
                      data={sortedCategoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey={distributionType}
                      stroke="none"
                    >
                      {sortedCategoryData.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                ) : (
                  <LineChart data={sortedCategoryData} margin={{ top: 25, right: 20, left: 20 }}>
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
                      formatter={(value: number) => distributionType === 'value' ? `$${value.toLocaleString()}` : `${value} Assets`}
                    />
                    <Line 
                      type="monotone" 
                      dataKey={distributionType} 
                      stroke="#3B82F6" 
                      strokeWidth={3} 
                      dot={{ r: 4, fill: '#3B82F6', strokeWidth: 2, stroke: '#fff' }} 
                      activeDot={{ r: 6, strokeWidth: 0 }}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Donut Chart Composition */}
          <Card className="rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden p-8 space-y-8">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">Composition</h3>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg"><PieChartIcon className="h-4 w-4 text-slate-400" /></Button>
              </div>
            </div>

            <div className="h-[280px] w-full relative flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip 
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    formatter={(value: number) => distributionType === 'value' ? `$${value.toLocaleString()}` : `${value} Assets`}
                  />
                  <Pie
                    data={sortedCategoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey={distributionType}
                    stroke="none"
                  >
                    {sortedCategoryData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              
              {/* Centered Summary Text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total</span>
                <span className="text-xl font-bold text-slate-900 leading-tight">
                  {distributionType === 'value' 
                    ? `$${(totalCurrentMetric / 1000).toFixed(1)}k` 
                    : totalCurrentMetric
                  }
                </span>
              </div>
            </div>

            {/* Custom Legend */}
            <ScrollArea className="h-20 w-full">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 px-2">
                {sortedCategoryData.map((entry: any, index: number) => (
                  <div key={entry.name} className="flex items-center gap-2">
                    <div className="size-2 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />
                    <span className="text-[10px] font-bold text-slate-500 truncate max-w-[100px]">{entry.name}</span>
                    <span className="text-[9px] font-medium text-slate-300 ml-auto">
                      {totalCurrentMetric > 0 ? ((entry[distributionType] / totalCurrentMetric) * 100).toFixed(0) : 0}%
                    </span>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </Card>
        </div>

        {/* Asset Locations Row */}
        <div className="grid grid-cols-1 gap-8">
          <Card className="rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden p-8 space-y-8">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">Asset locations</h3>
              <Button variant="ghost" className="text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-primary transition-colors">See all</Button>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div className="relative aspect-[1/2] max-h-[450px] mx-auto w-full flex items-center justify-center bg-slate-50/50 rounded-[2.5rem] p-10 border border-slate-100/50">
                <svg viewBox="0 0 120 350" className="h-full w-auto fill-slate-200 stroke-white stroke-[0.5] drop-shadow-sm">
                  <path d="M25,10 C35,12 40,15 45,15 C55,15 60,12 65,10 C75,15 80,20 75,35 C70,55 80,75 85,85 C90,100 85,115 80,120 C90,140 95,150 100,165 C105,180 115,200 110,220 C105,250 110,280 105,300 C100,320 90,335 80,340 C70,345 60,335 55,325 C50,310 45,290 50,270 C55,250 50,230 45,215 C40,200 30,180 30,165 C30,150 35,140 35,130 C30,120 25,110 25,100 C25,90 20,80 15,75 C10,65 15,50 20,40 C25,30 10,20 25,10 Z" />
                  
                  {locationDistribution.map((loc) => (
                    <g key={loc.name}>
                      <circle cx={loc.left} cy={loc.top} r="4" className="fill-primary/20" />
                      <circle cx={loc.left} cy={loc.top} r="1.5" className="fill-primary" />
                      <circle cx={loc.left} cy={loc.top} r="6" className="fill-none stroke-primary/20 stroke-[0.5] animate-ping" />
                    </g>
                  ))}
                </svg>
                
                <div className="absolute bottom-8 left-8 flex flex-col gap-1 bg-white rounded-xl shadow-xl border border-slate-100 p-1">
                  <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-slate-50 transition-colors"><Plus className="h-4 w-4 text-slate-600" /></Button>
                  <div className="h-px w-5 bg-slate-100 mx-auto" />
                  <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-slate-50 transition-colors"><Minus className="h-4 w-4 text-slate-600" /></Button>
                </div>
              </div>

              <div className="space-y-1">
                {locationDistribution.map((loc) => (
                  <div key={loc.name} className={cn(
                    "flex justify-between items-center py-5 border-b border-slate-50 last:border-0 group cursor-pointer",
                    "hover:bg-slate-50/80 px-6 -mx-6 rounded-2xl transition-all duration-300"
                  )}>
                    <div className="flex items-center gap-4">
                      <div className="size-2 rounded-full bg-slate-200 group-hover:bg-primary transition-colors" />
                      <span className="text-sm font-bold text-slate-600 group-hover:text-slate-900 transition-colors">{loc.name}</span>
                    </div>
                    <span className="text-sm font-bold text-slate-900 bg-slate-50 group-hover:bg-primary/10 px-3 py-1 rounded-lg transition-all">{loc.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>

        {/* Bottom Row - Feeds & Alerts */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
          <Card className="xl:col-span-2 rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden flex flex-col">
            <CardHeader className="p-8 pb-4">
              <div className="flex justify-between items-center">
                <CardTitle className="text-xl font-bold text-slate-900">Live Feeds</CardTitle>
                <div className="flex gap-2">
                  <Badge className="bg-primary text-white hover:bg-primary border-none px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-lg shadow-primary/20 cursor-pointer">Deployments</Badge>
                  <Badge variant="outline" className="text-slate-400 border-slate-100 hover:bg-slate-50 px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest cursor-pointer transition-all">Maintenance</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <Table>
                <TableHeader className="bg-transparent">
                  <TableRow className="hover:bg-transparent border-none">
                    <TableHead className="px-8 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 h-14">Identity</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Activity</TableHead>
                    <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Timestamp</TableHead>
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
                          {log.item_name || 'Generic Asset'}
                        </TableCell>
                        <TableCell className="text-right pr-8">
                          <span className="text-xs font-bold text-slate-300 italic">
                            {log.created_at ? format(new Date(log.created_at), 'MMM d, p') : 'Just now'}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow className="border-none"><TableCell colSpan={3} className="h-40 text-center text-slate-300 italic font-medium">System operational. No recent logs.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card className="rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden flex flex-col">
            <CardHeader className="p-8 pb-4">
              <div className="flex justify-between items-center">
                <CardTitle className="text-xl font-bold text-slate-900">Alert Center</CardTitle>
                <div className="flex items-center gap-2">
                  <Select defaultValue="month">
                    <SelectTrigger className="h-8 border-none bg-slate-50 font-bold text-[10px] uppercase tracking-widest w-[100px] rounded-lg">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      <SelectItem value="month" className="text-xs">May 2024</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-8 pt-4 space-y-8 flex-1">
              <div className="bg-slate-50/50 rounded-[2rem] p-4 border border-slate-100/50 shadow-inner">
                <div className="grid grid-cols-7 gap-1 text-center mb-2">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <span key={`${d}-${i}`} className="text-[8px] font-bold text-slate-400 tracking-tighter">{d}</span>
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
                {[
                  { color: 'bg-primary', label: 'Overdue Returns' },
                  { color: 'bg-purple-500', label: 'Maintenance Due' },
                  { color: 'bg-orange-500', label: 'Warranty Expire' },
                  { color: 'bg-green-500', label: 'Safety Check' }
                ].map(item => (
                  <div key={item.label} className="flex items-center gap-2">
                    <div className={cn("size-2 rounded-full", item.color)} />
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">{item.label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}

// Custom ScrollArea for custom legends
const ScrollArea = ({ children, className }: { children: React.ReactNode, className?: string }) => (
  <div className={cn("overflow-y-auto", className)}>{children}</div>
);
