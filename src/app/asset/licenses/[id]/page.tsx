
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { License, Category, Supplier, Location, Department, LicenseAssignment, Transaction } from '@/types';
import { TransactionType } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2, Download, User, HardDrive, Search, Upload, Link as LinkIcon } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { Progress } from '@/components/ui/progress';
import { AssignLicenseDialog } from '@/components/AssignLicenseDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';

type LicenseDetails = License & {
  categories: Category | null;
  locations: Location | null;
  departments: Department | null;
  assignments: LicenseAssignment[];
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
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:order-2"><Skeleton className="h-48 w-full" /></div>
        <div className="lg:col-span-2 lg:order-1"><Skeleton className="h-96 w-full" /></div>
      </div>
    </div>
  );
}

export default function LicenseDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [license, setLicense] = useState<LicenseDetails | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isCheckoutOpen, setCheckoutOpen] = useState(false);
  const [assignmentToUnassign, setAssignmentToUnassign] = useState<LicenseAssignment | null>(null);
  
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
        .select('*, categories(*), locations(*), departments(*), license_assignments(*)')
        .eq('id', licenseId)
        .single();
      
      if (error) throw error;
      setLicense(data as any);
      
      const { data: transactionsData, error: transactionsError } = await supabase
        .from('transactions')
        .select('*')
        .eq('item_code', licenseId)
        .eq('part_type', 'licenses')
        .order('created_at', { ascending: false });

      if (transactionsError) throw transactionsError;
      setTransactions(transactionsData || []);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);
  
  useEffect(() => {
    if (session) {
      fetchLicenseData();
    }
  }, [session, licenseId]);

  const handleAssignmentChanged = () => {
    fetchLicenseData();
    setCheckoutOpen(false);
  }
  
  const handleUnassignConfirm = async () => {
    if (!assignmentToUnassign || !license) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email) {
        toast({ title: 'Not authenticated', variant: 'destructive' });
        return;
    }
    try {
        const { error } = await supabase.from('license_assignments').delete().eq('id', assignmentToUnassign.id);
        if (error) throw error;

        const checkinFrom = assignmentToUnassign.employee_name || `Asset ${assignmentToUnassign.asset_id?.substring(0,8)}`;
        await supabase.from('transactions').insert({
            transaction_type: TransactionType.Receive,
            part_type: 'licenses',
            item_code: license.id,
            item_name: license.name,
            image_url: license.image_url,
            received_quantity: 1,
            received_by: user.email,
            requested_by: checkinFrom,
            receiving_datetime: new Date().toISOString(),
            remarks: `License seat returned from ${checkinFrom}`,
            location_id: license.location_id
        });

        toast({ title: 'Success', description: 'License assignment has been removed.' });
        fetchLicenseData();
    } catch (error) {
        toast({ title: 'Error unassigning license', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setAssignmentToUnassign(null);
    }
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

  const assignedSeats = license.assignments?.length || 0;
  const availableSeats = license.total_seats - assignedSeats;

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
            <img src={license.image_url || 'https://placehold.co/100'} alt={license.name || 'License'} className="w-20 h-20 object-cover rounded-md border" />
            <div>
              <h1 className="text-3xl font-bold">{license.name}</h1>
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
                    <CardTitle>Remaining</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-2xl font-bold">{availableSeats} / {license.total_seats}</p>
                    <Progress value={(availableSeats / license.total_seats) * 100} className="mt-2" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                     <Button onClick={() => setCheckoutOpen(true)} disabled={availableSeats <= 0}>
                        &gt; Checkout
                     </Button>
                     <Button variant="secondary" onClick={() => setCheckoutOpen(true)} disabled={assignedSeats <= 0}>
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
                <TabsTrigger value="checkoutLog">Checkout Log</TabsTrigger>
                <TabsTrigger value="changelog">Change Log</TabsTrigger>
                <TabsTrigger value="attachments">Attachments (0)</TabsTrigger>
              </TabsList>
              <TabsContent value="about" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>About License</CardTitle>
                  </CardHeader>
                  <CardContent>
                     <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                        {/* Left Column */}
                        <div>
                            <h4 className="font-semibold mb-2 text-lg">Details</h4>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">License Type</span><span className="font-medium">Seat-based</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Expiration Date</span><span className="font-medium">{license.expiration_date ? format(new Date(license.expiration_date), 'PPP') : 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Purchase Date</span><span className="font-medium">{license.purchase_date ? format(new Date(license.purchase_date), 'PPP') : 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Purchase Cost</span><span className="font-medium">{license.purchase_cost ? `USD ${license.purchase_cost.toFixed(2)}` : 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Order Number</span><span className="font-medium">{license.order_number || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Minimum Seats</span><span className="font-medium">{license.reorder_threshold || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Auto-Renewal Enabled</span><span className="font-medium">{license.auto_renewal_enabled ? 'Yes' : 'No'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Notes</span><span className="font-medium">{license.notes || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Created</span><span className="font-medium">{format(new Date(license.created_at), 'PPP')}</span></div>
                        </div>

                        {/* Right Column */}
                        <div>
                             <h4 className="font-semibold mb-2 text-lg text-transparent select-none">.</h4>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Category</span><div className="flex items-center gap-2"><span className="font-medium">{license.categories?.name || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Manufacturer</span><div className="flex items-center gap-2"><span className="font-medium">{license.manufacturer || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Supplier</span><div className="flex items-center gap-2"><span className="font-medium">{license.supplier || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Location</span><div className="flex items-center gap-2"><span className="font-medium">{license.locations?.name || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Depreciation</span><div className="flex items-center gap-2"><span className="font-medium">{license.depreciation ? `${license.depreciation}%` : 'N/A'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Department</span><div className="flex items-center gap-2"><span className="font-medium">{license.departments?.name || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                        </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
               <TabsContent value="seats" className="mt-4">
                 <Card>
                    <CardHeader>
                        <CardTitle>Seats</CardTitle>
                        <CardDescription>
                            {assignedSeats} out of {license.total_seats} seats currently in use.
                        </CardDescription>
                        <div className="flex gap-2 pt-2">
                            <Button onClick={() => setCheckoutOpen(true)} className="bg-green-600 hover:bg-green-700 text-white">
                                &gt; Checkout
                            </Button>
                            <Button variant="secondary" disabled>
                                &lt; Bulk Checkin All
                            </Button>
                            <Button variant="outline" disabled>
                                <Download className="mr-2 h-4 w-4" /> Export
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent>
                       <Table>
                          <TableHeader>
                              <TableRow>
                                  <TableHead>CHECKOUT DATE</TableHead>
                                  <TableHead>EXPECTED RETURN DATE</TableHead>
                                  <TableHead>USER</TableHead>
                                  <TableHead>CHECKED OUT TO</TableHead>
                                  <TableHead>NOTES</TableHead>
                                  <TableHead>CHECKIN</TableHead>
                                  <TableHead>CONFIRMATION EMAIL SENT</TableHead>
                                  <TableHead>CONFIRMATION EMAIL NOTE</TableHead>
                                  <TableHead>DIGITAL SIGNATURE</TableHead>
                                  <TableHead>DIGITAL SIGNATURE COMPLETED</TableHead>
                              </TableRow>
                          </TableHeader>
                          <TableBody>
                              {license.assignments && license.assignments.length > 0 ? (
                                  license.assignments.map(assignment => {
                                     const issueTx = transactions
                                        .filter(tx => tx.transaction_type === 'Issue' && (tx.requested_by === assignment.employee_name || tx.requested_by === assignment.asset_id))
                                        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];

                                    return (
                                      <TableRow key={assignment.id}>
                                          <TableCell>{issueTx ? format(new Date(issueTx.created_at), 'PPP') : format(new Date(assignment.created_at), 'PPP')}</TableCell>
                                          <TableCell>N/A</TableCell>
                                          <TableCell>{issueTx?.issued_by || 'N/A'}</TableCell>
                                          <TableCell>
                                            <div className="flex items-center gap-2">
                                                {assignment.employee_name ? <User className="h-4 w-4 text-muted-foreground" /> : <HardDrive className="h-4 w-4 text-muted-foreground" />}
                                                {assignment.employee_name || assignment.asset_id?.substring(0, 8) || 'N/A'}
                                            </div>
                                          </TableCell>
                                          <TableCell>{issueTx?.remarks || '-'}</TableCell>
                                          <TableCell>
                                              <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setAssignmentToUnassign(assignment)}>&lt;</Button>
                                          </TableCell>
                                          <TableCell>Yes</TableCell>
                                          <TableCell>-</TableCell>
                                          <TableCell>
                                            <div className="flex items-center gap-1">
                                                <Checkbox checked disabled /> Enabled
                                            </div>
                                          </TableCell>
                                          <TableCell>No</TableCell>
                                      </TableRow>
                                    )
                                  })
                              ) : (
                                  <TableRow><TableCell colSpan={10} className="text-center h-24">No seats assigned.</TableCell></TableRow>
                              )}
                          </TableBody>
                      </Table>
                    </CardContent>
                 </Card>
              </TabsContent>
               <TabsContent value="checkoutLog" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Checkout Log</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {transactions.length > 0 ? (
                      <div className="relative pl-6 after:absolute after:inset-y-0 after:left-3 after:w-px after:bg-muted-foreground/20">
                        {transactions.map((entry) => (
                          <div key={entry.id} className="relative mb-8 grid grid-cols-[auto_1fr] items-start gap-x-4">
                             <div className="relative z-10 flex size-3 items-center justify-center">
                               <div className="size-2 rounded-full bg-muted-foreground" />
                             </div>
                             <div className="space-y-1.5">
                                <p className="font-semibold">
                                  {entry.transaction_type === TransactionType.Issue ? 'Checked out to' : 'Checked in from'}{' '}
                                  <span className="text-primary">{entry.requested_by || 'N/A'}</span>
                                </p>
                                <time className="text-sm text-muted-foreground">
                                  {format(new Date(entry.created_at), 'PPP p')} by {entry.issued_by || entry.received_by || 'N/A'}
                                </time>
                                <div className="text-sm text-muted-foreground">
                                  {entry.remarks ? <p>Notes: {entry.remarks}</p> : <p>Notes: -</p>}
                                  {entry.condition && <p className="mt-1">Condition: {entry.condition}</p>}
                                  {entry.photo_url && (
                                      <a href={entry.photo_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-primary hover:underline">
                                        <LinkIcon className="h-4 w-4" />
                                        View Attachment
                                      </a>
                                  )}
                                </div>
                             </div>
                           </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center text-muted-foreground py-8">
                        No checkout history for this license.
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
               <TabsContent value="changelog" className="mt-4"><Card><CardHeader><CardTitle>Change Log</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">No change history for this license.</p></CardContent></Card></TabsContent>
               <TabsContent value="attachments" className="mt-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-4">
                    <CardTitle>Attachments</CardTitle>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Search..." className="pl-10 w-full sm:w-auto" disabled />
                      </div>
                      <Button>
                        <Upload className="mr-2 h-4 w-4" />
                        Upload
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>UPLOADED</TableHead>
                            <TableHead>FILE</TableHead>
                            <TableHead>NOTES</TableHead>
                            <TableHead className="text-right">DELETE</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          <TableRow>
                            <TableCell colSpan={4} className="h-48 text-center text-muted-foreground">
                              No data to show
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
      <Dialog open={isCheckoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent>
            <DialogHeader>
            <DialogTitle>Manage Seats for: {license.name}</DialogTitle>
            <DialogDescription>
                {availableSeats} of {license.total_seats} seats available.
            </DialogDescription>
            </DialogHeader>
            <AssignLicenseDialog license={license} onAssignmentChanged={handleAssignmentChanged} />
        </DialogContent>
    </Dialog>
     <AlertDialog open={!!assignmentToUnassign} onOpenChange={() => setAssignmentToUnassign(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will check in the license from {assignmentToUnassign?.employee_name || 'the selected asset'}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUnassignConfirm}>Check-in</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
