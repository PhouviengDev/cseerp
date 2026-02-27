'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, Department, Transaction, PartType, AssetMaintenance, AssetAttachment } from '@/types';
import { TransactionType } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Edit, Trash2, Copy, Printer, User, MapPin, RefreshCw, Calendar as CalendarIcon, Save, Search, Upload, PlusCircle, Link as LinkIcon, DownloadCloud, Loader2, Archive } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { CheckinForm } from '@/components/CheckinForm';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { format, formatDistanceToNowStrict, isPast, differenceInMonths } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { CreatePartForm } from '@/components/CreatePartForm';
import { EditPartForm } from '@/components/EditPartForm';
import { Textarea } from '@/components/ui/textarea';
import { MaintenanceForm } from '@/components/MaintenanceForm';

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

export default function AssetDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [history, setHistory] = useState<Transaction[]>([]);
  const [maintenances, setMaintenances] = useState<AssetMaintenance[]>([]);
  const [attachments, setAttachments] = useState<AssetAttachment[]>([]);
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const [isCheckinOpen, setCheckinOpen] = useState(false);
  const [changelogPage, setChangelogPage] = useState(1);
  const [changelogRowsPerPage, setChangelogRowsPerPage] = useState(10);
  const [isReturnDateDialogOpen, setReturnDateDialogOpen] = useState(false);
  const [newReturnDate, setNewReturnDate] = useState<Date | undefined>(undefined);
  const [isCloneDialogOpen, setCloneDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDisposeDialogOpen, setDisposeDialogOpen] = useState(false);
  const [isUploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [uploadNotes, setUploadNotes] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [attachmentToDelete, setAttachmentToDelete] = useState<AssetAttachment | null>(null);
  const [maintenanceToEdit, setMaintenanceToEdit] = useState<AssetMaintenance | null>(null);
  const [maintenanceToDelete, setMaintenanceToDelete] = useState<AssetMaintenance | null>(null);
  const [disposalNotes, setDisposalNotes] = useState("");
  const [disposalFile, setDisposalFile] = useState<File | null>(null);
  const [isDisposing, setIsDisposing] = useState(false);


  const assetId = params.id as string;

  const fetchAssetData = async () => {
      if (!assetId) return;
      setLoading(true);
      try {
          const { data: assetData, error: assetError } = await supabase
              .from('asset_parts')
              .select('*, locations(*), departments(*), types(name), groups(*, categories(*))')
              .eq('id', assetId)
              .single();
          if (assetError) throw assetError;
          
          if (!assetData) {
              setAsset(null);
              setLoading(false);
              return;
          }

          const [locationsRes, historyRes, maintenancesRes, attachmentsRes] = await Promise.all([
              supabase.from('locations').select('*'),
              supabase
                .from('transactions')
                .select('*')
                .eq('item_code', assetData.item_code!)
                .eq('part_type', 'asset_parts')
                .order('created_at', { ascending: false }),
              supabase.from('asset_maintenances').select('*, suppliers(supplier_company_name)').eq('asset_id', assetId),
              supabase.from('asset_attachments').select('*').eq('asset_id', assetId).order('created_at', { ascending: false })
          ]);

          const { data: locationsData, error: locationsError } = locationsRes;
          if (locationsError) throw locationsError;
          
          const { data: historyData, error: historyError } = historyRes;
          if (historyError) throw historyError;
          
          const { data: maintenancesData, error: maintenancesError } = maintenancesRes;
          if (maintenancesError) throw maintenancesError;

          const { data: attachmentsData, error: attachmentsError } = attachmentsRes;
          if (attachmentsError) throw attachmentsError;

          setHistory(historyData || []);
          setAsset(assetData as Asset);
          setLocations(locationsData || []);
          setMaintenances(maintenancesData || []);
          setAttachments(attachmentsData || []);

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

  const handleCloneSuccess = () => {
    setCloneDialogOpen(false);
    toast({
        title: 'Asset Cloned Successfully!',
        description: 'A new asset has been created with the same details.'
    })
  };
  
  const handleAssetUpdated = () => {
    setEditDialogOpen(false);
    fetchAssetData();
    toast({
        title: 'Asset Updated Successfully!',
        description: 'The asset details have been updated.'
    });
  };

  const handleUpdateReturnDate = async () => {
    if (!asset) return;
    try {
      const { error } = await supabase
        .from('asset_parts')
        .update({ expected_return_date: newReturnDate ? newReturnDate.toISOString() : null })
        .eq('id', asset.id);

      if (error) throw error;
      toast({ title: 'Success', description: 'Expected return date updated.' });
      setReturnDateDialogOpen(false);
      fetchAssetData(); // refetch data
    } catch (error) {
      toast({
        title: 'Error updating return date',
        description: (error as Error).message,
        variant: 'destructive',
      });
    }
  };
  
  const handleDelete = async () => {
    if (!asset) return;

    try {
      // Check if it's the last asset of this type
      const { count, error: countError } = await supabase
        .from('asset_parts')
        .select('id', { count: 'exact' })
        .eq('item_code', asset.item_code!);
      
      if (countError) throw countError;

      // If it's the last one, delete associated transactions.
      if (count === 1) {
        const { error: transactionError } = await supabase
          .from('transactions')
          .delete()
          .eq('item_code', asset.item_code!)
          .eq('part_type', 'asset_parts');

        if (transactionError) throw transactionError;
      }

      // Then delete the asset
      const { error: assetError } = await supabase
        .from('asset_parts')
        .delete()
        .eq('id', asset.id);

      if (assetError) throw assetError;

      toast({
        title: 'Asset Deleted',
        description: `${asset.item_name} has been deleted.`,
      });

      router.push('/asset');

    } catch (error) {
      toast({
        title: 'Error deleting asset',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
    }
  };

  const handleDispose = async () => {
    if (!asset) return;
    setIsDisposing(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !user.email) {
          toast({title: 'Not authenticated', variant: 'destructive'});
          setIsDisposing(false);
          return;
      }

      if (disposalFile) {
        const sanitizedFileName = disposalFile.name.replace(/[^\w.-]/g, '_');
        const fileName = `${user.id}-${Date.now()}-${sanitizedFileName}`;
        const filePath = `asset-attachments/${fileName}`;

        const { error: uploadError } = await supabase.storage.from('images').upload(filePath, disposalFile);
        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);

        const { error: insertError } = await supabase.from('asset_attachments').insert({
          asset_id: asset.id,
          file_name: `Disposal - ${disposalFile.name}`,
          file_url: publicUrl,
          notes: disposalNotes,
          user_id: user.id
        });
        if (insertError) throw insertError;
      }
      
      const { error } = await supabase
        .from('asset_parts')
        .update({ 
          status: 'Disposed', 
          owner: null,
          dispose_date: new Date().toISOString(),
          disposed_by: user.email,
        })
        .eq('id', asset.id);

      if (error) throw error;
      toast({ title: 'Asset Disposed', description: `${asset.item_name} has been marked as disposed.` });
      fetchAssetData(); // refetch data
    } catch (error) {
      toast({
        title: 'Error disposing asset',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
        setDisposeDialogOpen(false);
        setIsDisposing(false);
        setDisposalFile(null);
        setDisposalNotes('');
    }
  };

  const handleUploadFile = async () => {
    if (!fileToUpload || !asset) return;

    setIsUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated.");

      const sanitizedFileName = fileToUpload.name.replace(/[^\w.-]/g, '_');
      const fileName = `${user.id}-${Date.now()}-${sanitizedFileName}`;
      const filePath = `asset-attachments/${fileName}`;

      const { error: uploadError } = await supabase.storage.from('images').upload(filePath, fileToUpload);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);

      const { error: insertError = null } = await supabase.from('asset_attachments').insert({
        asset_id: asset.id,
        file_name: fileToUpload.name,
        file_url: publicUrl,
        notes: uploadNotes,
        user_id: user.id
      });
      if (insertError) throw insertError;

      toast({ title: "File uploaded successfully!" });
      setUploadDialogOpen(false);
      setFileToUpload(null);
      setUploadNotes('');
      fetchAssetData(); // refetch
    } catch (error) {
      toast({ title: "Upload Failed", description: (error as Error).message, variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteAttachment = async () => {
    if (!attachmentToDelete) return;

    try {
      const url = new URL(attachmentToDelete.file_url);
      const bucketName = 'images';
      const filePath = url.pathname.split(`/${bucketName}/`)[1];

      if (filePath) {
        const { error: storageError } = await supabase.storage.from(bucketName).remove([filePath]);
        if (storageError && storageError.message !== 'The resource was not found') {
          throw storageError;
        }
      }

      const { error: dbError } = await supabase.from('asset_attachments').delete().eq('id', attachmentToDelete.id);
      if (dbError) throw dbError;

      toast({ title: "Attachment deleted" });
      fetchAssetData();
    } catch (error) {
       toast({ title: "Delete Failed", description: (error as Error).message, variant: "destructive" });
    } finally {
        setAttachmentToDelete(null);
    }
  };

  const handleMaintenanceUpdated = () => {
    setMaintenanceToEdit(null);
    fetchAssetData();
    toast({
        title: 'Maintenance Updated Successfully!',
    });
  };

  const handleDeleteMaintenance = async () => {
    if (!maintenanceToDelete) return;

    try {
      if (maintenanceToDelete.attachment_url) {
          const url = new URL(maintenanceToDelete.attachment_url);
          const bucketName = 'images';
          const filePath = url.pathname.split(`/${bucketName}/`)[1];

          if (filePath) {
            const { error: storageError } = await supabase.storage.from(bucketName).remove([filePath]);
             if (storageError && storageError.message !== 'The resource was not found') {
              throw storageError;
            }
          }
      }

      const { error: dbError } = await supabase.from('asset_maintenances').delete().eq('id', maintenanceToDelete.id);
      if (dbError) throw dbError;

      toast({ title: "Maintenance record deleted" });
      fetchAssetData();
    } catch (error) {
       toast({ title: "Delete Failed", description: (error as Error).message, variant: "destructive" });
    } finally {
        setMaintenanceToDelete(null);
    }
  };

  const paginatedHistory = history.slice(
    (changelogPage - 1) * changelogRowsPerPage,
    changelogPage * changelogRowsPerPage
  );
  const totalChangelogPages = Math.ceil(history.length / changelogRowsPerPage);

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
  const isDisposed = asset.status === 'Disposed';
  const isLocationOwner = locations.some(loc => loc.name === asset.owner);
  
  const eolDate = asset.end_of_life_date ? new Date(asset.end_of_life_date) : null;
  const isEolPast = eolDate ? isPast(eolDate) : false;
  
  const warrantyExpiryDate = asset.warranty_expiry ? new Date(asset.warranty_expiry) : null;
  const isWarrantyExpired = warrantyExpiryDate ? isPast(warrantyExpiryDate) : false;
  
  const isITCategory = asset.groups?.categories?.name === 'เครื่องคอมพิวเตอร์ และ อุปกรณ์ไอที';
  const isVehicleCategory = asset.groups?.categories?.name === 'ພາຫະນະ';
  const disposalAttachments = attachments.filter(att => att.file_name?.startsWith('Disposal - '));

  // Depreciation Calculation
  const purchaseDateForDep = asset.purchase_date ? new Date(asset.purchase_date) : null;
  const purchaseCost = asset.purchase_value || 0;
  // Assuming a 36-month duration and a $200 minimum value for this example
  const depreciationDuration = 36;
  const minimumValue = 200;

  let monthsPassed = 0;
  if (purchaseDateForDep) {
    // Ensure we don't have negative months passed
    monthsPassed = Math.max(0, differenceInMonths(new Date(), purchaseDateForDep));
  }
  
  const depreciableValue = Math.max(0, purchaseCost - minimumValue);
  const monthlyDepreciation = depreciationDuration > 0 ? depreciableValue / depreciationDuration : 0;

  // Total depreciation shouldn't exceed the total depreciable value
  const totalDepreciated = Math.min(depreciableValue, monthlyDepreciation * monthsPassed);
  
  const currentValue = purchaseCost - totalDepreciated;
  const monthsLeft = Math.max(0, depreciationDuration - monthsPassed);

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
            <Button variant="outline" onClick={() => setDisposeDialogOpen(true)} disabled={isDisposed}><Archive className="mr-2 h-4 w-4" /> Dispose</Button>
            <Button variant="outline" onClick={() => setCloneDialogOpen(true)} disabled={isDisposed}><Copy className="mr-2 h-4 w-4" /> Clone</Button>
            <Button variant="outline" onClick={() => setEditDialogOpen(true)} disabled={isDisposed}><Edit className="mr-2 h-4 w-4" /> Edit</Button>
            <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)} disabled={isDisposed}><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:order-2">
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
                            <p className="font-semibold flex items-center gap-1">
                                {asset.expected_return_date ? format(new Date(asset.expected_return_date), 'PPP') : 'Indefinite'}
                                <button onClick={() => {
                                    setNewReturnDate(asset.expected_return_date ? new Date(asset.expected_return_date) : undefined);
                                    setReturnDateDialogOpen(true);
                                }}>
                                    <Edit className="h-3 w-3 text-muted-foreground"/>
                                </button>
                            </p>
                         </div>
                         <Button className="w-full" onClick={() => setCheckinOpen(true)} disabled={isDisposed}>
                            &lt; Checkin
                         </Button>
                        </>
                    ) : asset.status === 'Disposed' ? (
                        <>
                            <div className="inline-flex items-center gap-1.5 rounded-md bg-destructive/10 px-2 py-1 text-sm font-medium text-destructive">
                            <span className="h-2 w-2 shrink-0 rounded-full bg-destructive" />
                            <span>Disposed</span>
                            </div>
                            {asset.dispose_date && (
                                <div className="text-sm space-y-1">
                                    <p className="text-muted-foreground">On:</p>
                                    <p className="font-semibold">{format(new Date(asset.dispose_date), 'PPP')}</p>
                                </div>
                            )}
                            {asset.disposed_by && (
                                <div className="text-sm space-y-1">
                                    <p className="text-muted-foreground">By:</p>
                                    <p className="font-semibold">{asset.disposed_by}</p>
                                </div>
                            )}
                            {disposalAttachments.length > 0 && (
                                <div className="text-sm space-y-2 pt-4 mt-4 border-t">
                                    <p className="font-semibold">Disposal Details:</p>
                                    {disposalAttachments.map(att => (
                                        <div key={att.id}>
                                            {att.file_url && (
                                                <a href={att.file_url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline flex items-center gap-2 text-sm">
                                                    <DownloadCloud className="h-4 w-4" />
                                                    <span>{att.file_name.replace('Disposal - ', '')}</span>
                                                </a>
                                            )}
                                            {att.notes && <p className="text-muted-foreground mt-1 pl-6">{att.notes}</p>}
                                        </div>
                                    ))}
                                </div>
                            )}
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
          <div className="lg:col-span-2 lg:order-1">
            <Tabs defaultValue="about">
              <TabsList>
                <TabsTrigger value="about">About</TabsTrigger>
                <TabsTrigger value="checkout">Checkout Log</TabsTrigger>
                <TabsTrigger value="changelog">Change Log</TabsTrigger>
                <TabsTrigger value="attachments">Attachments</TabsTrigger>
                <TabsTrigger value="maintenances">Maintenances</TabsTrigger>
                {isITCategory && <TabsTrigger value="licenses">Licenses (0)</TabsTrigger>}
              </TabsList>
              <TabsContent value="about" className="mt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>About Asset</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                        {/* Left Column */}
                        <div>
                            <h4 className="font-semibold mb-2 text-lg">Details</h4>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Serial Number</span><span className="font-medium">{asset.serial_number || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Warranty</span><span className="font-medium">See Dell Warranty Section below</span></div>
                            <div className="flex justify-between items-start py-1.5 border-b">
                                <span className="text-muted-foreground">End of Life</span>
                                {eolDate ? (
                                    <div className="text-right">
                                        {isEolPast ? (
                                            <span className="font-medium text-destructive">Expired on {format(eolDate, 'PPP')}</span>
                                        ) : (
                                            <>
                                                <span className="font-medium">{formatDistanceToNowStrict(eolDate, { addSuffix: true })}</span>
                                                <p className="text-xs text-muted-foreground">({format(eolDate, 'PPP')})</p>
                                            </>
                                        )}
                                    </div>
                                ) : <span className="font-medium">N/A</span>}
                            </div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Purchase Date</span><span className="font-medium">{asset.purchase_date ? format(new Date(asset.purchase_date), 'PPP') : 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Purchase Cost</span><span className="font-medium">{formatCurrency(asset.purchase_value, asset.original_currency)}</span></div>
                            
                            {isVehicleCategory ? (
                                <>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Brand</span><span className="font-medium">{asset.brand || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Model</span><span className="font-medium">{asset.vehicle_model || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Year</span><span className="font-medium">{asset.year || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">License Plate</span><span className="font-medium">{asset.license_plate || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Engine No.</span><span className="font-medium">{asset.engine_no || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">VIN</span><span className="font-medium">{asset.vin || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Mileage</span><span className="font-medium">{asset.mileage ? `${asset.mileage.toLocaleString()} km` : 'N/A'}</span></div>
                                </>
                            ) : (
                                <>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">CPU (Product)</span><span className="font-medium">{asset.cpu || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">GPU (Product)</span><span className="font-medium">{asset.gpu || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Operating System (Product)</span><span className="font-medium">{asset.operating_system || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">RAM (Product)</span><span className="font-medium">{asset.ram || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Screen Size (Product)</span><span className="font-medium">{asset.screen_size || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Storage Size (Product)</span><span className="font-medium">{asset.storage_size || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Hostname</span><span className="font-medium">{asset.hostname || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">IP Address</span><span className="font-medium">{asset.ip_address || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">MAC Address</span><span className="font-medium">{asset.mac_address || 'N/A'}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Size</span><span className="font-medium">{asset.size || 'N/A'}</span></div>
                                </>
                            )}
                            
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Notes</span><span className="font-medium">{asset.notes || 'N/A'}</span></div>
                            <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Created</span><span className="font-medium">{format(new Date(asset.created_at), 'PPP')}</span></div>
                        </div>

                        {/* Right Column */}
                        <div>
                             <h4 className="font-semibold mb-2 text-lg text-transparent select-none">.</h4>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Product</span><div className="flex items-center gap-2"><span className="font-medium">{asset.item_name}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Category</span><div className="flex items-center gap-2"><span className="font-medium">{asset.groups?.categories?.name}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Supplier</span><div className="flex items-center gap-2"><span className="font-medium">{asset.supplier}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Depreciation</span><div className="flex items-center gap-2"><span className="font-medium">{asset.depreciation ? `${asset.depreciation}%` : 'N/A'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Location</span><div className="flex items-center gap-2"><span className="font-medium">{asset.locations?.name}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                            <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Department</span><div className="flex items-center gap-2"><span className="font-medium">{asset.departments?.name}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                        </div>
                    </div>
                    <div className="mt-8 pt-6 border-t">
                        <h4 className="font-semibold mb-4 text-lg">Dell Warranty Information</h4>
                        <div className="space-y-4">
                            <p className="text-sm text-muted-foreground">
                                Onsite Service After Remote Diagnosis (Consumer Customer)/ Next Business Day Onsite After Remote Diagnosis (for business Customer)
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                                {asset.purchase_date && (
                                     <Badge variant="secondary">Start Date: {format(new Date(asset.purchase_date), 'yyyy-MM-dd')}</Badge>
                                )}
                                {warrantyExpiryDate && (
                                    <Badge variant={isWarrantyExpired ? 'destructive' : 'success'}>
                                        {isWarrantyExpired ? `Expired` : `Expires`} {formatDistanceToNowStrict(warrantyExpiryDate, { addSuffix: true })}
                                        {' '}({format(warrantyExpiryDate, 'yyyy-MM-dd')})
                                    </Badge>
                                )}
                            </div>
                            <Button variant="outline">
                                <RefreshCw className="mr-2 h-4 w-4" />
                                Refresh Warranty Information
                            </Button>
                        </div>
                    </div>
                    <div className="mt-8 pt-6 border-t">
                        <h4 className="font-semibold mb-4 text-lg">Depreciation</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                            <div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Depreciation</span><span className="font-medium">{asset.item_name} Depreciation</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Duration</span><span className="font-medium">{depreciationDuration} months</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Minimum Value</span><span className="font-medium">{formatCurrency(minimumValue, asset.original_currency)}</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Purchase Cost</span><span className="font-medium">{formatCurrency(purchaseCost, asset.original_currency)}</span></div>
                            </div>
                            <div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Current Value</span><span className="font-medium">{formatCurrency(currentValue, asset.original_currency)}</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Depreciated</span><span className="font-medium">{formatCurrency(totalDepreciated, asset.original_currency)}</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Monthly Depreciation</span><span className="font-medium">{formatCurrency(monthlyDepreciation, asset.original_currency)}</span></div>
                                <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Months Left</span><span className="font-medium">{monthsLeft}</span></div>
                            </div>
                        </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="checkout" className="mt-4">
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
                                  {entry.condition && <p className="mt-1">Condition: {entry.condition}</p>}
                                  {(entry.location_name || entry.department_name || entry.floor_name) && (
                                    <div className="mt-2 text-xs grid grid-cols-1 sm:grid-cols-3 gap-x-2">
                                      {entry.location_name && <span>Location: {entry.location_name}</span>}
                                      {entry.department_name && <span>Department: {entry.department_name}</span>}
                                      {entry.floor_name && <span>Floor: {entry.floor_name}</span>}
                                    </div>
                                  )}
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
                        No checkout history for this asset.
                      </div>
                    )}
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
                                              : `Checked in from ${entry.requested_by}`}.
                                          {entry.remarks && ` Notes: ${entry.remarks}`}
                                      </TableCell>
                                  </TableRow>
                              ))
                          ) : (
                              <TableRow>
                                  <TableCell colSpan={4} className="h-24 text-center">
                                      No change history for this asset.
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
                    <CardHeader className="flex flex-row items-center justify-between gap-4">
                        <CardTitle>Attachments ({attachments.length})</CardTitle>
                        <Button onClick={() => setUploadDialogOpen(true)} disabled={isDisposed}>
                            <Upload className="mr-2 h-4 w-4" />
                            Upload File
                        </Button>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>FILE</TableHead>
                                        <TableHead>NOTES</TableHead>
                                        <TableHead>UPLOADED</TableHead>
                                        <TableHead className="text-right">ACTIONS</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {attachments.length > 0 ? (
                                        attachments.map(att => (
                                            <TableRow key={att.id}>
                                                <TableCell>
                                                  <a href={att.file_url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline flex items-center gap-2">
                                                      <DownloadCloud className="h-4 w-4" />
                                                      {att.file_name}
                                                  </a>
                                                </TableCell>
                                                <TableCell>{att.notes || '-'}</TableCell>
                                                <TableCell>{format(new Date(att.created_at), 'PPP')}</TableCell>
                                                <TableCell className="text-right">
                                                    <Button variant="ghost" size="icon" onClick={() => setAttachmentToDelete(att)}>
                                                        <Trash2 className="h-4 w-4 text-destructive"/>
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                                No attachments yet.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="maintenances" className="mt-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Maintenances</CardTitle>
                     {isDisposed ? (
                      <Button disabled>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        New Maintenance
                      </Button>
                    ) : (
                      <Button asChild>
                        <Link href={`/asset/maintenances/new?assetId=${asset.id}`}>
                          <PlusCircle className="mr-2 h-4 w-4" />
                          New Maintenance
                        </Link>
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>TYPE</TableHead>
                          <TableHead>NAME</TableHead>
                          <TableHead>START DATE</TableHead>
                          <TableHead>COMPLETION DATE</TableHead>
                          <TableHead>COST</TableHead>
                          <TableHead>SUPPLIER</TableHead>
                          <TableHead>NOTES</TableHead>
                          <TableHead>ATTACHMENTS</TableHead>
                          <TableHead>EDIT</TableHead>
                          <TableHead>DELETE</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {maintenances.length > 0 ? (
                          maintenances.map((maint: AssetMaintenance) => (
                            <TableRow key={maint.id}>
                              <TableCell>{maint.maintenance_type}</TableCell>
                              <TableCell>{maint.title}</TableCell>
                              <TableCell>{maint.start_date ? format(new Date(maint.start_date), 'PPP') : '-'}</TableCell>
                              <TableCell>{maint.completion_date ? format(new Date(maint.completion_date), 'PPP') : '-'}</TableCell>
                              <TableCell>{maint.cost ? formatCurrency(maint.cost, maint.currency) : '-'}</TableCell>
                              <TableCell>
                                {maint.suppliers ? (
                                  <Link href={`/data-manage/suppliers`} className="text-primary hover:underline">
                                    {maint.suppliers.supplier_company_name}
                                  </Link>
                                ) : '-'}
                              </TableCell>
                              <TableCell>{maint.notes || '-'}</TableCell>
                              <TableCell>
                                 {maint.attachment_url ? (
                                  <a href={maint.attachment_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1">
                                    <LinkIcon className="h-4 w-4" />
                                    View
                                  </a>
                                ) : '-'}
                              </TableCell>
                              <TableCell>
                                <Button variant="ghost" size="icon" onClick={() => setMaintenanceToEdit(maint)}>
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </TableCell>
                              <TableCell>
                                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => setMaintenanceToDelete(maint)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow>
                            <TableCell colSpan={10} className="h-24 text-center">
                              No maintenance history for this asset.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
              {isITCategory && (
                  <TabsContent value="licenses" className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Licenses</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-muted-foreground">No licenses associated with this asset.</p>
                        </CardContent>
                    </Card>
                  </TabsContent>
              )}
            </Tabs>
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
            <CheckinForm part={asset} onCheckin={handleCheckin} tableName="asset_parts" />
          </DialogContent>
      </Dialog>
      {/* Clone Dialog */}
      <Dialog open={isCloneDialogOpen} onOpenChange={setCloneDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Clone Asset: {asset.item_name}</DialogTitle>
            <DialogDescription>
              A new asset will be created with the following details. Update as needed. The Asset Name and Serial Number should be unique.
            </DialogDescription>
          </DialogHeader>
          <CreatePartForm onPartCreated={handleCloneSuccess} tableName="asset_parts" partToClone={asset} />
        </DialogContent>
      </Dialog>
      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Asset: {asset.item_name}</DialogTitle>
            <DialogDescription>
              Update the details for this asset.
            </DialogDescription>
          </DialogHeader>
          <EditPartForm
            part={asset}
            onPartUpdated={handleAssetUpdated}
            tableName="asset_parts"
          />
        </DialogContent>
      </Dialog>
      {/* Return Date Dialog */}
       <Dialog open={isReturnDateDialogOpen} onOpenChange={setReturnDateDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Change Expected Return Date</DialogTitle>
            </DialogHeader>
            <div className="py-4 space-y-2">
                <Label htmlFor="return-date">Change to</Label>
                <Popover>
                    <PopoverTrigger asChild>
                        <Button
                            id="return-date"
                            variant={"outline"}
                            className={cn("w-full justify-start text-left font-normal", !newReturnDate && "text-muted-foreground")}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {newReturnDate ? format(newReturnDate, "PPP") : <span>mm/dd/yyyy</span>}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                        <Calendar
                            mode="single"
                            selected={newReturnDate}
                            onSelect={setNewReturnDate}
                            initialFocus
                        />
                    </PopoverContent>
                </Popover>
            </div>
            <DialogFooter>
                <Button variant="link" size="sm" className="p-0 h-auto mr-auto" onClick={() => setNewReturnDate(undefined)}>Clear date</Button>
                <Button variant="outline" onClick={() => setReturnDateDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleUpdateReturnDate}><Save className="mr-2 h-4 w-4" /> Save</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the asset "{asset.item_name}".
                    If this is the last asset of its type, all associated checkout history will also be deleted.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    
    <Dialog open={isDisposeDialogOpen} onOpenChange={setDisposeDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Dispose Asset: {asset.item_name}</DialogTitle>
                <DialogDescription>
                    This action will mark the asset as disposed. This action cannot be undone. Add any disposal notes or attachments below.
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="disposal-notes" className="text-right">Notes</Label>
                    <Textarea id="disposal-notes" value={disposalNotes} onChange={(e) => setDisposalNotes(e.target.value)} className="col-span-3" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="disposal-file" className="text-right">Attachment</Label>
                    <Input id="disposal-file" type="file" className="col-span-3" onChange={(e) => setDisposalFile(e.target.files ? e.target.files[0] : null)} />
                </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setDisposeDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleDispose} disabled={isDisposing}>
                    {isDisposing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                    Confirm Disposal
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    {/* Upload Dialog */}
    <Dialog open={isUploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Upload Attachment</DialogTitle>
                <DialogDescription>Select a file and add optional notes.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="file-upload" className="text-right">File</Label>
                    <Input id="file-upload" type="file" className="col-span-3" onChange={(e) => setFileToUpload(e.target.files ? e.target.files[0] : null)} />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="notes-upload" className="text-right">Notes</Label>
                    <Textarea id="notes-upload" value={uploadNotes} onChange={(e) => setUploadNotes(e.target.value)} className="col-span-3" />
                </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleUploadFile} disabled={isUploading || !fileToUpload}>
                    {isUploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                    Upload
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    
    <AlertDialog open={!!attachmentToDelete} onOpenChange={() => setAttachmentToDelete(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This will permanently delete the attachment "{attachmentToDelete?.file_name}". This action cannot be undone.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteAttachment}>Delete</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>

    {/* Maintenance Edit Dialog */}
    <Dialog open={!!maintenanceToEdit} onOpenChange={() => setMaintenanceToEdit(null)}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Edit Maintenance</DialogTitle>
          <DialogDescription>
            Update the details for this maintenance record.
          </DialogDescription>
        </DialogHeader>
        {maintenanceToEdit && (
          <MaintenanceForm
            maintenance={maintenanceToEdit}
            onFormSubmitted={handleMaintenanceUpdated}
          />
        )}
      </DialogContent>
    </Dialog>

    {/* Maintenance Delete Dialog */}
    <AlertDialog open={!!maintenanceToDelete} onOpenChange={() => setMaintenanceToDelete(null)}>
      <AlertDialogContent>
        <DialogHeader>
          <DialogTitle>Are you sure you want to delete this maintenance record?</DialogTitle>
          <AlertDialogDescription>
            This action will permanently delete the maintenance record for "{maintenanceToDelete?.title}". This action cannot be undone.
          </AlertDialogDescription>
        </DialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDeleteMaintenance}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    </AppLayout>
  );
}
