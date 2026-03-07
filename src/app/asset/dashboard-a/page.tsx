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
  CardFooter,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Undo2,
  ClipboardCheck,
  CalendarClock,
  ShieldAlert,
  KeyRound,
  Bell,
  UserMinus,
  ChevronRight,
  RefreshCw,
  Cpu,
  Ticket,
  Package,
  HelpCircle,
  X,
  Calendar as CalendarIcon,
  Activity,
  ArrowUpRight,
  ShieldCheck,
  TrendingUp,
  Trash2,
  Check,
  ChevronDown
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { isPast, addDays, startOfToday, format, isSameDay } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

const CATEGORY_COLORS = ['#6699CC', '#D98880', '#A3C1AD', '#FAD7A0', '#BB8FCE'];
const STATUS_COLORS = ['#6699CC', '#52BE80', '#F4D03F', '#EC7063', '#CACFD2'];

export default function AssetDashboardPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [isLowStockDialogOpen, setIsLowStockDialogOpen] = useState(false);
  
  // Filter States
  const [dateFilter, setDateFilter] = useState<Date | undefined>(undefined);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [eventFilter, setEventFilter] = useState<string>('all');

  const router = useRouter();
  const { toast } = useToast();

  const fetchDashboardData = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const today = startOfToday();
      const upcomingLimit = addDays(today, 30);

      const [assetsRes, licensesRes, transactionsRes, accessoriesRes, componentsRes] = await Promise.all([
        supabase.from('asset_parts').select('*, groups(*, categories(*))'),
        supabase.from('licenses').select('*'),
        supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(50),
        supabase.from('accessories').select('item_code, item_name, owner, minimum_quantity'),
        supabase.from('components').select('item_code, item_name, owner, minimum_quantity'),
      ]);

      if (assetsRes.error) throw assetsRes.error;
      if (licensesRes.error) throw licensesRes.error;
      if (transactionsRes.error) throw transactionsRes.error;
      if (accessoriesRes.error) throw accessoriesRes.error;
      if (componentsRes.error) throw componentsRes.error;

      const assets = assetsRes.data || [];
      const licenses = licensesRes.data || [];
      const transactions = transactionsRes.data || [];
      const accessories = accessoriesRes.data || [];
      const components = componentsRes.data || [];

      const dueForReturn = assets.filter(a => a.expected_return_date && !isPast(new Date(a.expected_return_date)) && new Date(a.expected_return_date) <= upcomingLimit).length;
      const overdueForReturn = assets.filter(a => a.expected_return_date && isPast(new Date(a.expected_return_date))).length;
      
      const upcomingEol = assets.filter(a => a.end_of_life_date && !isPast(new Date(a.end_of_life_date)) && new Date(a.end_of_life_date) <= upcomingLimit).length;
      const reachedEol = assets.filter(a => a.end_of_life_date && isPast(new Date(a.end_of_life_date))).length;
      
      const expiringWarranties = assets.filter(a => a.warranty_expiry && !isPast(new Date(a.warranty_expiry)) && new Date(a.warranty_expiry) <= upcomingLimit).length;
      const expiredWarranties = assets.filter(a => a.warranty_expiry && isPast(new Date(a.warranty_expiry))).length;
      
      const expiringLicenses = licenses.filter(l => l.expiration_date && !isPast(new Date(l.expiration_date)) && new Date(l.expiration_date) <= upcomingLimit).length;
      const expiredLicenses = licenses.filter(l => l.expiration_date && isPast(new Date(l.expiration_date))).length;

      // Low stock logic
      const processItems = (items: any[], partType: string) => {
          if (!items || items.length === 0) return [];
          
          const grouped = items.reduce((acc, item) => {
              if (!item.item_code) return acc;
              if (!acc[item.item_code]) {
                  acc[item.item_code] = {
                      item_code: item.item_code,
                      name: item.item_name,
                      minQty: item.minimum_quantity || 0,
                      available: 0,
                      total: 0,
                      part_type: partType,
                  };
              }
              acc[item.item_code].total += 1;
              if (!item.owner) {
                  acc[item.item_code].available += 1;
              }
              return acc;
          }, {} as Record<string, any>);

          return Object.values(grouped).filter(item => item.minQty > 0 && item.available < item.minQty);
      };

      const lowStockAccessories = processItems(accessories, 'accessories');
      const lowStockComponents = processItems(components, 'components');
      
      const groupedAssets = assets.reduce((acc, asset) => {
          if (!asset.item_code) return acc;
          if (!acc[asset.item_code]) {
              acc[asset.item_code] = {
                  item_code: asset.item_code,
                  name: asset.item_name,
                  minQty: asset.minimum_quantity || 0,
                  available: 0,
                  total: 0,
                  part_type: 'asset_parts',
              };
          }
          acc[asset.item_code].total += 1;
          if (!asset.owner) {
              acc[asset.item_code].available += 1;
          }
          return acc;
      }, {} as Record<string, any>);
      const lowStockAssets = Object.values(groupedAssets).filter(item => item.minQty > 0 && item.available < item.minQty);

      const allLowStockItems = [...lowStockAssets, ...lowStockAccessories, ...lowStockComponents]
          .map(item => {
              let href = '#';
              if(item.part_type === 'asset_parts') href = `/asset/products/${item.item_code}`;
              else if (item.part_type === 'accessories') href = `/asset/accessories/${item.item_code}`;
              else if (item.part_type === 'components') href = `/asset/components/${item.item_code}`;
              return {...item, href};
          });

      const pendingOffboarding = 3;
      
      const totalAssetValueByCurrency = assets.reduce((acc, asset) => {
          const currency = asset.original_currency || 'USD';
          acc[currency] = (acc[currency] || 0) + (asset.purchase_value || 0);
          return acc;
      }, {} as Record<string, number>);

      const deployedAssetsCount = assets.filter(a => !!a.owner).length;
      const totalAssetsCount = assets.length;
      const assetUtilization = totalAssetsCount > 0 ? Math.round((deployedAssetsCount / totalAssetsCount) * 100) : 0;
      
      const categoryCounts = assets.reduce((acc, asset) => {
        const categoryName = asset.groups?.categories?.name || 'Uncategorized';
        acc[categoryName] = (acc[categoryName] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      const categoryData = Object.entries(categoryCounts).map(([name, value]) => ({ name, value }));

      const statusCounts = assets.reduce((acc, asset) => {
        const status = asset.owner ? 'Deployed' : (asset.status || 'Ready to Deploy');
        acc[status] = (acc[status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      const statusData = Object.entries(statusCounts).map(([name, value]) => ({ name, value }));

      setDashboardData({
        dueForReturn, overdueForReturn, upcomingEol, reachedEol, expiringWarranties, expiredWarranties,
        expiringLicenses, expiredLicenses, lowStock: allLowStockItems.length, lowStockItems: allLowStockItems, pendingOffboarding,
        rawTransactions: transactions, totalAssetValueByCurrency, assetUtilization, categoryData, statusData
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
        setLoading(false);
        return;
      }
      setLoading(false);
      fetchDashboardData();
    };

    getSession();
  }, [router, fetchDashboardData]);

  const filteredActivityLog = useMemo(() => {
    if (!dashboardData?.rawTransactions) return [];
    
    return dashboardData.rawTransactions.filter((log: any) => {
        if (typeFilter !== 'all' && log.part_type !== typeFilter) return false;
        let event = log.transaction_type;
        if (log.remarks?.toLowerCase().includes('transfer')) event = 'Transfer';
        else if (log.remarks?.toLowerCase().includes('update')) event = 'Update';
        if (eventFilter !== 'all' && event !== eventFilter) return false;
        if (dateFilter && !isSameDay(new Date(log.created_at), dateFilter)) return false;
        return true;
    }).map((log: any) => {
        let typeIcon: LucideIcon = HelpCircle;
        switch(log.part_type) {
            case 'asset_parts': typeIcon = Cpu; break;
            case 'licenses': typeIcon = Ticket; break;
            case 'accessories': case 'components': default: typeIcon = Package; break;
        }
        let event = log.transaction_type;
        if (log.remarks?.toLowerCase().includes('transfer')) event = 'Transfer';
        else if (log.remarks?.toLowerCase().includes('update')) event = 'Update';

        return {
            date: format(new Date(log.created_at), 'MMM d, y p'),
            user: log.issued_by || log.received_by || 'System',
            type: log.part_type?.replace('_parts', '').replace(/s$/, '').replace('_', ' ') || 'N/A',
            typeIcon,
            event,
            item: log.item_name || log.item_code || 'N/A',
            toFrom: log.requested_by || '-',
            notes: log.remarks || '-',
        };
    });
  }, [dashboardData?.rawTransactions, typeFilter, eventFilter, dateFilter]);
  
  if (loading || !session) return <AppLayout session={session}><div className="p-8"><Skeleton className="h-96 w-full" /></div></AppLayout>;

  const StatBox = ({ icon: Icon, title, value, variant = 'blue', onClick }: { icon: LucideIcon, title: string, value: number, variant?: 'blue' | 'red', onClick?: () => void }) => (
    <Card 
      onClick={onClick}
      className={cn(
        "rounded-2xl border-none shadow-sm group transition-all duration-300",
        onClick && "cursor-pointer hover:shadow-md hover:-translate-y-0.5",
        variant === 'blue' ? "bg-white" : "bg-white"
      )}
    >
      <CardContent className="p-5 flex items-center gap-4">
        <div className={cn(
          "size-12 rounded-xl flex items-center justify-center transition-colors",
          variant === 'blue' ? "bg-primary/5 text-primary group-hover:bg-primary/10" : "bg-destructive/5 text-destructive group-hover:bg-destructive/10"
        )}>
          <Icon className="h-6 w-6" />
        </div>
        <div className="space-y-0.5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</p>
          <div className="flex items-center gap-2">
            <h3 className="text-2xl font-bold text-slate-900 font-mono tracking-tighter">{value}</h3>
            {value > 0 && variant === 'red' && <Badge variant="destructive" className="h-4 px-1.5 text-[8px] font-bold uppercase animate-pulse">Action Required</Badge>}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href="/asset" className="hover:text-primary transition-colors">Assets</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Dashboard (D-A)</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">Intelligence Hub</h1>
              <p className="text-slate-500 text-sm font-medium">Real-time oversight of organizational infrastructure and asset lifecycle.</p>
            </div>
            <div className="flex items-center gap-3">
                <Button variant="outline" className="bg-white rounded-xl shadow-sm h-11 px-5 border-slate-200 font-bold text-xs uppercase tracking-widest text-slate-600" onClick={fetchDashboardData}>
                    <RefreshCw className="mr-2 h-4 w-4" /> Refresh Data
                </Button>
            </div>
          </div>
        </div>

        {/* Top Stats Section - Insights & Alerts */}
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatBox icon={Undo2} title="Due for Return" value={dashboardData?.dueForReturn || 0} />
                <StatBox icon={CalendarClock} title="Upcoming EoL" value={dashboardData?.upcomingEol || 0} />
                <StatBox icon={ShieldCheck} title="Active Warranties" value={dashboardData?.expiringWarranties || 0} />
                <StatBox icon={KeyRound} title="Active Licenses" value={dashboardData?.expiringLicenses || 0} />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                <StatBox icon={ShieldAlert} title="Overdue Returns" value={dashboardData?.overdueForReturn || 0} variant="red" />
                <StatBox icon={X} title="Reached EoL" value={dashboardData?.reachedEol || 0} variant="red" />
                <StatBox icon={Trash2} title="Expired Warranties" value={dashboardData?.expiredWarranties || 0} variant="red" />
                <StatBox icon={Bell} title="Low Stock Alerts" value={dashboardData?.lowStock || 0} variant="red" onClick={() => dashboardData?.lowStock > 0 && setIsLowStockDialogOpen(true)} />
                <StatBox icon={UserMinus} title="Pending Offboard" value={dashboardData?.pendingOffboarding || 0} variant="red" />
            </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            {/* Activity Log - Large Column */}
            <Card className="xl:col-span-2 rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden flex flex-col h-fit">
                <Collapsible defaultOpen={false}>
                    <CollapsibleTrigger asChild>
                        <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-6 px-8 cursor-pointer hover:bg-slate-100/50 transition-colors group">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                <div className="space-y-1">
                                    <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                                        <Activity className="h-3.5 w-3.5" /> Recent Transactions
                                    </CardTitle>
                                    <div className="flex items-center gap-3">
                                        <p className="text-xl font-bold text-slate-900">Activity Log</p>
                                        <ChevronDown className="h-5 w-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
                                    </div>
                                </div>
                                
                                <div className="flex flex-wrap items-center gap-3" onClick={(e) => e.stopPropagation()}>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" size="sm" className="h-10 rounded-xl bg-white border-slate-200 text-xs font-bold text-slate-600 shadow-sm px-4">
                                                <CalendarIcon className="mr-2 h-3.5 w-3.5 opacity-60" />
                                                {dateFilter ? format(dateFilter, "MMM d, yyyy") : "All Dates"}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0" align="end">
                                            <Calendar mode="single" selected={dateFilter} onSelect={setDateFilter} initialFocus />
                                        </PopoverContent>
                                    </Popover>

                                    <Select value={typeFilter} onValueChange={setTypeFilter}>
                                        <SelectTrigger className="h-10 w-[130px] rounded-xl bg-white border-slate-200 text-xs font-bold text-slate-600 shadow-sm">
                                            <SelectValue placeholder="All Types" />
                                        </SelectTrigger>
                                        <SelectContent className="rounded-xl border-none shadow-2xl">
                                            <SelectItem value="all" className="text-xs">All Types</SelectItem>
                                            <SelectItem value="asset_parts" className="text-xs">Assets</SelectItem>
                                            <SelectItem value="licenses" className="text-xs">Licenses</SelectItem>
                                            <SelectItem value="accessories" className="text-xs">Accessories</SelectItem>
                                            <SelectItem value="components" className="text-xs">Components</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    {(dateFilter || typeFilter !== 'all' || eventFilter !== 'all') && (
                                        <Button variant="ghost" size="icon" onClick={() => { setDateFilter(undefined); setTypeFilter('all'); setEventFilter('all'); }} className="h-10 w-10 rounded-xl text-slate-400 hover:text-destructive transition-colors">
                                            <X className="h-4 w-4" />
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </CardHeader>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <CardContent className="p-0 flex-1">
                            <ScrollArea className="h-[500px]">
                                <Table>
                                    <TableHeader className="bg-slate-50/30">
                                        <TableRow className="hover:bg-transparent border-b border-slate-50">
                                            <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400 h-14">Time</TableHead>
                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Processor</TableHead>
                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Context</TableHead>
                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Target</TableHead>
                                            <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Event</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {dashboardLoading ? (
                                            [...Array(5)].map((_, i) => (
                                                <TableRow key={i} className="h-20"><TableCell colSpan={5} className="px-8"><Skeleton className="h-8 w-full rounded-lg" /></TableCell></TableRow>
                                            ))
                                        ) : filteredActivityLog.length > 0 ? (
                                            filteredActivityLog.map((log: any, index: number) => (
                                                <TableRow key={index} className="group hover:bg-slate-50/50 transition-colors h-20 border-b border-slate-50 last:border-0">
                                                    <TableCell className="px-8">
                                                        <span className="text-[11px] font-bold text-slate-400 uppercase whitespace-nowrap">{log.date}</span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-3">
                                                            <div className="size-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 border border-slate-200">
                                                                {log.user.substring(0,2).toUpperCase()}
                                                            </div>
                                                            <span className="text-xs font-bold text-slate-900">{log.user}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-2">
                                                            <div className="size-8 rounded-lg bg-slate-50 flex items-center justify-center border border-slate-100/50 shadow-sm shrink-0">
                                                                <log.typeIcon className="h-4 w-4 text-primary/40" />
                                                            </div>
                                                            <Link href="#" className="text-xs font-bold text-slate-900 hover:text-primary transition-colors truncate max-w-[120px]">{log.item}</Link>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <span className="text-xs font-medium text-slate-600">{log.toFrom}</span>
                                                    </TableCell>
                                                    <TableCell className="text-right pr-8">
                                                        <Badge variant={log.event === 'Receive' ? 'success' : 'destructive'} className="text-[9px] font-bold uppercase tracking-widest px-2.5 py-0.5 border-none shadow-sm">
                                                            {log.event}
                                                        </Badge>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow>
                                                <TableCell colSpan={5} className="h-64 text-center">
                                                    <div className="flex flex-col items-center justify-center gap-3 opacity-30">
                                                        <Activity className="h-10 w-10" />
                                                        <span className="text-xs font-bold uppercase tracking-widest">No matching activities</span>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </ScrollArea>
                        </CardContent>
                        <CardFooter className="bg-slate-50/50 p-4 border-t border-slate-100">
                            <Button variant="ghost" className="w-full h-10 text-[10px] font-bold uppercase tracking-widest text-slate-500 hover:text-primary transition-colors" asChild>
                              <Link href="/reports/activity">Browse Full History <ChevronRight className="ml-2 h-3 w-3" /></Link>
                            </Button>
                        </CardFooter>
                    </CollapsibleContent>
                </Collapsible>
            </Card>

            {/* Side Analytics Column */}
            <div className="space-y-8">
                {/* Financial Summary */}
                <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                    <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4 px-8">
                        <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Global Asset Value</CardTitle>
                    </CardHeader>
                    <CardContent className="p-8 space-y-8">
                        <div className="space-y-1">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Primary Valuation (USD)</p>
                            <div className="flex items-baseline gap-2">
                                <h3 className="text-4xl font-bold text-slate-900 tracking-tighter">
                                    {Number(dashboardData?.totalAssetValueByCurrency?.['USD'] || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                </h3>
                                <span className="text-sm font-bold text-primary">USD</span>
                            </div>
                        </div>
                        
                        <div className="space-y-4 pt-6 border-t border-slate-50">
                            <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest">
                                <span className="text-slate-400">Infrastructure Utilization</span>
                                <span className="text-primary">{dashboardData?.assetUtilization}%</span>
                            </div>
                            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden shadow-inner">
                                <div className="h-full bg-primary transition-all duration-1000 shadow-sm" style={{ width: `${dashboardData?.assetUtilization}%` }} />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Status Distribution */}
                <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                    <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4 px-8">
                        <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Status Allocation</CardTitle>
                    </CardHeader>
                    <CardContent className="p-8">
                        <div className="h-[240px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={dashboardData?.statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5}>
                                        {dashboardData?.statusData?.map((entry: any, index: number) => (
                                            <Cell key={`cell-${index}`} fill={STATUS_COLORS[index % STATUS_COLORS.length]} stroke="none" />
                                        ))}
                                    </Pie>
                                    <Tooltip 
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                        itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                                    />
                                    <Legend iconSize={8} iconType="circle" verticalAlign="bottom" wrapperStyle={{ paddingTop: '20px', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em' }}/>
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>

        {/* Bottom Row - Category breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pb-12">
            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4 px-8">
                    <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Inventory Segments</CardTitle>
                </CardHeader>
                <CardContent className="p-8">
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={dashboardData?.categoryData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} paddingAngle={2}>
                                    {dashboardData?.categoryData?.map((entry: any, index: number) => (
                                        <Cell key={`cell-${index}`} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} stroke="none" />
                                    ))}
                                </Pie>
                                <Tooltip 
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                />
                                <Legend iconSize={8} iconType="circle" layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }}/>
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </CardContent>
            </Card>

            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden group">
                <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4 px-8">
                    <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">System Insights</CardTitle>
                </CardHeader>
                <CardContent className="p-12 flex flex-col items-center justify-center text-center space-y-6">
                    <div className="size-20 rounded-[2rem] bg-primary/5 flex items-center justify-center group-hover:scale-110 transition-transform duration-500">
                        <TrendingUp className="h-10 w-10 text-primary" />
                    </div>
                    <div className="space-y-2">
                        <h3 className="text-2xl font-serif font-bold text-slate-900">Optimization Ready</h3>
                        <p className="text-slate-500 max-w-[320px] mx-auto text-sm leading-relaxed">
                            System health is nominal. Asset utilization has increased by 12% since the last reporting cycle.
                        </p>
                    </div>
                    <Button variant="outline" className="rounded-xl border-slate-200 h-11 px-8 font-bold text-xs uppercase tracking-widest text-slate-600">
                        Export Full Report
                    </Button>
                </CardContent>
            </Card>
        </div>
      </div>

      <Dialog open={isLowStockDialogOpen} onOpenChange={setIsLowStockDialogOpen}>
        <DialogContent className="rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
            <div className="bg-slate-50 p-6 border-b border-slate-100">
                <DialogHeader>
                    <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Low Stock Inventory</DialogTitle>
                </DialogHeader>
            </div>
            <div className="p-8 space-y-4 max-h-[60vh] overflow-y-auto">
                {dashboardData?.lowStockItems?.length > 0 ? (
                    dashboardData.lowStockItems.map((item: any, index: number) => (
                        <div key={index} className="group p-4 rounded-2xl bg-slate-50 border border-slate-100 hover:border-primary/20 transition-all">
                            <div className="flex items-start justify-between gap-4">
                                <div className="space-y-1">
                                    <Link href={item.href} className="font-bold text-slate-900 hover:text-primary transition-colors flex items-center gap-2">
                                        <Package className="h-4 w-4 text-primary/40" />
                                        {item.name}
                                    </Link>
                                    <div className="flex gap-4">
                                        <div className="space-y-0.5">
                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Min Qty</p>
                                            <p className="text-xs font-bold text-slate-900 font-mono">{item.minQty}</p>
                                        </div>
                                        <div className="space-y-0.5">
                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Available</p>
                                            <p className="text-xs font-bold text-destructive font-mono">{item.available}</p>
                                        </div>
                                    </div>
                                </div>
                                <Button size="sm" variant="ghost" asChild className="h-8 w-8 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Link href={item.href}><ArrowUpRight className="h-4 w-4" /></Link>
                                </Button>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="text-center py-12 space-y-3">
                        <div className="size-12 rounded-full bg-success/10 flex items-center justify-center mx-auto">
                            <Check className="h-6 w-6 text-success" />
                        </div>
                        <p className="text-sm font-bold text-slate-900 uppercase tracking-widest">All Stock Levels Normal</p>
                    </div>
                )}
            </div>
            <div className="bg-slate-50/50 p-4 border-t border-slate-100 flex justify-end px-8">
                <Button onClick={() => setIsLowStockDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase tracking-widest h-10 px-6">
                    Close Observer
                </Button>
            </div>
        </DialogContent>
    </Dialog>
    </AppLayout>
  );
}
