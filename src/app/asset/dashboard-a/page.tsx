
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
} from 'lucide-react';
import type { Icon as LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';


interface StatCardProps {
  icon?: LucideIcon;
  title: string;
  value: number;
  color: 'blue' | 'red';
  endIcon?: LucideIcon;
  hasCheckbox?: boolean;
}

function StatCard({ icon: Icon, title, value, color, endIcon: EndIcon, hasCheckbox = false }: StatCardProps) {
  const badgeColor = color === 'red' ? 'destructive' : 'default';
  return (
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
}

const topRowStats: StatCardProps[] = [
  { icon: Undo2, title: 'Due for Return', value: 8, color: 'blue', endIcon: ChevronRight },
  { hasCheckbox: true, title: 'Upcoming Audits', value: 5, color: 'blue' },
  { icon: CalendarClock, title: 'Upcoming EoL', value: 3, color: 'blue', endIcon: RefreshCw },
  { icon: ShieldAlert, title: 'Expiring Warranties', value: 4, color: 'blue', endIcon: RefreshCw },
  { icon: KeyRound, title: 'Expiring Licenses', value: 1, color: 'blue', endIcon: RefreshCw },
  { icon: Bell, title: 'Low Stock', value: 3, color: 'red' },
];

const bottomRowStats: StatCardProps[] = [
  { icon: Undo2, title: 'Overdue for Return', value: 5, color: 'red', endIcon: ChevronRight },
  { hasCheckbox: true, title: 'Overdue Audits', value: 2, color: 'red' },
  { icon: CalendarClock, title: 'Reached EoL', value: 3, color: 'red', endIcon: RefreshCw },
  { icon: ShieldAlert, title: 'Expired Warranties', value: 11, color: 'red', endIcon: RefreshCw },
  { icon: KeyRound, title: 'Expired Licenses', value: 1, color: 'red', endIcon: RefreshCw },
  { icon: UserMinus, title: 'Pending Offboarding', value: 3, color: 'red' },
];

const activityLog = [
    { date: 'February 7, 2026 10:01:08 PM', user: 'Demo User', type: 'Consumable', typeIcon: Package, event: 'Update', item: 'Canon 580 PGBK Ink', toFrom: '-', notes: 'Changed Quantity from 25 to 30' },
    { date: 'February 7, 2026 10:01:08 PM', user: 'Demo User', type: 'Asset', typeIcon: Cpu, event: 'Update', item: '100003 - XPS 13"', toFrom: '-', notes: 'Changed Purchase Price from $3490 to $3495' },
    { date: 'February 7, 2026 10:01:07 PM', user: 'Demo User', type: 'Asset', typeIcon: Cpu, event: 'Update', item: '100002 - iPhone 16 Pro Max', toFrom: '-', notes: "Changed Notes from 'Remember to remove film' to 'Film has been removed.'" },
    { date: 'February 6, 2026 10:01:07 PM', user: 'Demo User', type: 'Asset', typeIcon: Cpu, event: 'Checkout', item: '100007 - Yoga 7', toFrom: 'Melony B. Ledford', notes: '-' },
    { date: 'February 6, 2026 10:01:07 PM', user: 'Demo User', type: 'Asset', typeIcon: Cpu, event: 'Checkout', item: '100010 - Macbook Pro 16"', toFrom: 'Stockholm Office', notes: '-' },
    { date: 'February 5, 2026 10:01:07 PM', user: 'Demo User', type: 'Asset', typeIcon: Cpu, event: 'Checkout', item: '100009 - Macbook Pro 16"', toFrom: 'Elliott Nolan', notes: '-' },
    { date: 'February 5, 2026 10:01:07 PM', user: 'Demo User', type: 'Asset', typeIcon: Cpu, event: 'Checkout', item: '100002 - iPhone 16 Pro Max', toFrom: 'Esta R. Ortiz', notes: '-' },
    { date: 'February 4, 2026 10:01:07 PM', user: 'Demo User', type: 'Asset', typeIcon: Cpu, event: 'Checkout', item: '100003 - XPS 13"', toFrom: 'Richard K. Cornejo', notes: '-' },
    { date: 'February 4, 2026 10:01:07 PM', user: 'Demo User', type: 'License', typeIcon: Ticket, event: 'Checkout', item: 'Final Cut Pro X', toFrom: '100021 - XPS 13"', notes: '-' },
    { date: 'February 4, 2026 10:01:06 PM', user: 'Demo User', type: 'License', typeIcon: Ticket, event: 'Checkout', item: 'Final Cut Pro X', toFrom: '100009 - Macbook Pro 16"', notes: '-' },
];

const categoryData = [
  { name: 'Laptops', value: 60 },
  { name: 'Mobile Phones', value: 25 },
  { name: 'Tablets', value: 15 },
];
const CATEGORY_COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-4))', 'hsl(var(--chart-3))'];

const statusData = [
  { name: 'Ready to Deploy', value: 45 },
  { name: 'Deployed', value: 45 },
  { name: 'Being Repaired', value: 5 },
  { name: 'Lost or Stolen', value: 5 },
];
const STATUS_COLORS = ['hsl(var(--chart-2))', 'hsl(var(--chart-4))', 'hsl(var(--chart-1))', 'hsl(var(--chart-3))'];

export default function AssetDashboardPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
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

  if (loading || !session) {
    return <AppLayout session={session}><div className="p-8">Loading...</div></AppLayout>;
  }

  return (
    <AppLayout session={session}>
       <div className="p-4 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <Button variant="outline">What's new?</Button>
        </div>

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
                        {activityLog.map((log, index) => (
                             <TableRow key={index}>
                                <TableCell className="text-muted-foreground">{log.date}</TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-full bg-muted-foreground/20 flex items-center justify-center text-xs">
                                            {log.user.substring(0,2)}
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

        <div className="grid grid-cols-1 gap-6 pt-6 lg:grid-cols-2">
            <Card>
                <CardHeader>
                    <CardTitle className="text-sm font-medium text-muted-foreground">TOTAL ASSET VALUE</CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-3xl font-bold">USD 47,491</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle className="text-sm font-medium text-muted-foreground">ASSET UTILIZATION</CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-3xl font-bold">61%</p>
                </CardContent>
            </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
                <CardHeader>
                    <CardTitle>Asset Categories</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="w-full h-[250px]">
                        <ResponsiveContainer>
                            <PieChart>
                                <Pie data={categoryData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                                    {categoryData.map((entry, index) => (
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
            <Card>
                <CardHeader>
                    <CardTitle>Asset Statuses</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="w-full h-[250px]">
                        <ResponsiveContainer>
                            <PieChart>
                                <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                                    {statusData.map((entry, index) => (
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
        </div>

      </div>
    </AppLayout>
  );
}
