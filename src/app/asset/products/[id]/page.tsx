'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2, Copy, User, MapPin, MoreHorizontal, Search, Columns, Filter, Download, PlusCircle } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format, formatDistanceToNowStrict, isPast } from 'date-fns';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { CheckoutForm } from '@/components/CheckoutForm';
import { CheckinForm } from '@/components/CheckinForm';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';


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

type Product = SparePart;

function ProductDetailSkeleton() {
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
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

export default function ProductDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [product, setProduct] = useState<Product | null>(null);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  
  const [selectedAsset, setSelectedAsset] = useState<SparePart | null>(null);
  const [isCheckoutDialogOpen, setCheckoutDialogOpen] = useState(false);
  const [isCheckinDialogOpen, setCheckinDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const itemCode = params.id as string;
  
  const fetchProductData = async () => {
      if (!itemCode || !session) return;
      setLoading(true);
      try {
          const [productRes, assetsRes, locationsRes] = await Promise.all([
              supabase
                  .from('asset_parts')
                  .select('*, groups(*, categories(*)), departments(name)')
                  .eq('item_code', itemCode)
                  .limit(1)
                  .single(),
              supabase.from('asset_parts').select('*, locations(name), departments(name), groups(*, categories(*))').eq('item_code', itemCode),
              supabase.from('locations').select('*')
          ]);
          
          const { data: productData, error: productError } = productRes;
          if (productError && productError.code !== 'PGRST116') throw productError;

          const { data: assetsData, error: assetsError } = assetsRes;
          if (assetsError) throw assetsError;
          
          const { data: locationsData, error: locationsError } = locationsRes;
          if (locationsError) throw locationsError;
          
          setProduct(productData as Product);
          setAssets(assetsData as any || []);
          setAllLocations(locationsData || []);

      } catch (error) {
          toast({
          title: 'Error fetching product details',
          description: (error as Error).message,
          variant: 'destructive',
          });
          setProduct(null);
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
      fetchProductData();
    }
  }, [session, itemCode, toast]);
  
  const handleCheckout = () => {
    fetchProductData();
    setCheckoutDialogOpen(false);
    setSelectedAsset(null);
  }
  
  const handleCheckin = () => {
    fetchProductData();
    setCheckinDialogOpen(false);
    setSelectedAsset(null);
  };

  const openCheckoutDialog = (asset: SparePart) => {
    setSelectedAsset(asset);
    setCheckoutDialogOpen(true);
  };
  
  const openCheckinDialog = (asset: SparePart) => {
    setSelectedAsset(asset);
    setCheckinDialogOpen(true);
  };

  if (loading || !session) {
    return <AppLayout session={session}><ProductDetailSkeleton /></AppLayout>;
  }

  if (!product) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Product Not Found</h2>
          <p>The product you are looking for does not exist or could not be loaded.</p>
          <Button asChild className="mt-4">
            <Link href="/asset/products">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Products
            </Link>
          </Button>
        </div>
      </AppLayout>
    );
  }
  
  const getAssetStatus = (asset: SparePart) => {
    if (asset.owner) return 'Deployed';
    if (asset.status) return asset.status;
    return 'Ready to Deploy';
  }

  const filteredAssets = assets.filter(asset => {
    const query = searchQuery.toLowerCase();
    return (
        asset.id.substring(0, 6).toLowerCase().includes(query) ||
        asset.serial_number?.toLowerCase().includes(query) ||
        asset.owner?.toLowerCase().includes(query) ||
        asset.asset_name?.toLowerCase().includes(query)
    );
  });
  
  const paginatedAssets = filteredAssets.slice(
    (page - 1) * rowsPerPage,
    page * rowsPerPage
  );
  
  const totalPages = Math.ceil(filteredAssets.length / rowsPerPage);

  const availableCount = assets.filter(a => !a.owner).length;
  const deployedCount = assets.filter(a => !!a.owner).length;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-6 space-y-4">
        <div className="text-sm text-muted-foreground">
          <Link href="/asset/products" className="hover:underline">Products</Link>
          <span className="mx-2">/</span>
          <span>Show Product</span>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div className="flex items-center gap-4">
            <img src={product.image_url || 'https://placehold.co/100'} alt={product.item_name || 'Product'} className="w-20 h-20 object-cover rounded-md border" />
            <div>
              <h1 className="text-3xl font-bold">{product.item_name}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline"><Copy className="mr-2 h-4 w-4" /> Clone</Button>
            <Button variant="outline"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
            <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
          </div>
        </div>

        <Tabs defaultValue="assets">
            <TabsList>
                <TabsTrigger value="about">About</TabsTrigger>
                <TabsTrigger value="assets">Assets ({assets.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="about" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>About Product</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                        <div>
                            <h4 className="font-semibold mb-2 text-lg">Details</h4>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Model Number</span><span className="font-medium">{product.model_number || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">End of Life</span><span className="font-medium">{product.end_of_life_date ? format(new Date(product.end_of_life_date), 'PPP') : 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Default Purchase Cost</span><span className="font-medium">{formatCurrency(product.purchase_value, product.original_currency)}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Default Supplier</span><span className="font-medium">{product.supplier || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Minimum Quantity</span><span className="font-medium">{product.minimum_quantity || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Notes</span><span className="font-medium">{product.notes || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Operating System</span><span className="font-medium">{product.operating_system || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Storage Size</span><span className="font-medium">{product.storage_size || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Created</span><span className="font-medium">{format(new Date(product.created_at), 'PPP')}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Updated</span><span className="font-medium">{format(new Date(product.created_at), 'PPP')}</span></div>
                        </div>

                        <div>
                             <h4 className="font-semibold mb-2 text-lg text-transparent select-none">.</h4>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Manufacturer</span><div className="flex items-center gap-2"><span className="font-medium">{product.manufacturer}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Category</span><div className="flex items-center gap-2"><span className="font-medium">{product.groups?.categories?.name}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Depreciation</span><div className="flex items-center gap-2"><span className="font-medium">{product.depreciation ? `${product.depreciation}%` : 'N/A'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                        </div>
                    </div>
                  </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="assets" className="mt-4">
                <Card>
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
                        <div className="space-y-1">
                            <CardTitle>Assets ({assets.length})</CardTitle>
                            <div className="flex items-center gap-2">
                                <Badge variant="success">Available: {availableCount}</Badge>
                                <Badge variant="default">Deployed: {deployedCount}</Badge>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 w-full max-w-sm" /></div>
                            <Button variant="outline" disabled><Edit className="mr-2 h-4 w-4"/>Bulk Edit</Button>
                            <Button variant="outline" disabled><Columns className="mr-2 h-4 w-4"/>Columns</Button>
                            <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4"/>Filter</Button>
                            <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
                            <Button variant="default" disabled><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="relative w-full overflow-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="px-2"><Checkbox /></TableHead>
                                    <TableHead>Image</TableHead>
                                    <TableHead>Item Code</TableHead>
                                    <TableHead>Item Name</TableHead>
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
                                    <TableHead>Department</TableHead>
                                    <TableHead>Notes</TableHead>
                                    <TableHead>IMEI Number</TableHead>
                                    <TableHead>Operating System</TableHead>
                                    <TableHead>Storage Size</TableHead>
                                    <TableHead><span className="sr-only">Actions</span></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {paginatedAssets.length > 0 ? paginatedAssets.map(asset => {
                                    const warrantyExpiryDate = asset.warranty_expiry ? new Date(asset.warranty_expiry) : null;
                                    const eolDate = asset.end_of_life_date ? new Date(asset.end_of_life_date) : null;
                                    return (
                                        <TableRow key={asset.id}>
                                            <TableCell className="px-2"><Checkbox /></TableCell>
                                            <TableCell><img src={asset.image_url || 'https://placehold.co/60'} alt={asset.item_name || 'Asset Image'} className="w-10 h-10 object-cover rounded-md" /></TableCell>
                                            <TableCell><Link href={`/asset/${asset.id}`} className="font-medium hover:underline text-primary">{asset.item_code}</Link></TableCell>
                                            <TableCell>{asset.item_name}</TableCell>
                                            <TableCell>
                                                <Badge variant={asset.owner ? 'default' : 'success'}>
                                                    {getAssetStatus(asset)}{asset.owner ? ` to ${asset.owner}`: ''}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                {asset.owner ? (
                                                    <Button variant="secondary" size="sm" onClick={() => openCheckinDialog(asset)}>&lt;</Button>
                                                ) : (
                                                    <Button variant="outline" size="sm" onClick={() => openCheckoutDialog(asset)} disabled={['Being Repaired', 'Broken', 'Lost or Stolen'].includes(asset.status || '')}>&gt;</Button>
                                                )}
                                            </TableCell>
                                            <TableCell>{asset.asset_name || '-'}</TableCell>
                                            <TableCell>{asset.serial_number}</TableCell>
                                            <TableCell>
                                                {warrantyExpiryDate ? `${formatDistanceToNowStrict(warrantyExpiryDate, { addSuffix: true })} (${format(warrantyExpiryDate, 'MMM d, yyyy')})` : 'N/A'}
                                            </TableCell>
                                            <TableCell>
                                                {eolDate ? `${formatDistanceToNowStrict(eolDate, { addSuffix: true })} (${format(eolDate, 'MMM d, yyyy')})` : 'N/A'}
                                            </TableCell>
                                            <TableCell>{asset.order_number || 'N/A'}</TableCell>
                                            <TableCell>{asset.purchase_date ? format(new Date(asset.purchase_date), 'PPP') : 'N/A'}</TableCell>
                                            <TableCell>{formatCurrency(asset.purchase_value, asset.original_currency)}</TableCell>
                                            <TableCell>{asset.groups?.categories?.name || 'N/A'}</TableCell>
                                            <TableCell>{asset.manufacturer || 'N/A'}</TableCell>
                                            <TableCell>{asset.supplier || 'N/A'}</TableCell>
                                            <TableCell>{asset.depreciation ? `${asset.depreciation}%`: '-'}</TableCell>
                                            <TableCell>{asset.locations?.name || 'N/A'}</TableCell>
                                            <TableCell>{asset.departments?.name || 'N/A'}</TableCell>
                                            <TableCell>{asset.notes || '-'}</TableCell>
                                            <TableCell>{asset.serial_number || '-'}</TableCell>
                                            <TableCell>{product.operating_system || '-'}</TableCell>
                                            <TableCell>{product.storage_size || '-'}</TableCell>
                                            <TableCell>
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent>
                                                        <DropdownMenuItem>Edit</DropdownMenuItem>
                                                        <DropdownMenuItem>Delete</DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    )
                                }) : (
                                    <TableRow>
                                        <TableCell colSpan={24} className="h-24 text-center">No individual assets found for this product.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                        </div>
                         <div className="flex items-center justify-between mt-4">
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <span>Show</span>
                                <Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}>
                                    <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="10">10</SelectItem>
                                        <SelectItem value="20">20</SelectItem>
                                        <SelectItem value="50">50</SelectItem>
                                    </SelectContent>
                                </Select>
                                <span>items per page</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>&lt; Prev</Button>
                                <span>{page}</span>
                                <Button variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next &gt;</Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
      </div>

       {/* Dialogs */}
      {selectedAsset && (
        <>
            <Dialog open={isCheckoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader><DialogTitle>Checkout: {selectedAsset.item_name}</DialogTitle><DialogDescription>Fill out the form below to checkout this asset.</DialogDescription></DialogHeader>
                    <CheckoutForm part={selectedAsset} onCheckout={handleCheckout} tableName="asset_parts"/>
                </DialogContent>
            </Dialog>
            <Dialog open={isCheckinDialogOpen} onOpenChange={setCheckinDialogOpen}>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader><DialogTitle>Check-in Asset: {selectedAsset.item_name}</DialogTitle><DialogDescription>Review the current checkout details and check the asset back into inventory.</DialogDescription></DialogHeader>
                    <CheckinForm part={selectedAsset} onCheckin={handleCheckin} tableName="asset_parts" />
                </DialogContent>
            </Dialog>
        </>
      )}

    </AppLayout>
  );
}
