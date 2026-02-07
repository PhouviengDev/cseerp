
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { License, LicenseAssignment, Category, Department, Location } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format, formatDistanceToNowStrict, isPast } from 'date-fns';
import { Progress } from '@/components/ui/progress';
import { AssignLicenseDialog } from '@/components/AssignLicenseDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';


type LicenseWithRelations = License & {
  categories: Category | null;
  departments: Department | null;
  locations: Location | null;
  license_assignments: LicenseAssignment[];
};

function LicenseDetailSkeleton() {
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
        </div>
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  );
}


export default function LicenseDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [license, setLicense] = useState<LicenseWithRelations | null>(null);
  const [isAssignDialogOpen, setAssignDialogOpen] = useState(false);
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();

  const licenseId = params.id as string;

  const fetchLicenseData = async () => {
    if (!licenseId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('licenses')
        .select('*, categories(*), departments(*), locations(*), license_assignments(*)')
        .eq('id', licenseId)
        .single();

      if (error) throw error;

      setLicense(data as LicenseWithRelations);
    } catch (error) {
      toast({
        title: 'Error fetching license details',
        description: (error as Error).message,
        variant: 'destructive',
      });
      setLicense(null);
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
      fetchLicenseData();
    }
  }, [session, licenseId]);

  const handleAssignmentChanged = () => {
    fetchLicenseData(); // Re-fetch data to show updated seat count
    setAssignDialogOpen(false);
  };
  
  if (loading || !session) {
    return <AppLayout session={session}><LicenseDetailSkeleton /></AppLayout>;
  }

  if (!license) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">License Not Found</h2>
          <p>The license you are looking for does not exist or could not be loaded.</p>
          <Button asChild className="mt-4">
            <Link href="/asset/licenses">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Licenses
            </Link>
          </Button>
        </div>
      </AppLayout>
    );
  }
  
  const assignedSeats = license.license_assignments?.length || 0;
  const totalSeats = license.total_seats;
  const availableSeats = totalSeats - assignedSeats;

  const expirationDate = license.expiration_date ? new Date(license.expiration_date) : null;
  const isExpired = expirationDate ? isPast(expirationDate) : false;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-6 space-y-4">
        <div className="text-sm text-muted-foreground">
          <Link href="/asset/licenses" className="hover:underline">Licenses</Link>
          <span className="mx-2">/</span>
          <span>Show License</span>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div className="flex items-center gap-4">
            <img src={license.image_url || `https://placehold.co/100x100?text=${license.name.substring(0,2)}`} alt={license.name || 'License'} className="w-20 h-20 object-cover rounded-md border" />
            <div>
              <h1 className="text-3xl font-bold">{license.product}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
            <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:order-2">
             <Card>
                <CardHeader>
                    <CardTitle>Seat Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Remaining</p>
                    <p className="text-2xl font-bold">{availableSeats} / {totalSeats}</p>
                    <Progress value={(assignedSeats / totalSeats) * 100} className="mt-2" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                     <Button onClick={() => setAssignDialogOpen(true)} disabled={availableSeats <= 0}>
                        &gt; Checkout
                     </Button>
                     <Button variant="secondary" onClick={() => setAssignDialogOpen(true)} disabled={assignedSeats <= 0}>
                        &lt; Checkin
                     </Button>
                  </div>
                </CardContent>
             </Card>
          </div>
          <div className="lg:col-span-2 lg:order-1">
            <Tabs defaultValue="about">
              <TabsList>
                <TabsTrigger value="about">About</TabsTrigger>
                <TabsTrigger value="seats">Seats ({assignedSeats})</TabsTrigger>
                <TabsTrigger value="changelog">Checkout Log</TabsTrigger>
                <TabsTrigger value="history">Change Log</TabsTrigger>
                <TabsTrigger value="attachments">Attachments (0)</TabsTrigger>
              </TabsList>
              <TabsContent value="about" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>About License</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                        {/* Left Column */}
                        <div>
                            <h4 className="font-semibold mb-2 text-lg">Details</h4>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">License Type</span><span className="font-medium">Dynamic</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Licensed to Name</span><span className="font-medium">{license.license_name || '-'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Licensed to Email</span><span className="font-medium">{license.license_email || '-'}</span></div>
                            <div className="flex justify-between items-start py-1.5 border-b">
                                <span className="text-muted-foreground">Expiration Date</span>
                                {expirationDate ? (
                                    <div className="text-right">
                                        {isExpired ? (
                                            <span className="font-medium text-destructive">Expired {formatDistanceToNowStrict(expirationDate, { addSuffix: true })}</span>
                                        ) : (
                                            <>
                                                <span className="font-medium">{formatDistanceToNowStrict(expirationDate, { addSuffix: true })}</span>
                                                <p className="text-xs text-muted-foreground">({format(expirationDate, 'PPP')})</p>
                                            </>
                                        )}
                                    </div>
                                ) : <span className="font-medium">N/A</span>}
                            </div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Purchase Date</span><span className="font-medium">{license.purchase_date ? format(new Date(license.purchase_date), 'PPP') : 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Purchase Cost</span><span className="font-medium">{license.purchase_cost ? `USD ${license.purchase_cost.toFixed(2)}` : 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Order Number</span><span className="font-medium">{license.order_number || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Minimum Seats</span><span className="font-medium">{license.reorder_threshold || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Auto-Renewal Enabled</span><span className="font-medium">{license.auto_renewal_enabled ? 'Yes' : 'No'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Notes</span><span className="font-medium">{license.notes || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Created</span><span className="font-medium">{format(new Date(license.created_at), 'PPP')}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Updated</span><span className="font-medium">{format(new Date(license.created_at), 'PPP')}</span></div>
                        </div>

                        {/* Right Column */}
                        <div>
                            <h4 className="font-semibold mb-2 text-lg text-transparent select-none">.</h4>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Category</span><div className="flex items-center gap-2"><span className="font-medium">{license.categories?.name || 'N/A'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Manufacturer</span><div className="flex items-center gap-2"><span className="font-medium">{license.manufacturer || 'N/A'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Supplier</span><div className="flex items-center gap-2"><span className="font-medium">{license.supplier || 'N/A'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Location</span><div className="flex items-center gap-2"><span className="font-medium">{license.locations?.name || 'N/A'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Depreciation</span><div className="flex items-center gap-2"><span className="font-medium">{license.depreciation ? `${license.depreciation}%` : 'N/A'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Department</span><div className="flex items-center gap-2"><span className="font-medium">{license.departments?.name || 'N/A'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                        </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
               <TabsContent value="seats" className="mt-4">
                 <Card><CardHeader><CardTitle>Seats</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">No seats assigned yet.</p></CardContent></Card>
              </TabsContent>
               <TabsContent value="changelog" className="mt-4">
                 <Card><CardHeader><CardTitle>Checkout Log</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">No checkout history for this license.</p></CardContent></Card>
              </TabsContent>
               <TabsContent value="history" className="mt-4">
                 <Card><CardHeader><CardTitle>Change Log</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">No change history for this license.</p></CardContent></Card>
              </TabsContent>
              <TabsContent value="attachments" className="mt-4">
                 <Card><CardHeader><CardTitle>Attachments</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">No attachments for this license.</p></CardContent></Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
      
       <Dialog open={isAssignDialogOpen} onOpenChange={setAssignDialogOpen}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
                <DialogTitle>Manage Assignments for: {license.name}</DialogTitle>
                <DialogDescription>
                    Assign this license to an asset or employee. {availableSeats} seats available.
                </DialogDescription>
            </DialogHeader>
            <AssignLicenseDialog license={license} onAssignmentChanged={handleAssignmentChanged}/>
          </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
