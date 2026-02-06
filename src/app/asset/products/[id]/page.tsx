
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2, Copy, User, MapPin } from 'lucide-react';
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
  const [locations, setLocations] = useState<Location[]>([]);
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();

  const itemCode = params.id as string;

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
    const fetchProductData = async () => {
        if (!itemCode || !session) return;
        setLoading(true);
        try {
            const [productRes, assetsRes, locationsRes] = await Promise.all([
                supabase
                    .from('asset_parts')
                    .select('*, groups(*, categories(*))')
                    .eq('item_code', itemCode)
                    .limit(1)
                    .single(),
                supabase.from('asset_parts').select('*, locations(name), departments(name)').eq('item_code', itemCode),
                supabase.from('locations').select('*')
            ]);
            
            const { data: productData, error: productError } = productRes;
            if (productError && productError.code !== 'PGRST116') throw productError;

            const { data: assetsData, error: assetsError } = assetsRes;
            if (assetsError) throw assetsError;
            
            const { data: locationsData, error: locationsError } = locationsRes;
            if (locationsError) throw locationsError;
            
            setProduct(productData as Product);
            setAssets(assetsData || []);
            setLocations(locationsData || []);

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
    
    if (session) {
      fetchProductData();
    }
  }, [session, itemCode, toast]);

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
  
  const getStatusVariant = (status: string): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' => {
    switch (status) {
        case 'Deployed': return 'default';
        case 'Ready to Deploy': return 'success';
        case 'Broken':
        case 'Lost or Stolen':
            return 'destructive';
        case 'Being Repaired':
            return 'warning';
        default: return 'secondary';
    }
  }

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

        <Tabs defaultValue="about">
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
                        {/* Left Column */}
                        <div>
                            <h4 className="font-semibold mb-2 text-lg">Details</h4>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Model Number</span><span className="font-medium">{product.model_number || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">End of Life</span><span className="font-medium">{product.end_of_life_date ? format(new Date(product.end_of_life_date), 'PPP') : 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Default Purchase Cost</span><span className="font-medium">{product.purchase_value ? `$${product.purchase_value.toFixed(2)}` : 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Default Supplier</span><span className="font-medium">{product.supplier || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Minimum Quantity</span><span className="font-medium">{product.minimum_quantity || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Notes</span><span className="font-medium">{product.notes || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Operating System</span><span className="font-medium">{product.operating_system || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Storage Size</span><span className="font-medium">{product.storage_size || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Created</span><span className="font-medium">{format(new Date(product.created_at), 'PPP')}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Updated</span><span className="font-medium">{format(new Date(product.created_at), 'PPP')}</span></div>
                        </div>

                        {/* Right Column */}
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
                    <CardHeader>
                        <CardTitle>Assets</CardTitle>
                        <CardDescription>A list of all individual assets for this product.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Asset ID</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Location</TableHead>
                                    <TableHead>Owner</TableHead>
                                    <TableHead>Purchase Date</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {assets.length > 0 ? assets.map(asset => (
                                    <TableRow key={asset.id}>
                                        <TableCell>
                                            <Link href={`/asset/${asset.id}`} className="font-medium hover:underline">{asset.id.substring(0,8)}</Link>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={getStatusVariant(getAssetStatus(asset))}>
                                                {getAssetStatus(asset)}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>{asset.locations?.name || 'N/A'}</TableCell>
                                        <TableCell>
                                            {asset.owner ? (
                                                <div className="flex items-center gap-2">
                                                    {locations.some(l => l.name === asset.owner) ? <MapPin className="h-4 w-4 text-muted-foreground" /> : <User className="h-4 w-4 text-muted-foreground" />}
                                                    <span>{asset.owner}</span>
                                                </div>
                                            ) : 'N/A'}
                                        </TableCell>
                                        <TableCell>{asset.purchase_date ? format(new Date(asset.purchase_date), 'PPP') : 'N/A'}</TableCell>
                                    </TableRow>
                                )) : (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-24 text-center">No individual assets found for this product.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
