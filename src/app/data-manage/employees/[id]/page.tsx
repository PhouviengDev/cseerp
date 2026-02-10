'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { Employee, Location, Department, SparePart, License, Transaction } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { TransactionType } from '@/types';

type EmployeeDetails = Employee & {
  locations: Location | null;
  departments: Department | null;
  manager: Employee | null;
};

type CheckedOutItem = SparePart | License;

function EmployeeDetailSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="flex justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

export default function EmployeeDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [employee, setEmployee] = useState<EmployeeDetails | null>(null);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [accessories, setAccessories] = useState<SparePart[]>([]);
  const [licenses, setLicenses] = useState<License[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const employeeId = params.id as string;

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
      }
    };
    getSession();
  }, [router]);

  useEffect(() => {
    if (!session || !employeeId) return;

    const fetchEmployeeData = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('employees')
          .select('*, locations(*), departments(*), manager:manager_id(*)')
          .eq('id', employeeId)
          .single();

        if (error) throw error;
        setEmployee(data as any);
        
        const employeeName = data?.name;
        if (!employeeName) {
            setAssets([]);
            setAccessories([]);
            setLicenses([]);
            setTransactions([]);
            setLoading(false);
            return;
        }

        const [
            {data: assetsData},
            {data: accessoriesData},
            {data: licenseAssignmentsData},
            {data: transactionsData}
        ] = await Promise.all([
            supabase.from('asset_parts').select('*').eq('owner', employeeName),
            supabase.from('accessories').select('*').eq('owner', employeeName),
            supabase.from('license_assignments').select('*, licenses(*)').eq('employee_name', employeeName),
            supabase.from('transactions').select('*').eq('requested_by', employeeName).order('created_at', { ascending: false })
        ]);

        setAssets(assetsData || []);
        setAccessories(accessoriesData || []);
        setLicenses(licenseAssignmentsData?.map((la: any) => la.licenses).filter(Boolean) as License[] || []);
        setTransactions(transactionsData || []);

      } catch (error) {
        toast({ title: 'Error fetching employee data', description: (error as Error).message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };

    fetchEmployeeData();
  }, [session, employeeId, toast]);
  
  const getPartLink = (item: Transaction) => {
    if (!item.item_code) return '#';
    // For assets, we can't link to a specific asset from here, so we link to the product view.
    // For other part types, we assume item_code is the group identifier.
    switch(item.part_type) {
      case 'asset_parts': return `/asset/products/${item.item_code}`; 
      case 'accessories': return `/asset/accessories/${item.item_code}`;
      case 'components': return `/asset/components/${item.item_code}`;
      case 'licenses': return `/asset/licenses/${item.item_code}`;
      default: return '#';
    }
  }

  if (loading || !session) {
    return <AppLayout session={session}><EmployeeDetailSkeleton /></AppLayout>;
  }

  if (!employee) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Employee Not Found</h2>
          <Button asChild className="mt-4"><Link href="/data-manage/employees"><ArrowLeft className="mr-2 h-4 w-4" />Back to Employees</Link></Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4">
        <div className="text-sm text-muted-foreground">
          <Link href="/data-manage/employees" className="hover:underline">Employees</Link>
          <span className="mx-2">/</span>
          <span>Show Employee</span>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div>
            <h1 className="text-3xl font-bold">{employee.name}</h1>
            <p className="text-muted-foreground">Overview per {format(new Date(), 'PPP p')}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled>&lt; Bulk Checkin All</Button>
            <Button variant="outline"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
            <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
          </div>
        </div>

        <Tabs defaultValue="about">
          <TabsList>
            <TabsTrigger value="about">About</TabsTrigger>
            <TabsTrigger value="checkout">Checkout Log</TabsTrigger>
            <TabsTrigger value="assets">Assets ({assets.length})</TabsTrigger>
            <TabsTrigger value="accessories">Accessories ({accessories.length})</TabsTrigger>
            <TabsTrigger value="consumables">Consumables (0)</TabsTrigger>
            <TabsTrigger value="licenses">Licenses ({licenses.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="about" className="mt-4">
            <Card>
              <CardHeader><CardTitle>About Employee</CardTitle></CardHeader>
              <CardContent>
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                  <div>
                    <h4 className="font-semibold mb-2 text-lg">Details</h4>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Email Address</span><span className="font-medium text-primary">{employee.email}</span></div>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Title</span><span className="font-medium">{employee.title || '-'}</span></div>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Notes</span><span className="font-medium">{employee.notes || '-'}</span></div>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Badge Number</span><span className="font-medium">{employee.badge_number || '-'}</span></div>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Created</span><span className="font-medium">{format(new Date(employee.created_at), 'PPP')}</span></div>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Updated</span><span className="font-medium">{format(new Date(employee.created_at), 'PPP')}</span></div>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2 text-lg text-transparent select-none">.</h4>
                    <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Location</span><div className="flex items-center gap-2"><span className="font-medium text-primary">{employee.locations?.name || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                    <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Department</span><div className="flex items-center gap-2"><span className="font-medium text-primary">{employee.departments?.name || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                    <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Manager</span><div className="flex items-center gap-2"><span className="font-medium text-primary">{employee.manager?.name || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="checkout" className="mt-4">
            <Card>
              <CardHeader><CardTitle>Checkout Log</CardTitle></CardHeader>
              <CardContent>
                {transactions.length > 0 ? (
                  <div className="relative pl-6 after:absolute after:inset-y-0 after:left-3 after:w-px after:bg-muted-foreground/20">
                    {transactions.filter(t => t.transaction_type === TransactionType.Issue).map((entry) => (
                      <div key={entry.id} className="relative mb-8 grid grid-cols-[auto_1fr] items-start gap-x-4">
                        <div className="relative z-10 flex size-3 items-center justify-center">
                          <div className="size-2 rounded-full bg-muted-foreground" />
                        </div>
                        <div className="space-y-1.5">
                            <p className="font-semibold">
                              Checked out{' '}
                              <Link href={getPartLink(entry) || '#'} className="text-primary hover:underline">
                                {entry.item_code} - {entry.item_name}
                              </Link>
                            </p>
                           <div className="text-sm text-muted-foreground space-y-1">
                                <p>Checkout Date: {entry.issue_date ? format(new Date(entry.issue_date), 'PPP') : 'N/A'}</p>
                                <p>Notes: {entry.remarks || '-'}</p>
                                <p>User: {entry.issued_by || 'N/A'}</p>
                            </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No checkout history available.</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="assets" className="mt-4"><Card><CardHeader><CardTitle>Assets</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">No assets checked out to this employee.</p></CardContent></Card></TabsContent>
          <TabsContent value="accessories" className="mt-4"><Card><CardHeader><CardTitle>Accessories</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">No accessories checked out to this employee.</p></CardContent></Card></TabsContent>
          <TabsContent value="consumables" className="mt-4"><Card><CardHeader><CardTitle>Consumables</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">No consumables checked out to this employee.</p></CardContent></Card></TabsContent>
          <TabsContent value="licenses" className="mt-4"><Card><CardHeader><CardTitle>Licenses</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">No licenses assigned to this employee.</p></CardContent></Card></TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
