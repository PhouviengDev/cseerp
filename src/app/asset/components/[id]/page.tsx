'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, Transaction } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2, Copy, Printer, Download, Upload } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { CheckoutForm } from '@/components/CheckoutForm';
import { CheckinForm } from '@/components/CheckinForm';
import { TransactionType } from '@/types';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';

const formatCurrency = (amount: number | null | undefined, currency?: string | null) => {
    if (amount == null) amount = 0;
    if (currency === 'LAK') {
        return `${amount.toLocaleString('en-US')} ₭`;
    }
    if (currency === 'THB') {
        return `${amount.toLocaleString('en-US')} ฿`;
    }
    return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

type Component = SparePart & {
  read_write_speed?: string;
};

type ComponentTypeDetails = Component & {
  components: Component[];
  total_count: number;
  available_count: number;
};

function ComponentDetailSkeleton() {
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

export default function ComponentDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [componentType, setComponentType] = useState<ComponentTypeDetails | null>(null);
  const [history, setHistory] = useState<Transaction[]>([]);
  const [selectedComponent, setSelectedComponent] = useState<Component | null>(null);
  const [isCheckoutOpen, setCheckoutOpen] = useState(false);
  const [isCheckinOpen, setCheckinOpen] = useState(false);
  const [activeCheckoutsPage, setActiveCheckoutsPage] = useState(1);
  const [checkoutLogPage, setCheckoutLogPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [changelogPage, setChangelogPage] = useState(1);
  const [changelogRowsPerPage, setChangelogRowsPerPage] = useState(10);
  
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const itemCode = params.id as string;

  const fetchComponentData = async () => {
      if (!itemCode || !session) return;
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('components')
          .select('*, groups(*, categories(*)), departments(name), locations(name)')
          .eq('item_code', itemCode);

        if (error) throw error;
        if (!data || data.length === 0) {
          throw new Error('Component not found');
        }
        
        const { data: historyData, error: historyError } = await supabase
            .from('transactions')
            .select('*')
            .eq('item_code', itemCode)
            .eq('part_type', 'components')
            .order('created_at', { ascending: false });
        if(historyError) throw historyError;

        const representative = data[0];
        const total_count = data.length;
        const available_count = data.filter(comp => !comp.owner).length;

        setComponentType({
          ...(representative as Component),
          components: data as Component[],
          total_count,
          available_count
        });
        setHistory(historyData || []);

      } catch (error) {
          toast({
          title: 'Error fetching component details',
          description: (error as Error).message,
          variant: 'destructive',
          });
          setComponentType(null);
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
      fetchComponentData();
    }
  }, [session, itemCode]);
  
  const handleActionComplete = () => {
    fetchComponentData();
    setCheckoutOpen(false);
    setCheckinOpen(false);
    setSelectedComponent(null);
  };
  
  const openCheckoutDialog = () => {
    if (!componentType) return;
    const itemToCheckOut = componentType.components.find(comp => !comp.owner);
    if (itemToCheckOut) {
      setSelectedComponent(itemToCheckOut);
      setCheckoutOpen(true);
    } else {
      toast({ title: 'No available items', description: 'All items of this type are currently checked out.', variant: 'destructive' });
    }
  };

  const openCheckinDialog = (component: Component) => {
    setSelectedComponent(component);
    setCheckinOpen(true);
  };
  
  const activeCheckouts = useMemo(() => {
    if (!componentType) return [];
    return componentType.components.filter(comp => !!comp.owner);
  }, [componentType]);

  const paginatedActiveCheckouts = activeCheckouts.slice(
    (activeCheckoutsPage - 1) * rowsPerPage,
    activeCheckoutsPage * rowsPerPage
  );

  const totalActiveCheckoutPages = Math.ceil(activeCheckouts.length / rowsPerPage);

  const checkoutLog = useMemo(() => {
    if (!history) return [];
    const checkouts = history.filter(tx => tx.transaction_type === TransactionType.Issue);
    const checkinsMutable = [...history.filter(tx => tx.transaction_type === TransactionType.Receive)].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

    return checkouts.map(checkout => {
        const checkinIndex = checkinsMutable.findIndex(checkin =>
            checkin.requested_by === checkout.requested_by &&
            new Date(checkin.created_at) > new Date(checkout.created_at)
        );

        let correspondingCheckin: Transaction | null = null;
        if (checkinIndex !== -1) {
            correspondingCheckin = checkinsMutable[checkinIndex];
            checkinsMutable.splice(checkinIndex, 1);
        }

        return { checkout, checkin: correspondingCheckin };
    });
  }, [history]);
  
  const paginatedCheckoutLog = checkoutLog.slice(
    (checkoutLogPage - 1) * rowsPerPage,
    checkoutLogPage * rowsPerPage
  );
  const totalCheckoutLogPages = Math.ceil(checkoutLog.length / rowsPerPage);

  const paginatedHistory = history.slice(
    (changelogPage - 1) * changelogRowsPerPage,
    changelogPage * changelogRowsPerPage
  );
  const totalChangelogPages = Math.ceil(history.length / changelogRowsPerPage);


  if (loading || !session) {
    return <AppLayout session={session}><ComponentDetailSkeleton /></AppLayout>;
  }
  
  if (!componentType) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Component Not Found</h2>
          <p>The component you are looking for does not exist or could not be loaded.</p>
          <Button asChild className="mt-4">
            <Link href="/asset/components">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Components
            </Link>
          </Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-6 space-y-4">
        <div className="text-sm text-muted-foreground">
          <Link href="/asset/components" className="hover:underline">Components</Link>
          <span className="mx-2">/</span>
          <span>{componentType.item_name}</span>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div className="flex items-center gap-4">
            <img src={componentType.image_url || 'https://placehold.co/100'} alt={componentType.item_name || 'Component'} className="w-20 h-20 object-cover rounded-md border" />
            <div>
              <h1 className="text-3xl font-bold">{componentType.item_name}</h1>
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
                    <CardTitle>Inventory Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Remaining</p>
                    <p className="text-2xl font-bold">{componentType.available_count} / {componentType.total_count}</p>
                    <Progress value={(componentType.available_count / componentType.total_count) * 100} className="mt-2" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                     <Button onClick={openCheckoutDialog} disabled={componentType.available_count === 0}>
                        &gt; Checkout
                     </Button>
                     <Button variant="secondary" onClick={() => {
                        const itemToCheckIn = componentType.components.find(comp => !!comp.owner);
                        if (itemToCheckIn) {
                          openCheckinDialog(itemToCheckIn);
                        } else {
                          toast({ title: 'No items to check in', description: 'No items of this type are currently checked out.', variant: 'destructive' });
                        }
                     }} disabled={componentType.available_count === componentType.total_count}>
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
                <TabsTrigger value="activeCheckouts">Active Checkouts ({activeCheckouts.length})</TabsTrigger>
                <TabsTrigger value="checkoutLog">Checkout Log</TabsTrigger>
                <TabsTrigger value="changelog">Change Log</TabsTrigger>
                <TabsTrigger value="attachments">Attachments (0)</TabsTrigger>
              </TabsList>
              <TabsContent value="about" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>About Component</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                        {/* Left Column */}
                        <div>
                            <h4 className="font-semibold mb-2 text-lg">Details</h4>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Model Number</span><span className="font-medium">{componentType.model_number || '-'}</span></div>
                             <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Read/Write Speed</span><span className="font-medium">{componentType.read_write_speed || '-'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Purchase Date</span><span className="font-medium">{componentType.purchase_date ? format(new Date(componentType.purchase_date), 'PPP') : '-'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Purchase Cost</span><span className="font-medium">{componentType.purchase_value ? formatCurrency(componentType.purchase_value, componentType.original_currency) : '-'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Order Number</span><span className="font-medium">{componentType.order_number || '-'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Minimum Quantity</span><span className="font-medium">{componentType.minimum_quantity || '-'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Notes</span><span className="font-medium">{componentType.notes || '-'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Created</span><span className="font-medium">{format(new Date(componentType.created_at), 'PPP')}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Updated</span><span className="font-medium">{format(new Date(componentType.created_at), 'PPP')}</span></div>
                        </div>

                        {/* Right Column */}
                        <div>
                            <h4 className="font-semibold mb-2 text-lg text-transparent select-none">.</h4>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Category</span><span className="font-medium">{componentType.groups?.categories?.name || '-'}</span></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Manufacturer</span><span className="font-medium">{componentType.manufacturer || '-'}</span></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Supplier</span><span className="font-medium">{componentType.supplier || '-'}</span></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Default Location</span><span className="font-medium">{componentType.locations?.name || '-'}</span></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Department</span><span className="font-medium">{componentType.departments?.name || '-'}</span></div>
                        </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
               <TabsContent value="activeCheckouts" className="mt-4">
                 <Card>
                    <CardHeader>
                        <CardTitle>Active Checkouts</CardTitle>
                        <CardDescription>
                            {activeCheckouts.length} out of {componentType.total_count} items currently in use.
                        </CardDescription>
                        <div className="flex gap-2 pt-2">
                            <Button onClick={openCheckoutDialog} disabled={componentType.available_count === 0} className="bg-green-600 hover:bg-green-700 text-white">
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
                                {paginatedActiveCheckouts.length > 0 ? (
                                    paginatedActiveCheckouts.map(item => {
                                        const checkoutTx = history.find(tx => tx.transaction_type === TransactionType.Issue && tx.requested_by === item.owner);
                                        return (
                                            <TableRow key={item.id}>
                                                <TableCell>{checkoutTx ? format(new Date(checkoutTx.created_at), 'PPP') : '-'}</TableCell>
                                                <TableCell>{item.expected_return_date ? <div className="flex items-center gap-1">{format(new Date(item.expected_return_date), 'PPP')} <Edit className="h-3 w-3 cursor-pointer text-muted-foreground"/></div> : 'N/A'}</TableCell>
                                                <TableCell>{checkoutTx?.issued_by || 'N/A'}</TableCell>
                                                <TableCell>{item.owner}</TableCell>
                                                <TableCell>{checkoutTx?.remarks || '-'}</TableCell>
                                                <TableCell><Button size="sm" onClick={() => openCheckinDialog(item)}>&lt;</Button></TableCell>
                                                <TableCell>Yes</TableCell>
                                                <TableCell>-</TableCell>
                                                <TableCell>Enabled</TableCell>
                                                <TableCell>No</TableCell>
                                            </TableRow>
                                        );
                                    })
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={10} className="h-24 text-center">No items are currently checked out.</TableCell>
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
                                            setActiveCheckoutsPage(1);
                                        }
                                    }}
                                    className="inline-block w-16 h-8 mx-1"
                                />{' '}
                                items per page
                            </div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="sm" disabled={activeCheckoutsPage <= 1} onClick={() => setActiveCheckoutsPage(p => p - 1)}>
                                    &lt; Prev
                                </Button>
                                <span>{activeCheckoutsPage} of {totalActiveCheckoutPages}</span>
                                <Button variant="outline" size="sm" disabled={activeCheckoutsPage >= totalActiveCheckoutPages} onClick={() => setActiveCheckoutsPage(p => p + 1)}>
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
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>CHECKOUT DATE</TableHead>
                                    <TableHead>CHECKOUT USER</TableHead>
                                    <TableHead>CHECKED OUT TO</TableHead>
                                    <TableHead>CHECKOUT NOTES</TableHead>
                                    <TableHead>CHECKIN DATE</TableHead>
                                    <TableHead>CHECKIN USER</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {paginatedCheckoutLog.length > 0 ? (
                                    paginatedCheckoutLog.map(({ checkout, checkin }) => (
                                        <TableRow key={checkout.id}>
                                            <TableCell>{format(new Date(checkout.created_at), 'PPP')}</TableCell>
                                            <TableCell>{checkout.issued_by}</TableCell>
                                            <TableCell>{checkout.requested_by}</TableCell>
                                            <TableCell>{checkout.remarks || '-'}</TableCell>
                                            <TableCell>{checkin ? format(new Date(checkin.created_at), 'PPP') : '-'}</TableCell>
                                            <TableCell>{checkin ? checkin.received_by : '-'}</TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={6} className="h-24 text-center">No checkout history found.</TableCell>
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
                                            setCheckoutLogPage(1);
                                        }
                                    }}
                                    className="inline-block w-16 h-8 mx-1"
                                />{' '}
                                items per page
                            </div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="sm" disabled={checkoutLogPage <= 1} onClick={() => setCheckoutLogPage(p => p - 1)}>
                                    &lt; Prev
                                </Button>
                                <span>{checkoutLogPage} of {totalCheckoutLogPages}</span>
                                <Button variant="outline" size="sm" disabled={checkoutLogPage >= totalCheckoutLogPages} onClick={() => setCheckoutLogPage(p => p + 1)}>
                                    Next &gt;
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
              </TabsContent>
               <TabsContent value="changelog" className="mt-4">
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
                                              : `Received from ${entry.requested_by}`}.
                                          {entry.remarks && ` Notes: ${entry.remarks}`}
                                      </TableCell>
                                  </TableRow>
                              ))
                          ) : (
                              <TableRow>
                                  <TableCell colSpan={4} className="h-24 text-center">
                                      No change history for this component.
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
                    <Button>
                      <Upload className="mr-2 h-4 w-4" />
                      Upload
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <div className="py-8 text-center text-muted-foreground">
                      No attachments found.
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
      
       {selectedComponent && (
        <>
            <Dialog open={isCheckoutOpen} onOpenChange={setCheckoutOpen}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader><DialogTitle>Checkout: {selectedComponent.item_name}</DialogTitle><DialogDescription>Fill out the form to checkout this component.</DialogDescription></DialogHeader>
                    <CheckoutForm part={selectedComponent} onCheckout={handleActionComplete} tableName="components" />
                </DialogContent>
            </Dialog>
            <Dialog open={isCheckinOpen} onOpenChange={setCheckinOpen}>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader><DialogTitle>Check-in: {selectedComponent.item_name}</DialogTitle><DialogDescription>Check this component back into inventory.</DialogDescription></DialogHeader>
                    <CheckinForm part={selectedComponent} onCheckin={handleActionComplete} tableName="components" />
                </DialogContent>
            </Dialog>
        </>
      )}

    </AppLayout>
  );
}
