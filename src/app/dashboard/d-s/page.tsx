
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
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Boxes, 
  ArrowDownLeft, 
  ArrowUpRight, 
  ChevronRight, 
  History, 
  Activity, 
  ShieldAlert, 
  Package, 
  Layers, 
  Banknote, 
  CheckCircle2, 
  Clock, 
  TrendingUp,
  Wrench,
  Loader2,
  ArrowRight
} from 'lucide-react';
import { startOfMonth, endOfMonth, eachDayOfInterval, format } from 'date-fns';
import { TransactionType } from '@/types';
import type { Transaction } from '@/types';
import { Bar, BarChart, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useLanguage } from '@/contexts/LanguageContext';

const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444', '#EC4899'];

export default function DashboardSPage() {
  const { t } = useLanguage();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [categoryData, setCategoryData] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<Transaction[]>([]);
  
  const router = useRouter();

  const fetchDashboardData = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const start = startOfMonth(new Date());
      const end = endOfMonth(new Date());

      const [
        { data: parts, count: skuCount },
        { data: trans },
        { data: catData }
      ] = await Promise.all([
        supabase.from('spare_parts').select('*, groups(name, categories(name))', { count: 'exact' }),
        supabase.from('transactions').select('*').eq('part_type', 'spare_parts').order('created_at', { ascending: false }),
        supabase.from('categories').select('id, name').eq('module', 'spare_parts')
      ]);

      const partsList = parts || [];
      const totalStock = partsList.reduce((acc, p) => acc + (p.remaining_quantity || 0), 0);
      const lowStock = partsList.filter(p => (p.minimum_quantity || 0) > 0 && (p.remaining_quantity || 0) < (p.minimum_quantity || 0)).length;
      
      const periodTrans = (trans || []).filter(t => {
        const d = new Date(t.created_at);
        return d >= start && d <= end;
      });

      // Process Chart Data
      const days = eachDayOfInterval({ start, end });
      const dailyData = days.map(day => {
        const dayStr = format(day, 'd');
        const dayTrans = periodTrans.filter(t => format(new Date(t.created_at), 'd') === dayStr);
        return {
          name: dayStr,
          received: dayTrans.filter(t => t.transaction_type === 'Receive').reduce((acc, t) => acc + (t.received_quantity || 0), 0),
          issued: dayTrans.filter(t => t.transaction_type === 'Issue').reduce((acc, t) => acc + (t.issued_quantity || 0), 0),
        };
      });

      // Process Category Data
      const catMap = new Map<string, number>();
      partsList.forEach(p => {
        const catName = p.groups?.categories?.name || 'Uncategorized';
        catMap.set(catName, (catMap.get(catName) || 0) + 1);
      });
      const processedCats = Array.from(catMap.entries()).map(([name, value]) => ({ name, value }));

      setStats({
        skuCount: skuCount || 0,
        totalStock,
        lowStock,
        periodVolume: periodTrans.length
      });
      setChartData(dailyData);
      setCategoryData(processedCats);
      setRecentActivity((trans || []).slice(0, 10) as any);

    } catch (error) {
      console.error("Dashboard error:", error);
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) router.push('/login');
      else {
        setLoading(false);
        fetchDashboardData();
      }
    };
    getSession();
  }, [router, fetchDashboardData]);

  const KPICard = ({ icon: Icon, label, value, sublabel, color, href }: any) => (
    <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
      <Link href={href || '#'}>
        <CardContent className="p-1 px-3 flex items-center gap-3 h-20">
          <div className={cn("size-9 rounded-xl flex items-center justify-center shadow-inner", color)}>
            <Icon className="h-4 w-4" />
          </div>
          <div className="space-y-0.5 min-w-0 flex-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate">{t(label)}</p>
            <div className="flex items-baseline gap-2">
              <h3 className="text-xl font-bold text-slate-900 leading-tight">{value}</h3>
              <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter truncate">{t(sublabel)}</span>
            </div>
          </div>
        </CardContent>
      </Link>
    </Card>
  );

  if (loading || !session) return <AppLayout session={session}><div className="p-8"><Skeleton className="h-96 w-full rounded-[2.5rem]" /></div></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-3 bg-[#F8FAFC] min-h-full">
        {/* Header */}
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">
            <span>{t('Intelligence')}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Spares (D-S)')}</span>
          </div>
          <h1 className="text-2xl font-serif font-bold text-slate-900 tracking-tight text-center md:text-left">{t('Dashboard')}</h1>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
          <KPICard 
            icon={Boxes} 
            label="Catalog Scope" 
            value={stats?.skuCount || 0} 
            sublabel="Unique SKUs" 
            color="bg-primary/5 text-primary" 
            href="/catalog"
          />
          <KPICard 
            icon={CheckCircle2} 
            label="Stock Reservoir" 
            value={(stats?.totalStock || 0).toLocaleString()} 
            sublabel="Total on-hand units" 
            color="bg-success/5 text-success" 
            href="/catalog"
          />
          <KPICard 
            icon={Activity} 
            label="Operational Volume" 
            value={stats?.periodVolume || 0} 
            sublabel="Transactions this month" 
            color="bg-blue-50 text-blue-600" 
            href="/receive"
          />
          <KPICard 
            icon={ShieldAlert} 
            label="Critical Thresholds" 
            value={stats?.lowStock || 0} 
            sublabel="Items below minimum" 
            color="bg-amber-50 text-amber-600" 
            href="/catalog"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-1.5">
          {/* Main Chart */}
          <Card className="lg:col-span-2 rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden flex flex-col">
            <CardHeader className="bg-slate-50/50 p-8 border-b border-slate-100 flex flex-row items-center justify-between">
              <div className="space-y-1">
                <CardTitle className="text-xl font-bold text-slate-900 tracking-tight text-center md:text-left">{t('Flow Dynamics')}</CardTitle>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center md:text-left">{t('Daily Spare Parts Movement • Current Month')}</p>
              </div>
              <div className="hidden sm:flex gap-2">
                <Badge variant="outline" className="bg-success/5 text-success border-none text-[9px] font-bold uppercase tracking-widest px-2.5 py-1">{t('Inflow')}</Badge>
                <Badge variant="outline" className="bg-destructive/5 text-destructive border-none text-[9px] font-bold uppercase tracking-widest px-2.5 py-1">{t('Outflow')}</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-8 flex-1">
              <div className="h-[320px] w-full">
                {dashboardLoading ? (
                  <div className="h-full w-full flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary/20" /></div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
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
                      <Bar dataKey="received" name={t('Received')} fill="#10B981" radius={[4, 4, 0, 0]} barSize={8} />
                      <Bar dataKey="issued" name={t('Issued')} fill="#EF4444" radius={[4, 4, 0, 0]} barSize={8} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Activity Sidebar */}
          <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden flex flex-col">
            <CardHeader className="bg-slate-900 py-6 px-8 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl -mr-16 -mt-16" />
              <div className="relative z-10 flex items-center gap-3">
                <div className="size-10 rounded-xl bg-white/5 backdrop-blur-md flex items-center justify-center border border-white/10 shadow-inner">
                  <History className="h-5 w-5 text-primary" />
                </div>
                <div className="space-y-0.5">
                  <CardTitle className="text-lg font-bold text-white tracking-tight">{t('Trace Log')}</CardTitle>
                  <p className="text-[9px] font-bold text-white/40 uppercase tracking-widest">{t('Recent Spares Activity')}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <ScrollArea className="h-[400px]">
                {recentActivity.length > 0 ? (
                  recentActivity.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between p-5 border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors group">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className={cn(
                          "size-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm",
                          tx.transaction_type === 'Receive' ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                        )}>
                          {tx.transaction_type === 'Receive' ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 group-hover:text-primary transition-colors truncate">{tx.item_name}</p>
                          <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">{t('Qty')}: {tx.received_quantity || tx.issued_quantity}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[10px] font-bold text-slate-900">{format(new Date(tx.created_at), 'HH:mm')}</p>
                        <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">{format(new Date(tx.created_at), 'MMM d')}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-center p-8 space-y-3 opacity-20">
                    <History className="h-12 w-12" />
                    <p className="text-xs font-bold uppercase tracking-widest">{t('No Recent Activity')}</p>
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
        {/* Category Breakdown */}
        <div className="pt-3">
          <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden p-8 space-y-8">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center">
                <Layers className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900 tracking-tight text-center md:text-left">{t('Registry Distribution')}</h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center md:text-left">{t('Breakdown by technical classification')}</p>
              </div>
            </div>
 
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
              <div className="h-[300px] w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-slate-900">{stats?.skuCount}</p>
                    <p className="text-[8px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('Total SKUs')}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {categoryData.map((cat, i) => (
                  <div key={cat.name} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-colors group">
                    <div className="flex items-center gap-3">
                      <div className="size-2 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span className="text-sm font-bold text-slate-600 group-hover:text-slate-900 transition-colors">{cat.name}</span>
                    </div>
                    <span className="text-sm font-bold text-slate-900 bg-white px-3 py-1 rounded-lg shadow-sm">{cat.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
