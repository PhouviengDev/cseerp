
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, Department } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2, Clone, Printer, User, MapPin } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { CheckinForm } from '@/components/CheckinForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

// Define a more detailed type for the asset
type Asset = SparePart & {
  locations: Location | null;
  departments: Department | null;
};

function AssetDetailSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="flex justify-between">
        <div className="flex items-center gap-4">
          <Skeleton className="h-24 w-24" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-5 w-40" />
          </div>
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

const QrCodePlaceholder = () => (
    <div className="w-24 h-24 p-1 border bg-white">
        <div className="w-full h-full grid grid-cols-5 grid-rows-5 gap-[2px]">
            {Array.from({ length: 25 }).map((_, i) => (
                <div key={i} className={`w-full h-full ${Math.random() > 0.5 ? 'bg-black' : 'bg-white'}`}></div>
            ))}
        </div>
    </div>
);


export default function AssetDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const [isCheckinOpen, setCheckinOpen] = useState(false);


  const assetId = params.id as string;

  const fetchAssetData = async () => {
      if (!assetId) return;
      setLoading(true);
      try {
          const [assetRes, locationsRes] = await Promise.all([
              supabase
                  .from('asset_parts')
                  .select('*, locations(*), departments(*), types(name), groups(name, categories(name))')
                  .eq('id', assetId)
                  .single(),
              supabase.from('locations').select('*')
          ]);
          
          const { data: assetData, error: assetError } = assetRes;
          if (assetError) throw assetError;

          const { data: locationsData, error: locationsError } = locationsRes;
          if (locationsError) throw locationsError;

          setAsset(assetData as Asset);
          setLocations(locationsData || []);

      } catch (error) {
        toast({
          title: 'Error fetching asset details',
          description: (error as Error).message,
          variant: 'destructive',
        });
        setAsset(null);
      } finally {
        setLoading(false);
      }
  };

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
    if (session) {
      fetchAssetData();
    }
  }, [session, assetId]);

  const handleCheckin = () => {
    fetchAssetData(); // Re-fetch asset data to show updated status
    setCheckinOpen(false);
  };

  if (loading || !session) {
    return <AppLayout session={session}><AssetDetailSkeleton /></AppLayout>;
  }

  if (!asset) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Asset Not Found</h2>
          <p>The asset you are looking for does not exist or could not be loaded.</p>
          <Button asChild className="mt-4">
            <Link href="/asset">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Assets
            </Link>
          </Button>
        </div>
      </AppLayout>
    );
  }

  const isDeployed = !!asset.owner;
  const isLocationOwner = locations.some(loc => loc.name === asset.owner);

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-6 space-y-4">
        <div className="text-sm text-muted-foreground">
          <Link href="/asset" className="hover:underline">Assets</Link>
          <span className="mx-2">/</span>
          <span>Show Asset</span>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div className="flex items-center gap-4">
            <img src={asset.image_url || 'https://placehold.co/100'} alt={asset.item_name || 'Asset'} className="w-20 h-20 object-cover rounded-md border" />
            <div>
              <h1 className="text-3xl font-bold">{asset.item_name}</h1>
              <p className="text-muted-foreground">
                Asset ID: {asset.id.substring(0, 8)} | Asset Name: {asset.asset_name || 'N/A'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline"><Clone className="mr-2 h-4 w-4" /> Clone</Button>
            <Button variant="outline"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
            <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Tabs defaultValue="about">
              <TabsList>
                <TabsTrigger value="about">About</TabsTrigger>
                <TabsTrigger value="checkout">Checkout Log</TabsTrigger>
                <TabsTrigger value="changelog">Change Log</TabsTrigger>
                <TabsTrigger value="components">Components</TabsTrigger>
                <TabsTrigger value="licenses">Licenses</TabsTrigger>
                <TabsTrigger value="audits">Audits</TabsTrigger>
                <TabsTrigger value="maintenances">Maintenances</TabsTrigger>
                <TabsTrigger value="attachments">Attachments</TabsTrigger>
              </TabsList>
              <TabsContent value="about" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>About Asset</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 gap-8">
                       <div className="flex gap-4 items-center p-4 border rounded-lg bg-muted/50">
                           <QrCodePlaceholder />
                            <div className="text-sm font-mono">
                                <p>{asset.serial_number || 'N/A'}</p>
                                <p>{asset.id.substring(0,8)}</p>
                                <p className="text-muted-foreground">Property of Demo Company</p>
                            </div>
                       </div>
                       <div className="space-y-4">
                           <Button variant="outline" className="w-full"><Printer className="mr-2 h-4 w-4" /> Print</Button>
                           <p className="text-xs text-muted-foreground">
                            Tip: To print labels in bulk, go to the main Assets table, select the checkboxes of the assets you want to print labels for and click on the Print button that appears.
                           </p>
                       </div>
                    </div>
                    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 text-sm">
                        <div>
                            <h4 className="font-semibold mb-2">Details</h4>
                             <div className="flex justify-between py-1 border-b"><span>Serial Number</span><span className="font-medium">{asset.serial_number || 'N/A'}</span></div>
                        </div>
                         <div>
                            <h4 className="font-semibold mb-2">Product</h4>
                             <div className="flex justify-between py-1 border-b"><span>{asset.item_name}</span><Button variant="link" size="sm" className="p-0 h-auto">Edit</Button></div>
                        </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              {/* Other Tabs Content... */}
            </Tabs>
          </div>

          <div>
             <Card>
                <CardHeader>
                    <CardTitle>Current Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {isDeployed ? (
                        <>
                         <div className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-sm font-medium text-primary">
                            <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                            <span>Deployed</span>
                         </div>
                         <div className="text-sm space-y-1">
                            <p className="text-muted-foreground">To:</p>
                            <p className="font-semibold flex items-center gap-2">
                               {isLocationOwner ? <MapPin className="h-4 w-4" /> : <User className="h-4 w-4" />}
                               {asset.owner}
                            </p>
                         </div>
                          <div className="text-sm space-y-1">
                            <p className="text-muted-foreground">Due Back:</p>
                            <p className="font-semibold">Indefinite <button><Edit className="h-3 w-3 text-muted-foreground"/></button></p>
                         </div>
                         <Button className="w-full" onClick={() => setCheckinOpen(true)}>
                            &lt; Checkin
                         </Button>
                        </>
                    ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-md bg-chart-2/10 px-2 py-1 text-sm font-medium text-chart-2">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-chart-2" />
                          <span>{asset.status || 'Ready to Deploy'}</span>
                        </div>
                    )}
                </CardContent>
             </Card>
          </div>
        </div>
      </div>
      {/* Check-in Dialog */}
      <Dialog open={isCheckinOpen} onOpenChange={setCheckinOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Check-in Asset: {asset.item_name}</DialogTitle>
              <DialogDescription>Review the current checkout details and check the asset back into inventory.</DialogDescription>
            </DialogHeader>
            <CheckinForm part={asset} onCheckin={handleCheckin} />
          </DialogContent>
        </Dialog>
    </AppLayout>
  );
}
