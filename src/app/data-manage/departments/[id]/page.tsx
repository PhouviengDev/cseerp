
'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { Department, SparePart, Location } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2, Search, Columns, Filter, Download, PlusCircle, User, MapPin, MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { CheckoutForm } from '@/components/CheckoutForm';
import { CheckinForm } from '@/components/CheckinForm';
import { EditPartForm } from '@/components/EditPartForm';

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
  const [departmentAssets, setDepartmentAssets] = useState<SparePart[]>([]);
  const [allLocations, setAllLocations] = useState<Location[]>([]);

  const [assetsSearchQuery, setAssetsSearchQuery] = useState('');
  const [assetsPage, setAssetsPage] = useState(1);
  const [assetsRowsPerPage, setAssetsRowsPerPage] = useState(20);
  const [selectedAsset, setSelectedAsset] = useState<SparePart | null>(null);
  const [isCheckinOpen, setCheckinOpen] = useState(false);
  const [isCheckoutOpen, setCheckoutOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const departmentId = params.id as string;
  
  const fetchDepartmentData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .eq('id', departmentId)
        .single();

      if (error) throw error;
      const departmentData = data as Department;

      const [
        { data: assetsData, count: assets_count },
        { count: accessories_count },
        { count: components_count },
        { count: licenses_count },
        { count: employees_count },
        { data: locationsData },
      ] = await Promise.all([
        supabase.from('asset_parts').select('*, groups(*, categories(*)), types(*), departments(*), locations(*))', { count: 'exact' }).eq('department_id', departmentId),
        supabase.from('accessories').select('id', { count: 'exact', head: true }).eq('department_id', departmentId),
        supabase.from('components').select('id', { count: 'exact', head: true }).eq('department_id', departmentId),
        supabase.from('licenses').select('id', { count: 'exact', head: true }).eq('department_id', departmentId),
        supabase.from('employees').select('id', { count: 'exact', head: true }).eq('department_id', departmentId),
        supabase.from('locations').select('*')
      ]);
      
      setDepartmentAssets(assetsData as any[] || []);
      setAllLocations(locationsData || []);

      setDepartment({
        ...departmentData,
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


  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
        return;
      }
      await fetchDepartmentData();
    };
    
    getSessionAndData();
  }, [departmentId, router, toast]);

  const handleActionComplete = () => {
    fetchDepartmentData();
    setCheckinOpen(false);
    setCheckoutOpen(false);
    setEditDialogOpen(false);
    setSelectedAsset(null);
  };

  const openCheckinDialog = (asset: SparePart) => {
    setSelectedAsset(asset);
    setCheckinOpen(true);
  };
  const openCheckoutDialog = (asset: SparePart) => {
    setSelectedAsset(asset);
    setCheckoutOpen(true);
  };
  const openEditDialog = (asset: SparePart) => {
    setSelectedAsset(asset);
    setEditDialogOpen(true);
  };
  const openDeleteDialog = (asset: SparePart) => {
    setSelectedAsset(asset);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedAsset) return;
    try {
        const { error } = await supabase.from('asset_parts').delete().eq('id', selectedAsset.id);
        if (error) throw error;
        toast({ title: 'Success!', description: 'Asset has been deleted.' });
        handleActionComplete();
    } catch (error) {
        toast({ title: 'Error deleting asset', description: (error as Error).message, variant: 'destructive'});
    } finally {
        setDeleteDialogOpen(false);
    }
  };

  const filteredAssets = useMemo(() => {
    return departmentAssets.filter(asset => 
        asset.item_name?.toLowerCase().includes(assetsSearchQuery.toLowerCase()) ||
        asset.item_code?.toLowerCase().includes(assetsSearchQuery.toLowerCase()) ||
        asset.asset_name?.toLowerCase().includes(assetsSearchQuery.toLowerCase()) ||
        asset.serial_number?.toLowerCase().includes(assetsSearchQuery.toLowerCase())
    );
  }, [departmentAssets, assetsSearchQuery]);

  const paginatedAssets = useMemo(() => {
    const startIndex = (assetsPage - 1) * assetsRowsPerPage;
    return filteredAssets.slice(startIndex, startIndex + assetsRowsPerPage);
  }, [filteredAssets, assetsPage, assetsRowsPerPage]);

  const totalAssetsPages = Math.ceil(filteredAssets.length / assetsRowsPerPage);

  const availableCount = useMemo(() => filteredAssets.filter(a => !a.owner).length, [filteredAssets]);
  const deployedCount = useMemo(() => filteredAssets.filter(a => !!a.owner).length, [filteredAssets]);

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

        <Tabs defaultValue="assets">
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
             <Card>
              <CardHeader>
                <div className="flex flex-wrap justify-between items-center gap-4">
                    <div className="flex items-center gap-4">
                        <CardTitle>All Assets ({filteredAssets.length})</CardTitle>
                         <div className="flex items-center gap-2">
                            <Badge variant="outline" className="border-transparent bg-success/10 text-success hover:bg-success/20">Available: {availableCount}</Badge>
                            <Badge variant="outline" className="border-transparent bg-primary/10 text-primary hover:bg-primary/20">Deployed: {deployedCount}</Badge>
                        </div>
                    </div>
                     <div className="flex items-center gap-2 flex-wrap">
                        <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search..." value={assetsSearchQuery} onChange={(e) => setAssetsSearchQuery(e.target.value)} className="pl-10 w-64" /></div>
                        <Button variant="outline" disabled><Edit className="mr-2 h-4 w-4"/>Bulk Edit</Button>
                        <Button variant="outline" disabled><Columns className="mr-2 h-4 w-4"/>Columns</Button>
                        <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4"/>Filter</Button>
                        <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
                        <Button disabled><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
                    </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                          <TableHead className="px-4"><Checkbox/></TableHead>
                          <TableHead>Image</TableHead>
                          <TableHead>ID</TableHead>
                          <TableHead>Product</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Checkout/in</TableHead>
                          <TableHead>Asset Name</TableHead>
                          <TableHead>Serial</TableHead>
                          <TableHead>Warranty</TableHead>
                          <TableHead>End of Life</TableHead>
                          <TableHead>Order Number</TableHead>
                          <TableHead>Purchase Date</TableHead>
                          <TableHead>Purchase Cost</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Manufacturer</TableHead>
                          <TableHead>Supplier</TableHead>
                          <TableHead>Depreciation</TableHead>
                          <TableHead>Location</TableHead>
                          <TableHead>Notes</TableHead>
                          <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedAssets.length > 0 ? paginatedAssets.map(asset => {
                            const warrantyDate = asset.warranty_expiry ? new Date(asset.warranty_expiry) : null;
                            const eolDate = asset.end_of_life_date ? new Date(asset.end_of_life_date) : null;
                            return (
                            <TableRow key={asset.id}>
                                <TableCell className="px-4"><Checkbox/></TableCell>
                                <TableCell><img src={asset.image_url || 'https://placehold.co/60'} alt={asset.item_name || 'Asset'} className="w-10 h-10 object-cover rounded-md" /></TableCell>
                                <TableCell><Link href={`/asset/${asset.id}`} className="text-primary hover:underline">{asset.item_code}</Link></TableCell>
                                <TableCell>{asset.item_name}</TableCell>
                                <TableCell>
                                    {asset.owner ? (
                                      <Badge variant="default" className="bg-primary/10 text-primary">
                                        <div className="flex items-center gap-2">
                                          <User className="h-3 w-3" /><span>Deployed to {asset.owner}</span>
                                        </div>
                                      </Badge>
                                    ) : (
                                      <Badge variant="success" className="bg-success/10 text-success">Ready to Deploy</Badge>
                                    )}
                                </TableCell>
                                <TableCell>
                                    {asset.owner ? (
                                        <Button variant="secondary" size="sm" onClick={() => openCheckinDialog(asset)}>&lt;</Button>
                                    ) : (
                                        <Button variant="outline" size="sm" onClick={() => openCheckoutDialog(asset)}>&gt;</Button>
                                    )}
                                </TableCell>
                                <TableCell>{asset.asset_name || '-'}</TableCell>
                                <TableCell>{asset.serial_number}</TableCell>
                                <TableCell>{warrantyDate ? `${formatDistanceToNowStrict(warrantyDate, { addSuffix: true })} (${format(warrantyDate, 'MMM d, yyyy')})` : 'N/A'}</TableCell>
                                <TableCell>{eolDate ? `${formatDistanceToNowStrict(eolDate, { addSuffix: true })} (${format(eolDate, 'MMM d, yyyy')})` : 'N/A'}</TableCell>
                                <TableCell>{asset.order_number || 'N/A'}</TableCell>
                                <TableCell>{asset.purchase_date ? format(new Date(asset.purchase_date), 'PPP') : 'N/A'}</TableCell>
                                <TableCell>{asset.purchase_value ? `$${asset.purchase_value.toFixed(2)}` : 'N/A'}</TableCell>
                                <TableCell><Link href={`/data-manage/categories`} className="text-primary hover:underline">{asset.groups?.categories?.name || 'N/A'}</Link></TableCell>
                                <TableCell>{asset.manufacturer || 'N/A'}</TableCell>
                                <TableCell>{asset.supplier || 'N/A'}</TableCell>
                                <TableCell>{asset.depreciation ? `${asset.depreciation}%`: '-'}</TableCell>
                                <TableCell><Link href={`/data-manage/locations/${asset.location_id}`} className="text-primary hover:underline">{asset.locations?.name || 'N/A'}</Link></TableCell>
                                <TableCell>{asset.notes || '-'}</TableCell>
                                <TableCell>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild><Button aria-haspopup="true" size="icon" variant="ghost"><MoreHorizontal className="h-4 w-4" /><span className="sr-only">Toggle menu</span></Button></DropdownMenuTrigger>
                                    <DropdownMenuContent align="end"><DropdownMenuLabel>Actions</DropdownMenuLabel><DropdownMenuItem onClick={() => openEditDialog(asset)}>Edit</DropdownMenuItem><DropdownMenuItem onClick={() => openDeleteDialog(asset)} className="text-destructive">Delete</DropdownMenuItem></DropdownMenuContent>
                                </DropdownMenu>
                                </TableCell>
                            </TableRow>
                            )
                        }) : (
                            <TableRow><TableCell colSpan={20} className="h-24 text-center">No assets in this department.</TableCell></TableRow>
                        )}
                    </TableBody>
                  </Table>
                </div>
                 <div className="flex items-center justify-between mt-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground"><span>Show</span><Select value={String(assetsRowsPerPage)} onValueChange={(value) => { setAssetsRowsPerPage(Number(value)); setAssetsPage(1); }}><SelectTrigger className="w-20"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="10">10</SelectItem><SelectItem value="20">20</SelectItem><SelectItem value="50">50</SelectItem></SelectContent></Select><span>items per page</span></div>
                    <div className="flex items-center gap-2"><Button variant="outline" onClick={() => setAssetsPage(p => Math.max(1, p - 1))} disabled={assetsPage === 1}>&lt; Prev</Button><span>{assetsPage} of {totalAssetsPages || 1}</span><Button variant="outline" onClick={() => setAssetsPage(p => Math.min(totalAssetsPages, p + 1))} disabled={assetsPage >= totalAssetsPages}>Next &gt;</Button></div>
                </div>
              </CardContent>
            </Card>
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

       <Dialog open={isCheckinOpen} onOpenChange={setCheckinOpen}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                <DialogTitle>Check-in Asset: {selectedAsset?.item_name}</DialogTitle>
                <DialogDescription>Review the current checkout details and check the asset back into inventory.</DialogDescription>
                </DialogHeader>
                {selectedAsset && <CheckinForm part={selectedAsset} onCheckin={handleActionComplete} tableName="asset_parts" />}
            </DialogContent>
        </Dialog>
        
        <Dialog open={isCheckoutOpen} onOpenChange={setCheckoutOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader><DialogTitle>Checkout: {selectedAsset?.item_name}</DialogTitle><DialogDescription>Fill out the form below to checkout this asset.</DialogDescription></DialogHeader>
                {selectedAsset && <CheckoutForm part={selectedAsset} onCheckout={handleActionComplete} tableName="asset_parts"/>}
            </DialogContent>
        </Dialog>

        {selectedAsset && (
            <>
                <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
                    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                        <DialogTitle>Edit Asset Part</DialogTitle>
                        <DialogDescription>
                            Update the details for "{selectedAsset.item_name}".
                        </DialogDescription>
                        </DialogHeader>
                        <EditPartForm
                        part={selectedAsset}
                        onPartUpdated={handleActionComplete}
                        tableName="asset_parts"
                        />
                    </DialogContent>
                </Dialog>
                <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                    <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete the part
                        "{selectedAsset?.item_name}" from the database.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteConfirm}>
                        Continue
                        </AlertDialogAction>
                    </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </>
        )}

    </AppLayout>
  );
}
