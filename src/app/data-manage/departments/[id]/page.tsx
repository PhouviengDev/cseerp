
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { Department } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';

type DepartmentDetails = Department & {
  assets_count: number;
  accessories_count: number;
  components_count: number;
  consumables_count: number;
  licenses_count: number;
  employees_count: number;
  email?: string;
  phone?: string;
};

function DepartmentDetailSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="flex justify-between">
        <Skeleton className="h-8 w-64" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

export default function DepartmentDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [department, setDepartment] = useState<DepartmentDetails | null>(null);
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const departmentId = params.id as string;

  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
        return;
      }
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('departments')
          .select('*')
          .eq('id', departmentId)
          .single();

        if (error) throw error;

        const [
          { count: assets_count },
          { count: accessories_count },
          { count: components_count },
          // consumables table does not exist
          { count: licenses_count },
          { count: employees_count },
        ] = await Promise.all([
          supabase.from('asset_parts').select('id', { count: 'exact', head: true }).eq('department_id', departmentId),
          supabase.from('accessories').select('id', { count: 'exact', head: true }).eq('department_id', departmentId),
          supabase.from('components').select('id', { count: 'exact', head: true }).eq('department_id', departmentId),
          supabase.from('licenses').select('id', { count: 'exact', head: true }).eq('department_id', departmentId),
          supabase.from('employees').select('id', { count: 'exact', head: true }).eq('department_id', departmentId),
        ]);
        
        setDepartment({
          ...(data as Department),
          assets_count: assets_count || 0,
          accessories_count: accessories_count || 0,
          components_count: components_count || 0,
          consumables_count: 0, // Placeholder
          licenses_count: licenses_count || 0,
          employees_count: employees_count || 0,
        });
      } catch (error) {
        toast({ title: 'Error fetching department data', description: (error as Error).message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    
    getSessionAndData();
  }, [departmentId, router, toast]);

  if (loading || !session) {
    return <AppLayout session={session}><DepartmentDetailSkeleton /></AppLayout>;
  }

  if (!department) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Department Not Found</h2>
          <Button asChild className="mt-4"><Link href="/data-manage/departments"><ArrowLeft className="mr-2 h-4 w-4" />Back to Departments</Link></Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4">
        <div className="text-sm text-muted-foreground">
          <Link href="/data-manage/departments" className="hover:underline">Departments</Link>
          <span className="mx-2">/</span>
          <span>Show Department</span>
        </div>
        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <h1 className="text-3xl font-bold">{department.name}</h1>
          <div className="flex items-center gap-2">
            <Button variant="outline"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
            <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
          </div>
        </div>

        <Tabs defaultValue="about">
          <TabsList>
            <TabsTrigger value="about">About</TabsTrigger>
            <TabsTrigger value="assets">Assets ({department.assets_count})</TabsTrigger>
            <TabsTrigger value="accessories">Accessories ({department.accessories_count})</TabsTrigger>
            <TabsTrigger value="components">Components ({department.components_count})</TabsTrigger>
            <TabsTrigger value="consumables">Consumables ({department.consumables_count})</TabsTrigger>
            <TabsTrigger value="licenses">Licenses ({department.licenses_count})</TabsTrigger>
            <TabsTrigger value="employees">Employees ({department.employees_count})</TabsTrigger>
          </TabsList>
          <TabsContent value="about" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row justify-between items-center">
                <CardTitle>About Department</CardTitle>
                <Button variant="link" size="sm" className="text-primary">Edit</Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 text-sm">
                  <h4 className="font-semibold text-base">Details</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    <div><p className="text-muted-foreground">Email Address</p><p>{department.email || '-'}</p></div>
                    <div><p className="text-muted-foreground">Phone Number</p><p>{department.phone || '-'}</p></div>
                    <div><p className="text-muted-foreground">Created</p><p>{format(new Date(department.created_at!), 'PPP')}</p></div>
                    <div><p className="text-muted-foreground">Updated</p><p>{format(new Date(department.created_at!), 'PPP')}</p></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="assets" className="mt-4">
             <Card><CardHeader><CardTitle>Assets</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">Assets assigned to this department will appear here.</p></CardContent></Card>
          </TabsContent>
           <TabsContent value="accessories" className="mt-4">
            <Card><CardHeader><CardTitle>Accessories</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">Accessories assigned to this department will appear here.</p></CardContent></Card>
          </TabsContent>
           <TabsContent value="components" className="mt-4">
            <Card><CardHeader><CardTitle>Components</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">Components assigned to this department will appear here.</p></CardContent></Card>
          </TabsContent>
           <TabsContent value="consumables" className="mt-4">
            <Card><CardHeader><CardTitle>Consumables</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">Consumables assigned to this department will appear here.</p></CardContent></Card>
          </TabsContent>
           <TabsContent value="licenses" className="mt-4">
            <Card><CardHeader><CardTitle>Licenses</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">Licenses assigned to this department will appear here.</p></CardContent></Card>
          </TabsContent>
           <TabsContent value="employees" className="mt-4">
            <Card><CardHeader><CardTitle>Employees</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">Employees in this department will appear here.</p></CardContent></Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
