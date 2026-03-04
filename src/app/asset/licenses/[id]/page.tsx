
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
import { ArrowLeft, Edit, Trash2, Download, User, Monitor, Search, Upload, Link as LinkIcon } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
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
      // Fetch License with assignments
      const { data, error } = await supabase
        .from('licenses')
        .select('*, assignments:license_assignments(*)')
        .eq('id', licenseId)
        .single();
      
      if (error) throw error;
      setLicense(data as any);
      
      // Fetch historical transactions specifically for this license
      // item_code stores the license UUID for these logs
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
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
      }
    };
    getSession();
  }, [router]);
  
  useEffect(() => {
    if (session && licenseId) {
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

        const checkinFrom = assignmentToUnassign.employee_name || `Computer ${assignmentToUnassign.asset_id?.substring(0,8)}`;
        
        // Log the check-in transaction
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
        });

        toast({ title: 'Success', description: 'License seat returned' });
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
  const availableSeats = Math.max(0, license.total_seats - assignedSeats);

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
            <div className="h-20 w-20 rounded-md border bg-muted/20 flex items-center justify-center overflow-hidden">
              {license.image_url ? (
                <img src={license.image_url} alt={license.name} className="h-full w-full object-contain p-2" />
              ) : (
                <LinkIcon className="h-8 w-8 text-muted-foreground/30" />
              )}
            </div>
            <div>
              <h1 className="text-3xl font-bold">{license.name}</h1>
              <p className="text-sm text-muted-foreground">{license.product} | {license.manufacturer || 'Unknown Manufacturer'}</p>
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
                    <CardTitle className="text-lg">Seat Inventory</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between items-end">
                      <p className="text-3xl font-bold">{availableSeats}</p>
                      <p className="text-sm text-muted-foreground mb-1">of {license.total_seats} seats available</p>
                    </div>
                    <Progress value={(availableSeats / license.total_seats) * 100} className="h-2" />
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2">
                     <Button onClick={() => setCheckoutOpen(true)} disabled={availableSeats <= 0} className="w-full">
                        Checkout
                     </Button>
                     <Button variant="outline" onClick={() => setCheckoutOpen(true)} disabled={assignedSeats <= 0} className="w-full">
                        Checkin
                     </Button>
                  </div>
                </CardContent>
             </Card>
          </div>
          <div className="lg:col-span-2 lg:order-1">
            <Tabs defaultValue="about">
              <TabsList className="w-full justify-start border-b rounded-none bg-transparent h-auto p-0">
                <TabsTrigger value="about" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">About</TabsTrigger>
                <TabsTrigger value="seats" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Seats ({assignedSeats})</TabsTrigger>
                <TabsTrigger value="checkoutLog" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Checkout Log</TabsTrigger>
                <TabsTrigger value="attachments" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent">Attachments (0)</TabsTrigger>
              </TabsList>
              <TabsContent value="about" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">License Information</CardTitle>
                  </CardHeader>
                  <CardContent>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                        <div>
                            <h4 className="font-semibold mb-2 text-primary border-b pb-1">Entitlement Details</h4>
                            <div className="flex justify-between py-2 border-b last:border-0"><span className="text-muted-foreground">License Key</span><span className="font-mono font-medium">{license.license_key || 'N/A'}</span></div>
                            <div className="flex justify-between py-2 border-b last:border-0"><span className="text-muted-foreground">Expiration Date</span><span className="font-medium text-destructive">{license.expiration_date ? format(new Date(license.expiration_date), 'PPP') : 'Indefinite'}</span></div>
                            <div className="flex justify-between py-2 border-b last:border-0"><span className="text-muted-foreground">Auto-Renewal</span><span className="font-medium">{license.auto_renewal_enabled ? 'Enabled' : 'Disabled'}</span></div>
                            <div className="flex justify-between py-2 border-b last:border-0"><span className="text-muted-foreground">Reorder Threshold</span><span className="font-medium">{license.reorder_threshold || 'None'}</span></div>
                        </div>

                        <div>
                            <h4 className="font-semibold mb-2 text-primary border-b pb-1">Purchase Details</h4>
                            <div className="flex justify-between py-2 border-b last:border-0"><span className="text-muted-foreground">Purchase Date</span><span className="font-medium">{license.purchase_date ? format(new Date(license.purchase_date), 'PPP') : 'N/A'}</span></div>
                            <div className="flex justify-between py-2 border-b last:border-0"><span className="text-muted-foreground">Purchase Cost</span><span className="font-medium">{license.purchase_cost ? `${license.purchase_currency} ${license.purchase_cost.toLocaleString()}` : 'N/A'}</span></div>
                            <div className="flex justify-between py-2 border-b last:border-0"><span className="text-muted-foreground">Order Number</span><span className="font-medium">{license.order_number || 'N/A'}</span></div>
                            <div className="flex justify-between py-2 border-b last:border-0"><span className="text-muted-foreground">Supplier</span><span className="font-medium text-primary hover:underline cursor-pointer">{license.supplier || 'N/A'}</span></div>
                        </div>
                    </div>
                    {license.notes && (
                      <div className="mt-6">
                        <h4 className="font-semibold mb-2 text-primary border-b pb-1">Notes</h4>
                        <p className="text-sm text-muted-foreground bg-muted/20 p-3 rounded-md whitespace-pre-wrap">{license.notes}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
               <TabsContent value="seats" className="mt-4">
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0">
                        <div>
                          <CardTitle className="text-lg">Assigned Seats</CardTitle>
                          <CardDescription>
                              Currently assigning {assignedSeats} of {license.total_seats} available seats.
                          </CardDescription>
                        </div>
                        <div className="flex gap-2">
                            <Button size="sm" onClick={() => setCheckoutOpen(true)} className="bg-success hover:bg-success/90">
                                <User className="h-4 w-4 mr-2" /> Checkout
                            </Button>
                            <Button variant="outline" size="sm" disabled>
                                <Download className="mr-2 h-4 w-4" /> Export
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent>
                       <Table>
                          <TableHeader>
                              <TableRow>
                                  <TableHead>ASSIGNED TO</TableHead>
                                  <TableHead>TYPE</TableHead>
                                  <TableHead>DATE</TableHead>
                                  <TableHead>USER</TableHead>
                                  <TableHead className="text-right">ACTIONS</TableHead>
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
                                          <TableCell>
                                            <div className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                                                {assignment.employee_name ? <User className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
                                                {assignment.employee_name || assignment.asset_id?.substring(0, 8) || 'N/A'}
                                            </div>
                                          </TableCell>
                                          <TableCell className="text-xs text-muted-foreground">{assignment.employee_name ? 'Employee' : 'Computer'}</TableCell>
                                          <TableCell className="text-xs">{issueTx ? format(new Date(issueTx.created_at), 'PPP') : format(new Date(assignment.created_at), 'PPP')}</TableCell>
                                          <TableCell className="text-xs">{issueTx?.issued_by || 'N/A'}</TableCell>
                                          <TableCell className="text-right">
                                              <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => setAssignmentToUnassign(assignment)}><Trash2 className="h-4 w-4"/></Button>
                                          </TableCell>
                                      </TableRow>
                                    )
                                  })
                              ) : (
                                  <TableRow><TableCell colSpan={5} className="text-center h-24 text-muted-foreground">No seats assigned.</TableCell></TableRow>
                              )}
                          </TableBody>
                      </Table>
                    </CardContent>
                 </Card>
              </TabsContent>
               <TabsContent value="checkoutLog" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Checkout Log</CardTitle>
                    <CardDescription>Historical record of all seat assignments and returns.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {transactions.length > 0 ? (
                      <div className="relative pl-6 after:absolute after:inset-y-0 after:left-3 after:w-px after:bg-muted-foreground/20">
                        {transactions.map((entry) => (
                          <div key={entry.id} className="relative mb-8 grid grid-cols-[auto_1fr] items-start gap-x-4">
                             <div className={cn(
                               "relative z-10 flex size-3 items-center justify-center rounded-full ring-4 ring-background",
                               entry.transaction_type === 'Issue' ? "bg-primary" : "bg-success"
                             )} />
                             <div className="space-y-1.5">
                                <p className="font-semibold">
                                  {entry.transaction_type === TransactionType.Issue ? 'Checked out to' : 'Checked in from'}{' '}
                                  <span className="text-primary">{entry.requested_by || 'N/A'}</span>
                                </p>
                                <time className="text-sm text-muted-foreground flex items-center gap-2">
                                  {format(new Date(entry.created_at), 'PPP p')}
                                  <span className="h-1 w-1 rounded-full bg-muted-foreground/30" />
                                  by {entry.issued_by || entry.received_by || 'System'}
                                </time>
                                <div className="text-sm text-muted-foreground bg-muted/10 p-2 rounded-md border border-dashed mt-2">
                                  {entry.remarks ? <p>{entry.remarks}</p> : <p className="italic">No notes provided</p>}
                                  {entry.condition && <p className="mt-1 font-medium">Condition: {entry.condition}</p>}
                                  {entry.photo_url && (
                                      <a href={entry.photo_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-primary hover:underline font-medium">
                                        <LinkIcon className="h-3.5 w-3.5" />
                                        View Attachment
                                      </a>
                                  )}
                                </div>
                             </div>
                           </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center text-muted-foreground py-12 border-2 border-dashed rounded-lg">
                        <History className="h-8 w-8 mx-auto mb-2 opacity-20" />
                        <p>No checkout history found for this license.</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
               <TabsContent value="attachments" className="mt-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-4">
                    <CardTitle className="text-lg">Attachments</CardTitle>
                    <Button variant="outline" size="sm">
                      <Upload className="mr-2 h-4 w-4" />
                      Upload File
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <div className="rounded-md border-2 border-dashed h-48 flex flex-col items-center justify-center text-muted-foreground bg-muted/5">
                      <Upload className="h-8 w-8 mb-2 opacity-20" />
                      <p>Drop files here to upload</p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
      <Dialog open={isCheckoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-3xl">
            <DialogHeader>
            <DialogTitle>Manage Seats for: {license.name}</DialogTitle>
            <DialogDescription>
                {availableSeats} of {license.total_seats} seats available for assignment.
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
              This will check in the license from {assignmentToUnassign?.employee_name || 'the selected computer'}. This action cannot be undone and will be logged in the history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUnassignConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Check-in</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
