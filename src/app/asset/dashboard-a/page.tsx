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
  LineChart as LineChartIcon,
  MapPin as MapPinIcon,
  Layers as LayersIcon,
  Navigation,
  Briefcase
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
import Image from 'next/image';
import placeholderImages from '@/app/lib/placeholder-images.json';
import { ScrollArea } from '@/components/ui/scroll-area';

// Re-calibrated coordinates for the specific green territory map style
const locationDistribution = [
  { name: 'Vientiane Capital', count: 42, top: '54%', left: '44%' },
  { name: 'Luang Prabang', count: 35, top: '34%', left: '34%' },
  { name: 'Savannakhet', count: 25, top: '70%', left: '68%' },
  { name: 'Champasak', count: 12, top: '88%', left: '78%' },
  { name: 'Bokeo', count: 8, top: '22%', left: '18%' },
  { name: 'Khammouane', count: 15, top: '62%', left: '62%' },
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
  const [projectChartType, setProjectChartType] = useState<'bar' | 'pie'>('bar');
  const [mapType, setMapType] = useState<'territory' | 'satellite'>('territory');
  
  const router = useRouter();
  const { toast } = useToast();

  const fetchDashboardData = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const [assetsRes, transactionsRes] = await Promise.all([
        supabase.from('asset_parts').select('*, groups(*, categories(*)), projects(name)'),
        supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(5),
      ]);

      if (assetsRes.error) throw assetsRes.error;
      if (transactionsRes.error) throw transactionsRes.error;

      const assets = assetsRes.data || [];
      const totalValue = assets.reduce((acc, a) => acc + (a.purchase_value || 0), 0);
      const netValue = assets.reduce((acc, a) => acc + (a.equivalent_in_usd || 0), 0);

      // Group by category
      const categoryMap = new Map<string, { value: number, count: number }>();
      // Group by project
      const projectMap = new Map<string, { value: number, count: number }>();

      assets.forEach(a => {
        // Category grouping
        const catName = a.groups?.categories?.name || 'Other';
        const catStats = categoryMap.get(catName) || { value: 0, count: 0 };
        categoryMap.set(catName, {
          value: catStats.value + (a.equivalent_in_usd || 0),
          count: catStats.count + 1
        });

        // Project grouping
        const projName = a.projects?.name || 'General / Internal';
        const projStats = projectMap.get(projName) || { value: 0, count: 0 };
        projectMap.set(projName, {
          value: projStats.value + (a.equivalent_in_usd || 0),
          count: projStats.count + 1
        });
      });

      const categoryData = Array.from(categoryMap.entries())
        .map(([name, stats]) => ({ name, ...stats }));
      
      const projectData = Array.from(projectMap.entries())
        .map(([name, stats]) => ({ name, ...stats }));

      setDashboardData({
        totalAssets: assets.length,
        totalValue,
        netValue,
        recentPurchases: 8658,
        recentActivity: transactionsRes.data || [],
        categoryData,
        projectData,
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

  const sortedProjectData = useMemo(() => {
    if (!dashboardData?.projectData) return [];
    return [...dashboardData.projectData]
      .sort((a, b) => b[distributionType] - a[distributionType]);
  }, [dashboardData, distributionType]);

  const KPICard = ({ icon: Icon, value, color, sublabel, isCurrency }: { icon: LucideIcon, value: number, color: string, sublabel: string, isCurrency?: boolean }) => {
    const formattedValue = isCurrency 
      ? new Intl.NumberFormat('en-US', { 
          style: 'currency', 
          currency: 'USD', 
          notation: 'compact', 
          maximumFractionDigits: 1 
        }).format(value)
      : new Intl.NumberFormat('en-US', { 
          notation: 'compact', 
          maximumFractionDigits: 1 
        }).format(value);

    return (
      <Card className="rounded-[1.5rem] border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
        <CardContent className="p-4 flex flex-col items-center text-center space-y-2">
          <div className="relative size-12 flex items-center justify-center">
            <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="36" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-100" />
              <circle cx="40" cy="40" r="36" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="226" strokeDashoffset="60" className={cn("transition-all duration-1000", color)} strokeLinecap="round" />
            </svg>
            <div className={cn("size-8 rounded-full flex items-center justify-center bg-white shadow-md z-10", color.replace('stroke-', 'text-'))}>
              <Icon className="h-4 w-4" />
            </div>
          </div>
          <div className="space-y-0 w-full min-w-0">
            <h3 
              className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight truncate px-1" 
              title={isCurrency ? `$${value.toLocaleString()}` : value.toLocaleString()}
            >
              {formattedValue}
            </h3>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">{sublabel}</p>
          </div>
        </CardContent>
      </Card>
    );
  };

  if (loading || !session) return <AppLayout session={session}><div className="p-8"><Skeleton className="h-96 w-full rounded-[2.5rem]" /></div></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F8FAFC] min-h-full">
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
            value={dashboardData?.totalValue || 0} 
            color="stroke-orange-500" 
            sublabel="Value of Assets" 
            isCurrency
          />
          <KPICard 
            icon={TrendingUp} 
            value={dashboardData?.netValue || 0} 
            color="stroke-purple-500" 
            sublabel="Net Book Value" 
            isCurrency
          />
          <KPICard 
            icon={ShieldCheck} 
            value={dashboardData?.recentPurchases || 0} 
            color="stroke-green-500" 
            sublabel="Purchases in Fiscal Year" 
            isCurrency
          />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          {/* Project Assets Distribution */}
          <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden p-6 space-y-6">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center">
                  <Briefcase className="h-5 w-5 text-primary" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Project Assets</h3>
              </div>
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
                    variant={projectChartType === 'bar' ? 'secondary' : 'ghost'} 
                    size="icon" 
                    className="h-7 w-7 rounded-lg"
                    onClick={() => setProjectChartType('bar')}
                  >
                    <BarChart3 className={cn("h-3.5 w-3.5", projectChartType === 'bar' ? "text-primary" : "text-slate-400")} />
                  </Button>
                  <Button 
                    variant={projectChartType === 'pie' ? 'secondary' : 'ghost'} 
                    size="icon" 
                    className="h-7 w-7 rounded-lg"
                    onClick={() => setProjectChartType('pie')}
                  >
                    <PieChartIcon className={cn("h-3.5 w-3.5", projectChartType === 'pie' ? "text-primary" : "text-slate-400")} />
                  </Button>
                </div>
              </div>
            </div>

            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                {projectChartType === 'bar' ? (
                  <BarChart data={sortedProjectData} layout="vertical" margin={{ left: 40, right: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F1F5F9" />
                    <XAxis type="number" hide />
                    <YAxis 
                      type="category" 
                      dataKey="name" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 10, fontWeight: 600, fill: '#64748B' }}
                      width={100}
                    />
                    <Tooltip 
                      cursor={{ fill: '#F8FAFC' }}
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      formatter={(value: number) => distributionType === 'value' ? `$${value.toLocaleString()}` : `${value} Assets`}
                    />
                    <Bar dataKey={distributionType} fill="#3B82F6" radius={[0, 10, 10, 0]} barSize={20}>
                      {sortedProjectData.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                ) : (
                  <PieChart>
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      formatter={(value: number) => distributionType === 'value' ? `$${value.toLocaleString()}` : `${value} Assets`}
                    />
                    <Pie
                      data={sortedProjectData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey={distributionType}
                      stroke="none"
                    >
                      {sortedProjectData.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                )}
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Category Distribution with View Toggle */}
          <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden p-6 space-y-6">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center">
                  <LayersIcon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Category Distribution</h3>
              </div>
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
                          ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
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
        </div>

        {/* Asset Locations Row */}
        <div className="grid grid-cols-1 gap-8">
          <Card className="rounded-[2.5rem] border-none shadow-sm bg-white overflow-hidden p-8 space-y-8">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">Asset locations</h3>
              <Button variant="ghost" className="text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-primary transition-colors">See all</Button>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div className="relative aspect-square max-h-[500px] mx-auto w-full flex items-center justify-center bg-slate-50/50 rounded-[2.5rem] overflow-hidden border border-slate-100/50 shadow-inner group">
                {/* Territory Map View of Laos matching the light green terrain style */}
                <Image 
                  src={placeholderImages.laos_territory_map.url}
                  alt="Laos Territory Map"
                  fill
                  className="object-cover opacity-90 group-hover:scale-105 transition-transform duration-1000"
                  data-ai-hint={placeholderImages.laos_territory_map.hint}
                />
                
                {/* Overlay for depth and readability */}
                <div className="absolute inset-0 bg-slate-900/5 pointer-events-none" />
                
                {/* Interactive Location Markers */}
                {locationDistribution.map((loc) => (
                  <div 
                    key={loc.name} 
                    className="absolute z-10 transition-all hover:scale-125 duration-300" 
                    style={{ top: loc.top, left: loc.left }}
                  >
                    <div className="relative flex items-center justify-center group/pin">
                      <span className="absolute size-10 bg-primary/20 rounded-full animate-ping" />
                      <div className="size-4 bg-primary rounded-full border-2 border-white shadow-xl flex items-center justify-center">
                        <div className="size-1.5 bg-white rounded-full" />
                      </div>
                      
                      {/* Tooltip on Hover */}
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 opacity-0 group-hover/pin:opacity-100 transition-all bg-slate-900 text-white p-3 rounded-2xl whitespace-nowrap pointer-events-none shadow-2xl border border-slate-800">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">{loc.name}</p>
                        <p className="text-xl font-bold">{loc.count} <span className="text-[10px] text-slate-400 uppercase font-medium">Assets</span></p>
                      </div>
                    </div>
                  </div>
                ))}
                
                {/* Map Type & Control UI */}
                <div className="absolute bottom-8 left-8 flex flex-col gap-2 bg-white/90 backdrop-blur-md rounded-2xl shadow-2xl border border-white/50 p-1.5 z-20">
                  <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-white transition-all shadow-sm"><Plus className="h-5 w-5 text-slate-600" /></Button>
                  <div className="h-px w-6 bg-slate-200 mx-auto" />
                  <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-white transition-all shadow-sm"><Minus className="h-5 w-5 text-slate-600" /></Button>
                </div>

                <div className="absolute top-6 right-6 z-20 flex flex-col items-end gap-3">
                  <div className="bg-white/90 backdrop-blur-md p-1.5 rounded-2xl shadow-2xl border border-white/50 flex gap-1">
                    <Button 
                      variant={mapType === 'territory' ? 'secondary' : 'ghost'} 
                      size="sm" 
                      onClick={() => setMapType('territory')}
                      className="rounded-xl px-4 text-[9px] font-bold uppercase tracking-widest"
                    >
                      Territory
                    </Button>
                    <Button 
                      variant={mapType === 'satellite' ? 'secondary' : 'ghost'} 
                      size="sm" 
                      onClick={() => setMapType('satellite')}
                      className="rounded-xl px-4 text-[9px] font-bold uppercase tracking-widest"
                    >
                      Satellite
                    </Button>
                  </div>
                  
                  <Badge className="bg-slate-900 text-white border-none px-4 py-2 rounded-full text-[9px] font-bold uppercase tracking-[0.2em] flex items-center gap-2 shadow-2xl">
                    <Navigation className="h-3 w-3 text-primary animate-pulse" />
                    Live Asset Geo-Tracking
                  </Badge>
                </div>
              </div>

              <div className="space-y-2">
                <div className="px-6 py-2">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Regional Breakdown</p>
                </div>
                <ScrollArea className="h-[400px] pr-4">
                  <div className="space-y-1">
                    {locationDistribution.map((loc) => (
                      <div key={loc.name} className={cn(
                        "flex justify-between items-center py-5 border-b border-slate-50 last:border-0 group cursor-pointer",
                        "hover:bg-slate-50 px-6 rounded-2xl transition-all duration-300"
                      )}>
                        <div className="flex items-center gap-4">
                          <div className="size-2.5 rounded-full bg-slate-200 group-hover:bg-primary transition-all group-hover:scale-125" />
                          <div className="space-y-0.5">
                            <span className="text-sm font-bold text-slate-600 group-hover:text-slate-900 transition-colors">{loc.name}</span>
                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">View Details</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-slate-900 bg-slate-50 group-hover:bg-primary group-hover:text-white px-4 py-1.5 rounded-xl transition-all shadow-sm">{loc.count}</span>
                          <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary transition-all transform group-hover:translate-x-1" />
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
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
                    <TableRow className="border-none"><TableCell colSpan={3} className="h-40 text-center text-muted-foreground italic font-medium">System operational. No recent logs.</TableCell></TableRow>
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
