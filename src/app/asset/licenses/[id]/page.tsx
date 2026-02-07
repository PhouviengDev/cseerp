
'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { License, LicenseAssignment, Category, Department, Location, Employee, SparePart, Transaction } from '@/types';
import { TransactionType } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2, Download, User, HardDrive, Upload, Search } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format, formatDistanceToNowStrict, isPast, differenceInMonths } from 'date-fns';
import { Progress } from '@/components/ui/progress';
import { AssignLicenseDialog } from '@/components/AssignLicenseDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';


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
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [history, setHistory] = useState<Transaction[]>([]);
  const [isAssignDialogOpen, setAssignDialogOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [changelogPage, setChangelogPage] = useState(1);
  const [changelogRowsPerPage, setChangelogRowsPerPage] = useState(10);
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();

  const licenseId = params.id as string;

  const fetchLicenseData = async () => {
    if (!licenseId) return;
    setLoading(true);
    try {
      const [
        { data, error },
        { data: empData, error: empErr },
        { data: assetData, error: assetErr },
        { data: historyData, error: historyError }
      ] = await Promise.all([
        supabase
          .from('licenses')
          .select('*, categories(*), departments(*), locations(*), license_assignments(*)')
          .eq('id', licenseId)
          .single(),
        supabase.from('employees').select('*'),
        supabase.from('asset_parts').select('id, asset_name, serial_number'),
        supabase.from('transactions').select('*').eq('item_code', licenseId).eq('part_type', 'licenses').order('created_at', { ascending: false })
      ]);

      if (error) throw error;
      if (empErr) throw empErr;
      if (assetErr) throw assetErr;
      if (historyError) throw historyError;

      setLicense(data as LicenseWithRelations);
      setEmployees(empData || []);
      setAssets(assetData || []);
      setHistory(historyData || []);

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
    fetchLicenseData();
    setAssignDialogOpen(false);
  };
  
  const assignedSeats = license?.license_assignments?.length || 0;
  const totalSeats = license?.total_seats || 0;
  const availableSeats = totalSeats - assignedSeats;
  
  const paginatedAssignments = useMemo(() => {
    if (!license?.license_assignments) return [];
    const startIndex = (page - 1) * rowsPerPage;
    return license.license_assignments.slice(startIndex, startIndex + rowsPerPage);
  }, [license?.license_assignments, page, rowsPerPage]);
  
  const paginatedHistory = history.slice(
    (changelogPage - 1) * changelogRowsPerPage,
    changelogPage * changelogRowsPerPage
  );
  const totalChangelogPages = Math.ceil(history.length / changelogRowsPerPage);

  const totalPages = Math.ceil(assignedSeats / rowsPerPage);

  const userEmailMap = useMemo(() => {
    if (!employees.length) return new Map();
    const map = new Map<string, string>();
    employees.forEach(e => {
        if(e.user_id) map.set(e.user_id, e.name);
    });
    // Fallback for current user
    if(session?.user && !map.has(session.user.id)) {
        map.set(session.user.id, session.user.email!);
    }
    return map;
  }, [employees, session]);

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
  
  const expirationDate = license.expiration_date ? new Date(license.expiration_date) : null;
  const isExpired = expirationDate ? isPast(expirationDate) : false;

  // Depreciation Calculation
  const depreciationDuration = 18; 
  const minimumValue = 0;
  const purchaseDateForDep = license.purchase_date ? new Date(license.purchase_date) : null;
  const purchaseCost = license.purchase_cost || 0;

  let monthsPassed = 0;
  if (purchaseDateForDep) {
    monthsPassed = Math.max(0, differenceInMonths(new Date(), purchaseDateForDep));
  }
  
  const depreciableValue = Math.max(0, purchaseCost - minimumValue);
  const monthlyDepreciation = depreciationDuration > 0 ? depreciableValue / depreciationDuration : 0;

  const totalDepreciated = Math.min(depreciableValue, monthlyDepreciation * monthsPassed);
  const currentValue = purchaseCost - totalDepreciated;
  const monthsLeft = Math.max(0, depreciationDuration - monthsPassed);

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
                <TabsTrigger value="checkoutLog">Checkout Log</TabsTrigger>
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
                     <div className="mt-8 pt-6 border-t">
                        <h4 className="font-semibold mb-4 text-lg">Depreciation</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                            <div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Depreciation</span><span className="font-medium">{license.name} Depreciation</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Duration</span><span className="font-medium">{depreciationDuration} months</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Minimum Value</span><span className="font-medium">USD {minimumValue.toFixed(2)}</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Purchase Cost</span><span className="font-medium">USD {purchaseCost.toFixed(2)}</span></div>
                            </div>
                            <div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Current Value</span><span className="font-medium">USD {currentValue.toFixed(2)}</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Depreciated</span><span className="font-medium">USD {totalDepreciated.toFixed(2)}</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Monthly Depreciation</span><span className="font-medium">USD {monthlyDepreciation.toFixed(2)}</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Months Left</span><span className="font-medium">{monthsLeft}</span></div>
                            </div>
                        </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
               <TabsContent value="seats" className="mt-4">
                 <Card>
                    <CardHeader>
                        <CardTitle>Seats</CardTitle>
                        <CardDescription>{assignedSeats} out of {totalSeats} seats currently in use.</CardDescription>
                        <div className="flex gap-2 pt-2">
                            <Button onClick={() => setAssignDialogOpen(true)} disabled={availableSeats <= 0} className="bg-green-600 hover:bg-green-700 text-white">
                                &gt; Checkout
                            </Button>
                            <Button variant="secondary" disabled>&lt; Bulk Checkin All</Button>
                            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4" /> Export</Button>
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
                                {paginatedAssignments.length > 0 ? (
                                    paginatedAssignments.map((assignment) => {
                                        const checkedOutTo = assignment.employee_name 
                                            ? { name: assignment.employee_name, type: 'Person' }
                                            : { name: assets.find(a => a.id === assignment.asset_id)?.asset_name || `Asset ${assignment.asset_id?.substring(0,8)}`, type: 'Asset' };

                                        return (
                                            <TableRow key={assignment.id}>
                                                <TableCell>{format(new Date(assignment.created_at), 'PPP')}</TableCell>
                                                <TableCell>N/A</TableCell> {/* No expected return date in schema */}
                                                <TableCell>{assignment.user_id ? userEmailMap.get(assignment.user_id) || 'N/A' : 'N/A'}</TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-2">
                                                        {checkedOutTo.type === 'Person' ? <User className="h-4 w-4"/> : <HardDrive className="h-4 w-4"/>}
                                                        {checkedOutTo.name}
                                                    </div>
                                                </TableCell>
                                                <TableCell>{assignment.notes || '-'}</TableCell>
                                                <TableCell>
                                                    <Button size="sm" variant="outline" onClick={() => setAssignDialogOpen(true)}>&lt;</Button>
                                                </TableCell>
                                                <TableCell>Yes</TableCell>
                                                <TableCell>-</TableCell>
                                                <TableCell>Enabled</TableCell>
                                                <TableCell>No</TableCell>
                                            </TableRow>
                                        )
                                    })
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={10} className="h-24 text-center">No seats currently checked out.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                        <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
                            <div>
                                Show{' '}
                                <Input
                                    type="number"
                                    value={rowsPerPage}
                                    onChange={(e) => {
                                        const value = parseInt(e.target.value, 10);
                                        if (value > 0) {
                                            setRowsPerPage(value);
                                            setPage(1);
                                        }
                                    }}
                                    className="inline-block w-16 h-8 mx-1"
                                />{' '}
                                items per page
                            </div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                                    &lt; Prev
                                </Button>
                                <span>{page} of {totalPages || 1}</span>
                                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                                    Next &gt;
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                 </Card>
              </TabsContent>
               <TabsContent value="checkoutLog" className="mt-4">
                 <Card>
                    <CardHeader>
                      <CardTitle>Checkout Log</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {history.length > 0 ? (
                        <div className="relative pl-6 after:absolute after:inset-y-0 after:left-3 after:w-px after:bg-muted-foreground/20">
                          {history.map((entry) => (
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
               <TabsContent value="history" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Change Log</CardTitle>
                  </CardHeader>
                  <CardContent>
                  <Table>
                      <TableHeader>
                          <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>User</TableHead>
                          <TableHead>Action</TableHead>
                          <TableHead>Details</TableHead>
                          </TableRow>
                      </TableHeader>
                      <TableBody>
                          {paginatedHistory.length > 0 ? (
                              paginatedHistory.map((entry) => (
                                  <TableRow key={entry.id}>
                                      <TableCell>{format(new Date(entry.created_at), 'PPP p')}</TableCell>
                                      <TableCell>{entry.transaction_type === TransactionType.Issue ? entry.issued_by : entry.received_by}</TableCell>
                                      <TableCell>
                                          <Badge variant={entry.transaction_type === TransactionType.Issue ? 'destructive' : 'success'}>
                                              {entry.transaction_type === TransactionType.Issue ? 'Checkout' : 'Check-in'}
                                          </Badge>
                                      </TableCell>
                                      <TableCell>
                                          {entry.transaction_type === TransactionType.Issue 
                                              ? `Checked out to ${entry.requested_by}` 
                                              : `Checked in from ${entry.requested_by}`}.
                                          {entry.remarks && ` Notes: ${entry.remarks}`}
                                      </TableCell>
                                  </TableRow>
                              ))
                          ) : (
                              <TableRow>
                                  <TableCell colSpan={4} className="h-24 text-center">
                                      No change history for this license.
                                  </TableCell>
                              </TableRow>
                          )}
                      </TableBody>
                    </Table>
                    <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
                        <div>
                            Show{' '}
                            <Input
                                type="number"
                                value={changelogRowsPerPage}
                                onChange={(e) => {
                                    const value = parseInt(e.target.value, 10);
                                    if (value > 0) {
                                        setChangelogRowsPerPage(value);
                                        setChangelogPage(1);
                                    }
                                }}
                                className="inline-block w-16 h-8 mx-1"
                            />{' '}
                            items per page
                        </div>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" disabled={changelogPage <= 1} onClick={() => setChangelogPage(p => p - 1)}>
                                &lt; Prev
                            </Button>
                            <span>Page {changelogPage} of {totalChangelogPages || 1}</span>
                            <Button variant="outline" size="sm" disabled={changelogPage >= totalChangelogPages} onClick={() => setChangelogPage(p => p + 1)}>
                                Next &gt;
                            </Button>
                        </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="attachments" className="mt-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Attachments</CardTitle>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Search" className="pl-8 sm:w-[200px]" />
                      </div>
                      <Button>
                        <Upload className="mr-2 h-4 w-4" />
                        Upload
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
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
                            <p>No data to show</p>
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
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
