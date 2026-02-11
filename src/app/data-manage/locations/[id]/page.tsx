
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { Location } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';

type LocationDetails = Location & {
  assets_count: number;
  accessories_count: number;
  consumables_count: number;
  components_count: number;
  licenses_count: number;
  employees_count: number;
  checked_out_assets_count: number;
  checked_out_accessories_count: number;
  checked_out_consumables_count: number;
};

function LocationDetailSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="flex justify-between">
        <div className="flex items-center gap-4">
          <Skeleton className="h-16 w-16" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

export default function LocationDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [location, setLocation] = useState<LocationDetails | null>(null);
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const locationId = params.id as string;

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
    if (!session || !locationId) return;

    const fetchLocationData = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('locations')
          .select('*')
          .eq('id', locationId)
          .single();

        if (error) throw error;

        // Fetch counts for related items
        const [
          { count: assets_count },
          { count: accessories_count },
          { count: components_count },
          { count: licenses_count },
          { count: employees_count },
          { count: checked_out_assets_count },
          { count: checked_out_accessories_count },
        ] = await Promise.all([
          supabase.from('asset_parts').select('id', { count: 'exact', head: true }).eq('location_id', locationId),
          supabase.from('accessories').select('id', { count: 'exact', head: true }).eq('location_id', locationId),
          supabase.from('components').select('id', { count: 'exact', head: true }).eq('location_id', locationId),
          supabase.from('licenses').select('id', { count: 'exact', head: true }).eq('location_id', locationId),
          supabase.from('employees').select('id', { count: 'exact', head: true }).eq('location_id', locationId),
          supabase.from('asset_parts').select('id', { count: 'exact', head: true }).eq('location_id', locationId).not('owner', 'is', null),
          supabase.from('accessories').select('id', { count: 'exact', head: true }).eq('location_id', locationId).not('owner', 'is', null),
        ]);

        setLocation({
          ...(data as Location),
          assets_count: assets_count || 0,
          accessories_count: accessories_count || 0,
          components_count: components_count || 0,
          licenses_count: licenses_count || 0,
          employees_count: employees_count || 0,
          checked_out_assets_count: checked_out_assets_count || 0,
          checked_out_accessories_count: checked_out_accessories_count || 0,
          consumables_count: 0, // Placeholder
          checked_out_consumables_count: 0, // Placeholder
        });

      } catch (error) {
        toast({ title: 'Error fetching location data', description: (error as Error).message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    fetchLocationData();
  }, [session, locationId, toast]);

  if (loading || !session) {
    return <AppLayout session={session}><LocationDetailSkeleton /></AppLayout>;
  }

  if (!location) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Location Not Found</h2>
          <Button asChild className="mt-4"><Link href="/data-manage/locations"><ArrowLeft className="mr-2 h-4 w-4" />Back to Locations</Link></Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4">
        <div className="text-sm text-muted-foreground">
          <Link href="/data-manage/locations" className="hover:underline">Locations</Link>
          <span className="mx-2">/</span>
          <span>Show Location</span>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div className="flex items-center gap-4">
            <img src={location.image_url || 'https://placehold.co/80'} alt={location.name} className="w-16 h-16 object-cover rounded-md border" />
            <h1 className="text-3xl font-bold">{location.name}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
            <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
          </div>
        </div>

        <Tabs defaultValue="about">
          <TabsList>
            <TabsTrigger value="about">About</TabsTrigger>
            <TabsTrigger value="checkedOutAssets">Checked Out Assets ({location.checked_out_assets_count})</TabsTrigger>
            <TabsTrigger value="checkedOutAccessories">Checked Out Accessories ({location.checked_out_accessories_count})</TabsTrigger>
            <TabsTrigger value="checkedOutConsumables">Checked Out Consumables ({location.checked_out_consumables_count})</TabsTrigger>
            <TabsTrigger value="assets">Assets ({location.assets_count})</TabsTrigger>
            <TabsTrigger value="accessories">Accessories ({location.accessories_count})</TabsTrigger>
            <TabsTrigger value="consumables">Consumables ({location.consumables_count})</TabsTrigger>
            <TabsTrigger value="components">Components ({location.components_count})</TabsTrigger>
            <TabsTrigger value="licenses">Licenses ({location.licenses_count})</TabsTrigger>
            <TabsTrigger value="employees">Employees ({location.employees_count})</TabsTrigger>
          </TabsList>
          <TabsContent value="about" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row justify-between items-center">
                <CardTitle>About Location</CardTitle>
                <Button variant="link" size="sm" className="text-primary">Edit</Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 text-sm">
                  <h4 className="font-semibold text-base">Details</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    <div><p className="text-muted-foreground">Address Line 1</p><p>{location.address || '-'}</p></div>
                    <div><p className="text-muted-foreground">Address Line 2</p><p>-</p></div>
                    <div><p className="text-muted-foreground">City</p><p>{location.city || '-'}</p></div>
                    <div><p className="text-muted-foreground">Zip</p><p>{location.zip || '-'}</p></div>
                    <div><p className="text-muted-foreground">State</p><p>{location.state || '-'}</p></div>
                    <div><p className="text-muted-foreground">Country</p><p>{location.country || '-'}</p></div>
                    <div><p className="text-muted-foreground">Email Address</p><p>{location.email || '-'}</p></div>
                    <div><p className="text-muted-foreground">Phone Number</p><p>{location.phone || '-'}</p></div>
                    <div><p className="text-muted-foreground">Currency</p><p>USD</p></div>
                    <div><p className="text-muted-foreground">Guest WiFi Available</p><p>{location.guest_wifi_available ? 'Yes' : 'No'}</p></div>
                    <div><p className="text-muted-foreground">Created</p><p>{format(new Date(location.created_at), 'PPP')}</p></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="checkedOutAssets"><Card><CardContent className="p-6">Checked out assets will appear here.</CardContent></Card></TabsContent>
          <TabsContent value="checkedOutAccessories"><Card><CardContent className="p-6">Checked out accessories will appear here.</CardContent></Card></TabsContent>
          <TabsContent value="checkedOutConsumables"><Card><CardContent className="p-6">Checked out consumables will appear here.</CardContent></Card></TabsContent>
          <TabsContent value="assets"><Card><CardContent className="p-6">Assets at this location will appear here.</CardContent></Card></TabsContent>
          <TabsContent value="accessories"><Card><CardContent className="p-6">Accessories at this location will appear here.</CardContent></Card></TabsContent>
          <TabsContent value="consumables"><Card><CardContent className="p-6">Consumables at this location will appear here.</CardContent></Card></TabsContent>
          <TabsContent value="components"><Card><CardContent className="p-6">Components at this location will appear here.</CardContent></Card></TabsContent>
          <TabsContent value="licenses"><Card><CardContent className="p-6">Licenses assigned to this location will appear here.</CardContent></Card></TabsContent>
          <TabsContent value="employees"><Card><CardContent className="p-6">Employees at this location will appear here.</CardContent></Card></TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
