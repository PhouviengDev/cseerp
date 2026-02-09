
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
  CardFooter,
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
} from 'lucide-react';
import type { Icon as LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { isPast, addDays, startOfToday, format } from 'date-fns';

interface StatCardProps {
  href?: string;
  icon?: LucideIcon;
  title: string;
  value: number;
  color: 'blue' | 'red';
  endIcon?: LucideIcon;
  hasCheckbox?: boolean;
}

function StatCard({ href, icon: Icon, title, value, color, endIcon: EndIcon, hasCheckbox = false }: StatCardProps) {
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

        const [assetsRes, licensesRes, transactionsRes] = await Promise.all([
          supabase.from('asset_parts').select('*, groups(*, categories(*))'),
          supabase.from('licenses').select('*'),
          supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(10),
        ]);

        if (assetsRes.error) throw assetsRes.error;
        if (licensesRes.error) throw licensesRes.error;
        if (transactionsRes.error) throw transactionsRes.error;

        const assets = assetsRes.data || [];
        const licenses = licensesRes.data || [];
        const transactions = transactionsRes.data || [];

        const dueForReturn = assets.filter(a => a.expected_return_date && !isPast(new Date(a.expected_return_date)) && new Date(a.expected_return_date) <= upcomingLimit).length;
        const overdueForReturn = assets.filter(a => a.expected_return_date && isPast(new Date(a.expected_return_date))).length;
        
        const upcomingEol = assets.filter(a => a.end_of_life_date && !isPast(new Date(a.end_of_life_date)) && new Date(a.end_of_life_date) <= upcomingLimit).length;
        const reachedEol = assets.filter(a => a.end_of_life_date && isPast(new Date(a.end_of_life_date))).length;
        
        const expiringWarranties = assets.filter(a => a.warranty_expiry && !isPast(new Date(a.warranty_expiry)) && new Date(a.warranty_expiry) <= upcomingLimit).length;
        const expiredWarranties = assets.filter(a => a.warranty_expiry && isPast(new Date(a.warranty_expiry))).length;
        
        const expiringLicenses = licenses.filter(l => l.expiration_date && !isPast(new Date(l.expiration_date)) && new Date(l.expiration_date) <= upcomingLimit).length;
        const expiredLicenses = licenses.filter(l => l.expiration_date && isPast(new Date(l.expiration_date))).length;

        // Note: These values are placeholders as the corresponding tables/logic do not exist yet.
        const upcomingAudits = 5;
        const overdueAudits = 2;
        const lowStock = 3;
        const pendingOffboarding = 3;
        
        const totalAssetValue = assets.reduce((acc, asset) => acc + (asset.purchase_value || 0), 0);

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

        const activityLog = transactions.map(log => {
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
        
        setDashboardData({
          dueForReturn, overdueForReturn, upcomingEol, reachedEol, expiringWarranties, expiredWarranties,
          expiringLicenses, expiredLicenses, upcomingAudits, overdueAudits, lowStock, pendingOffboarding,
          activityLog, totalAssetValue, assetUtilization, categoryData, statusData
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
  
  if (loading || !session) {
    return <AppLayout session={session}><div className="p-8"><Skeleton className="h-96 w-full" /></div></AppLayout>;
  }

  const topRowStats: StatCardProps[] = [
    { icon: Undo2, title: 'Due for Return', value: dashboardData?.dueForReturn || 0, color: 'blue' as const, endIcon: ChevronRight },
    { hasCheckbox: true, title: 'Upcoming Audits', value: dashboardData?.upcomingAudits || 0, color: 'blue' as const },
    { icon: CalendarClock, title: 'Upcoming EoL', value: dashboardData?.upcomingEol || 0, color: 'blue' as const, endIcon: RefreshCw },
    { icon: ShieldAlert, title: 'Expiring Warranties', value: dashboardData?.expiringWarranties || 0, color: 'blue' as const, endIcon: RefreshCw },
    { href: '/asset/licenses?filter=expiring_soon', icon: KeyRound, title: 'Expiring Licenses', value: dashboardData?.expiringLicenses || 0, color: 'blue' as const, endIcon: RefreshCw },
    { icon: Bell, title: 'Low Stock', value: dashboardData?.lowStock || 0, color: 'red' as const },
  ];

  const bottomRowStats: StatCardProps[] = [
    { icon: Undo2, title: 'Overdue for Return', value: dashboardData?.overdueForReturn || 0, color: 'red' as const, endIcon: ChevronRight },
    { hasCheckbox: true, title: 'Overdue Audits', value: dashboardData?.overdueAudits || 0, color: 'red' as const },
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
                    <CardTitle>Activity Log</CardTitle>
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
                            {dashboardData?.activityLog.map((log: any, index: number) => (
                                <TableRow key={index}>
                                    <TableCell className="text-muted-foreground text-xs">{log.date}</TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 rounded-full bg-muted-foreground/20 flex items-center justify-center text-xs">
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
                                    <TableCell className="text-muted-foreground">{log.notes}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
                <CardFooter>
                    <Button className="w-full">Browse All</Button>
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
                        <p className="text-3xl font-bold">USD {dashboardData?.totalAssetValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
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
                                    <Pie data={dashboardData?.categoryData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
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
                                    <Pie data={dashboardData?.statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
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
    </AppLayout>
  );
}
