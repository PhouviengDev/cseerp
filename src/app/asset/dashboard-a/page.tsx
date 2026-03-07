'use client';

import { useEffect, useState, useMemo } from 'react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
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
  Calendar as CalendarIcon
} from 'lucide-react';
import type { Icon as LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { isPast, addDays, startOfToday, format, isSameDay } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface StatCardProps {
  href?: string;
  onClick?: () => void;
  icon?: LucideIcon;
  title: string;
  value: number;
  color: 'blue' | 'red';
  endIcon?: LucideIcon;
  hasCheckbox?: boolean;
}

function StatCard({ href, onClick, icon: Icon, title, value, color, endIcon: EndIcon, hasCheckbox = false }: StatCardProps) {
  const badgeColor = color === 'red' ? 'destructive' : 'default';
  
  const content = (
    <div className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
      <div className="flex items-center gap-2">
        {hasCheckbox ? <Checkbox /> : Icon && <Icon className="h-5 w-5 text-muted-foreground" />}
        <div>
          <p className="text-xs text-muted-foreground">{title}</p>
          <Badge variant={badgeColor} className="text-sm px-2">{value}</Badge>
        </div>
      </div>
      {EndIcon && <EndIcon className="h-4 w-4 text-muted-foreground" />}
    </div>
  );

  if (onClick) {
    return <button onClick={onClick} className="w-full text-left" disabled={value === 0}>{content}</button>;
  }

  if (href) {
    return <Link href={href}>{content}</Link>;
  }
  
  return content;
}

const CATEGORY_COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-4))', 'hsl(var(--chart-3))', 'hsl(var(--chart-2))', 'hsl(var(--chart-5))'];
const STATUS_COLORS = ['hsl(var(--chart-2))', 'hsl(var(--chart-4))', 'hsl(var(--chart-1))', 'hsl(var(--chart-3))', 'hsl(var(--chart-5))'];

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

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
        setLoading(false);
        return;
      }
      setLoading(false);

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

        // Note: These values are placeholders as the corresponding tables/logic do not exist yet.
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
    };

    getSessionAndData();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        if (!newSession) {
          router.push('/login');
        }
      }
    );

    return () => { authListener?.subscription.unsubscribe(); };
  }, [router, toast]);

  const filteredActivityLog = useMemo(() => {
    if (!dashboardData?.rawTransactions) return [];
    
    return dashboardData.rawTransactions.filter((log: any) => {
        // Type filter
        if (typeFilter !== 'all' && log.part_type !== typeFilter) return false;
        
        // Event filter (includes logic for Transfer/Update)
        let event = log.transaction_type;
        if (log.remarks?.toLowerCase().includes('transfer')) event = 'Transfer';
        else if (log.remarks?.toLowerCase().includes('update')) event = 'Update';
        
        if (eventFilter !== 'all' && event !== eventFilter) return false;
        
        // Date filter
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
            date: format(new Date(log.created_at), 'MMMM d, yyyy p'),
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
  
  if (loading || !session) {
    return <AppLayout session={session}><div className="p-8"><Skeleton className="h-96 w-full" /></div></AppLayout>;
  }

  const topRowStats: StatCardProps[] = [
    { icon: Undo2, title: 'Due for Return', value: dashboardData?.dueForReturn || 0, color: 'blue' as const, endIcon: ChevronRight },
    { icon: CalendarClock, title: 'Upcoming EoL', value: dashboardData?.upcomingEol || 0, color: 'blue' as const, endIcon: RefreshCw },
    { icon: ShieldAlert, title: 'Expiring Warranties', value: dashboardData?.expiringWarranties || 0, color: 'blue' as const, endIcon: RefreshCw },
    { href: '/asset/licenses?filter=expiring_soon', icon: KeyRound, title: 'Expiring Licenses', value: dashboardData?.expiringLicenses || 0, color: 'blue' as const, endIcon: RefreshCw },
    { icon: Bell, title: 'Low Stock', value: dashboardData?.lowStock || 0, color: 'red' as const, onClick: () => dashboardData?.lowStock > 0 && setIsLowStockDialogOpen(true) },
  ];

  const bottomRowStats: StatCardProps[] = [
    { icon: Undo2, title: 'Overdue for Return', value: dashboardData?.overdueForReturn || 0, color: 'red' as const, endIcon: ChevronRight },
    { icon: CalendarClock, title: 'Reached EoL', value: dashboardData?.reachedEol || 0, color: 'red' as const, endIcon: RefreshCw },
    { icon: ShieldAlert, title: 'Expired Warranties', value: dashboardData?.expiredWarranties || 0, color: 'red' as const, endIcon: RefreshCw },
    { href: '/asset/licenses?filter=expired', icon: KeyRound, title: 'Expired Licenses', value: dashboardData?.expiredLicenses || 0, color: 'red' as const, endIcon: RefreshCw },
    { icon: UserMinus, title: 'Pending Offboarding', value: dashboardData?.pendingOffboarding || 0, color: 'red' as const },
  ];

  return (
    <AppLayout session={session}>
       <div className="p-4 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <Button variant="outline">What's new?</Button>
        </div>

        {dashboardLoading ? <Skeleton className="h-48 w-full" /> : (
            <Card>
                <CardContent className="p-4">
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                        {topRowStats.map((stat, index) => <StatCard key={index} {...stat} />)}
                    </div>
                    <Separator className="my-4" />
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                        {bottomRowStats.map((stat, index) => <StatCard key={index} {...stat} />)}
                    </div>
                </CardContent>
            </Card>
        )}

        {dashboardLoading ? <Skeleton className="h-96 w-full" /> : (
            <Card>
                <CardHeader>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <CardTitle>Activity Log</CardTitle>
                        
                        <div className="flex flex-wrap items-center gap-4">
                            <div className="flex flex-col gap-1.5">
                                <Label className="text-[10px] uppercase font-bold text-muted-foreground">Date</Label>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" size="sm" className={cn("h-8 justify-start text-left font-normal w-[140px]", !dateFilter && "text-muted-foreground")}>
                                            <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                                            {dateFilter ? format(dateFilter, "MMM d, yyyy") : <span>Pick date</span>}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                        <Calendar mode="single" selected={dateFilter} onSelect={setDateFilter} initialFocus />
                                    </PopoverContent>
                                </Popover>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <Label className="text-[10px] uppercase font-bold text-muted-foreground">Type</Label>
                                <Select value={typeFilter} onValueChange={setTypeFilter}>
                                    <SelectTrigger className="h-8 w-[130px] text-xs">
                                        <SelectValue placeholder="All Types" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Types</SelectItem>
                                        <SelectItem value="asset_parts">Asset</SelectItem>
                                        <SelectItem value="licenses">License</SelectItem>
                                        <SelectItem value="accessories">Accessory</SelectItem>
                                        <SelectItem value="components">Component</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <Label className="text-[10px] uppercase font-bold text-muted-foreground">Event</Label>
                                <Select value={eventFilter} onValueChange={setEventFilter}>
                                    <SelectTrigger className="h-8 w-[120px] text-xs">
                                        <SelectValue placeholder="All Events" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Events</SelectItem>
                                        <SelectItem value="Receive">Receive</SelectItem>
                                        <SelectItem value="Issue">Issue</SelectItem>
                                        <SelectItem value="Transfer">Transfer</SelectItem>
                                        <SelectItem value="Update">Update</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {(dateFilter || typeFilter !== 'all' || eventFilter !== 'all') && (
                                <Button variant="ghost" size="sm" onClick={() => { setDateFilter(undefined); setTypeFilter('all'); setEventFilter('all'); }} className="h-8 px-2 mt-5 text-muted-foreground">
                                    <X className="h-3.5 w-3.5 mr-1" /> Clear
                                </Button>
                            )}
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>DATE</TableHead>
                                <TableHead>USER</TableHead>
                                <TableHead>TYPE</TableHead>
                                <TableHead>EVENT</TableHead>
                                <TableHead>ITEM</TableHead>
                                <TableHead>TO/FROM</TableHead>
                                <TableHead>NOTES</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredActivityLog.length > 0 ? (
                                filteredActivityLog.map((log: any, index: number) => (
                                    <TableRow key={index}>
                                        <TableCell className="text-muted-foreground text-xs">{log.date}</TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-muted-foreground/20 flex items-center justify-center text-xs font-semibold">
                                                    {log.user.substring(0,2).toUpperCase()}
                                                </div>
                                                {log.user}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-1.5">
                                                <log.typeIcon className="h-4 w-4 text-muted-foreground" />
                                                {log.type}
                                            </div>
                                        </TableCell>
                                        <TableCell>{log.event}</TableCell>
                                        <TableCell>
                                            <Link href="#" className="text-primary hover:underline">{log.item}</Link>
                                        </TableCell>
                                        <TableCell>
                                            <Link href="#" className="text-primary hover:underline">{log.toFrom}</Link>
                                        </TableCell>
                                        <TableCell className="text-muted-foreground max-w-[200px] truncate">{log.notes}</TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                                        No matching activities found.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
                <CardFooter>
                    <Button className="w-full" asChild>
                      <Link href="/reports/activity">Browse All History</Link>
                    </Button>
                </CardFooter>
            </Card>
        )}

        <div className="grid grid-cols-1 gap-6 pt-6 lg:grid-cols-2">
             {dashboardLoading ? <Skeleton className="h-32 w-full" /> : (
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium text-muted-foreground">TOTAL ASSET VALUE</CardTitle>
                    </CardHeader>
                    <CardContent>
                         {dashboardData?.totalAssetValueByCurrency && Object.keys(dashboardData.totalAssetValueByCurrency).length > 0 ? (
                            <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
                                {Object.entries(dashboardData.totalAssetValueByCurrency).map(([currency, value]: [string, any]) => (
                                    <div key={currency} className="flex items-baseline gap-2">
                                        <p className="text-3xl font-bold tracking-tight">
                                            {
                                                Number(value).toLocaleString('en-US', { 
                                                    minimumFractionDigits: (currency === 'LAK' || currency === 'THB') ? 0 : 2, 
                                                    maximumFractionDigits: (currency === 'LAK' || currency === 'THB') ? 0 : 2 
                                                })
                                            }
                                        </p>
                                        <span className="text-sm font-medium text-muted-foreground">{currency}</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                             <div className="flex items-baseline gap-2">
                                <p className="text-3xl font-bold tracking-tight">0.00</p>
                                <span className="text-sm font-medium text-muted-foreground">USD</span>
                            </div>
                        )}
                    </CardContent>
                </Card>
             )}
             {dashboardLoading ? <Skeleton className="h-32 w-full" /> : (
                <Card>
                    <CardHeader>
                        <CardTitle className="text-sm font-medium text-muted-foreground">ASSET UTILIZATION</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-3xl font-bold">{dashboardData?.assetUtilization}%</p>
                    </CardContent>
                </Card>
             )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {dashboardLoading ? <Skeleton className="h-96 w-full" /> : (
                <Card>
                    <CardHeader>
                        <CardTitle>Asset Categories</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="w-full h-[250px]">
                            <ResponsiveContainer>
                                <PieChart>
                                    <Pie data={dashboardData?.categoryData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} label>
                                        {dashboardData?.categoryData.map((entry: any, index: number) => (
                                            <Cell key={`cell-${index}`} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                    <Legend iconSize={10} verticalAlign="bottom" wrapperStyle={{paddingTop: '20px'}}/>
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Button className="w-full">Browse All</Button>
                    </CardFooter>
                </Card>
            )}
             {dashboardLoading ? <Skeleton className="h-96 w-full" /> : (
                <Card>
                    <CardHeader>
                        <CardTitle>Asset Statuses</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="w-full h-[250px]">
                            <ResponsiveContainer>
                                <PieChart>
                                    <Pie data={dashboardData?.statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} label>
                                        {dashboardData?.statusData.map((entry: any, index: number) => (
                                            <Cell key={`cell-${index}`} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                    <Legend iconSize={10} verticalAlign="bottom" wrapperStyle={{paddingTop: '20px'}}/>
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Button className="w-full">Browse All</Button>
                    </CardFooter>
                </Card>
             )}
        </div>
      </div>
      <Dialog open={isLowStockDialogOpen} onOpenChange={setIsLowStockDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Low Stock</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-6 -mr-6">
                {dashboardData?.lowStockItems?.length > 0 ? (
                    dashboardData.lowStockItems.map((item: any, index: number) => (
                        <div key={index} className="space-y-1">
                            <Link href={item.href} className="font-medium text-primary hover:underline flex items-center gap-2">
                                <Package className="h-4 w-4" />
                                {item.name}
                            </Link>
                            <p className="text-sm text-muted-foreground pl-6">Minimum Quantity: {item.minQty}</p>
                            <p className="text-sm text-muted-foreground pl-6">Available: {item.available}</p>
                        </div>
                    ))
                ) : (
                    <p className="text-sm text-muted-foreground">No items are currently low on stock.</p>
                )}
            </div>
        </DialogContent>
    </Dialog>
    </AppLayout>
  );
}
