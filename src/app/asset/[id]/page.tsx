'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { SparePart, Location, Department, Transaction, AssetMaintenance, AssetAttachment } from '@/types';
import { TransactionType } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  ArrowLeft, Edit, Trash2, Copy, User, MapPin, RefreshCw, Save, 
  Upload, PlusCircle, Link as LinkIcon, DownloadCloud, Loader2, 
  Archive, Info, Cpu, Car, Banknote, MessageSquare, Hash, Palette, 
  CheckCircle2, Package, Tag, Building, Briefcase, HardDrive, 
  Settings, Monitor, Gauge, Maximize, Settings2, Layers, Clock,
  ArrowUpRight, ArrowDownLeft, History, Image as ImageIcon
} from 'lucide-react';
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
import { format, formatDistanceToNowStrict, isPast, differenceInDays } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CreatePartForm } from '@/components/CreatePartForm';
import { EditPartForm } from '@/components/EditPartForm';
import { Textarea } from '@/components/ui/textarea';
import { MaintenanceForm } from '@/components/MaintenanceForm';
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
  const sessionRef = useRef<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState<Date | null>(null);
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

  const assetId = params?.id as string;

  const fetchAssetData = useCallback(async () => {
      if (!assetId) return;
      setLoading(true);
      try {
          const { data: assetData, error: assetError } = await supabase
              .from('asset_parts')
              .select('*, locations(*), departments(*), types(name), colors(name), groups(*, categories(*))')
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

          if (locationsRes.error) throw locationsRes.error;
          if (historyRes.error) throw historyRes.error;
          if (maintenancesRes.error) throw maintenancesRes.error;
          if (attachmentsRes.error) throw attachmentsRes.error;

          setHistory(historyRes.data || []);
          setAsset(assetData as Asset);
          setLocations(locationsRes.data || []);
          setMaintenances(maintenancesRes.data || []);
          setAttachments(attachmentsRes.data || []);

      } catch (error) {
        console.error('Error fetching asset details', error);
        setAsset(null);
      } finally {
        setLoading(false);
      }
  }, [assetId]);

  useEffect(() => {
    setNow(new Date());

    const getSession = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (currentSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = currentSession;
        setSession(currentSession);
      }
      if (!currentSession) {
        router.push('/login');
      }
    };
    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (newSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = newSession;
        setSession(newSession);
      }
    });

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (session && assetId) {
      fetchAssetData();
    }
  }, [session, assetId, fetchAssetData]);

  const handleCheckin = () => {
    fetchAssetData();
    setCheckinOpen(false);
  };

  const handleCloneSuccess = () => {
    setCloneDialogOpen(false);
    toast({ title: 'Asset Cloned Successfully!' });
  };
  
  const handleAssetUpdated = () => {
    setEditDialogOpen(false);
    fetchAssetData();
    toast({ title: 'Asset Updated Successfully!' });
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
      fetchAssetData();
    } catch (error) {
      toast({ title: 'Error updating return date', description: (error as Error).message, variant: 'destructive' });
    }
  };
  
  const handleDelete = async () => {
    if (!asset) return;
    try {
      const { count, error: countError } = await supabase
        .from('asset_parts')
        .select('id', { count: 'exact' })
        .eq('item_code', asset.item_code!);
      
      if (countError) throw countError;

      if (count === 1) {
        await supabase.from('transactions').delete().eq('item_code', asset.item_code!).eq('part_type', 'asset_parts');
      }

      await supabase.from('asset_parts').delete().eq('id', asset.id);
      toast({ title: 'Asset Deleted' });
      router.push('/asset');
    } catch (error) {
      toast({ title: 'Error deleting asset', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setDeleteDialogOpen(false);
    }
  };

  const handleDispose = async () => {
    if (!asset) return;
    setIsDisposing(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !user.email) return;

      if (disposalFile) {
        const fileName = `${user.id}-${Date.now()}-${disposalFile.name.replace(/[^\w.-]/g, '_')}`;
        const filePath = `asset-attachments/${fileName}`;
        await supabase.storage.from('images').upload(filePath, disposalFile);
        const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
        await supabase.from('asset_attachments').insert({
          asset_id: asset.id,
          file_name: `Disposal - ${disposalFile.name}`,
          file_url: publicUrl,
          notes: disposalNotes,
          user_id: user.id
        });
      }
      
      await supabase.from('asset_parts').update({ 
          status: 'Disposed', 
          owner: null,
          dispose_date: new Date().toISOString(),
          disposed_by: user.email,
        }).eq('id', asset.id);

      toast({ title: 'Asset Disposed' });
      fetchAssetData();
    } catch (error) {
      toast({ title: 'Error disposing asset', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setDisposeDialogOpen(false);
        setIsDisposing(false);
        setFileToUpload(null);
        setDisposalNotes('');
    }
  };

  const handleUploadFile = async () => {
    if (!fileToUpload || !asset) return;
    setIsUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated.");
      const fileName = `${user.id}-${Date.now()}-${fileToUpload.name.replace(/[^\w.-]/g, '_')}`;
      const filePath = `asset-attachments/${fileName}`;
      await supabase.storage.from('images').upload(filePath, fileToUpload);
      const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
      await supabase.from('asset_attachments').insert({
        asset_id: asset.id,
        file_name: fileToUpload.name,
        file_url: publicUrl,
        notes: uploadNotes,
        user_id: user.id
      });
      toast({ title: "File uploaded successfully!" });
      setUploadDialogOpen(false);
      setFileToUpload(null);
      setUploadNotes('');
      fetchAssetData();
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
      const filePath = url.pathname.split('/images/')[1];
      if (filePath) {
        await supabase.storage.from('images').remove([filePath]);
      }
      await supabase.from('asset_attachments').delete().eq('id', attachmentToDelete.id);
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
    toast({ title: 'Maintenance Updated Successfully!' });
  };

  const handleDeleteMaintenance = async () => {
    if (!maintenanceToDelete) return;
    try {
      if (maintenanceToDelete.attachment_url) {
          const filePath = new URL(maintenanceToDelete.attachment_url).pathname.split('/images/')[1];
          if (filePath) await supabase.storage.from('images').remove([filePath]);
      }
      await supabase.from('asset_maintenances').delete().eq('id', maintenanceToDelete.id);
      toast({ title: "Maintenance record deleted" });
      fetchAssetData();
    } catch (error) {
       toast({ title: "Delete Failed", description: (error as Error).message, variant: "destructive" });
    } finally {
        setMaintenanceToDelete(null);
    }
  };

  const financialCalculations = useMemo(() => {
    if (!asset || !now) return null;
    const usdCost = Number(asset.equivalent_in_usd || 0);
    const receiveDate = asset.receive_date ? new Date(asset.receive_date) : (asset.purchase_date ? new Date(asset.purchase_date) : new Date());
    const usefulLifeYears = asset.useful_life || asset.groups?.useful_life || 5;
    const yearlyDepr = usefulLifeYears > 0 ? usdCost / usefulLifeYears : 0;
    const dailyDepr = yearlyDepr / 365;
    const daysPassed = Math.max(0, differenceInDays(now, receiveDate) + 1);
    const totalAccumulated = Math.min(usdCost, daysPassed * dailyDepr);
    const currentValue = usdCost - totalAccumulated;
    return { usdCost, usefulLifeYears, yearlyDepr, dailyDepr, daysPassed, totalAccumulated, currentValue };
  }, [asset, now]);

  const categoryType = useMemo(() => {
    if (!asset?.groups?.categories?.name) return 'general';
    const name = asset.groups.categories.name.toLowerCase();
    if (name.includes('ຄອມພິວເຕີ') || name.includes('computer') || name.includes('it') || name.includes('laptop')) return 'computer';
    if (name.includes('ພາຫະນະ') || name.includes('vehicle') || name.includes('car')) return 'vehicle';
    return 'general';
  }, [asset]);

  if (loading || !session || !now) return <AppLayout session={session}><AssetDetailSkeleton /></AppLayout>;
  if (!asset) return <AppLayout session={session}><div className="p-8 text-center"><h2 className="text-2xl font-bold mb-4">Asset Not Found</h2><Button asChild className="mt-4"><Link href="/asset"><ArrowLeft className="mr-2 h-4 w-4" />Back to Assets</Link></Button></div></AppLayout>;

  const isDeployed = !!asset.owner;
  const isDisposed = asset.status === 'Disposed';
  const isLocationOwner = locations.some(loc => loc.name === asset.owner);
  const eolDate = asset.end_of_life_date ? new Date(asset.end_of_life_date) : null;
  const isEolPast = eolDate ? isPast(eolDate) : false;
  const warrantyExpiryDate = asset.warranty_expiry ? new Date(asset.warranty_expiry) : null;
  const isWarrantyExpired = warrantyExpiryDate ? isPast(warrantyExpiryDate) : false;
  const disposalAttachments = attachments.filter(att => att.file_name?.startsWith('Disposal - '));

  const DetailRow = ({ label, value, icon: Icon, color }: { label: string, value: string | number | null | undefined, icon?: any, color?: string }) => {
    if (value === null || value === undefined || value === '') return null;
    return (
      <div className="flex justify-between py-2 border-b last:border-0 items-center">
        <span className="text-muted-foreground flex items-center gap-2">
          {Icon && <Icon className="h-3.5 w-3.5" />}
          {label}
        </span>
        <span className={cn("font-medium", color)}>{value}</span>
      </div>
    );
  };

  const displayUsefulLife = asset.useful_life || asset.groups?.useful_life;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-6 space-y-4">
        <div className="text-sm text-muted-foreground"><Link href="/asset" className="hover:underline">Assets</Link><span className="mx-2">/</span><span>Show Asset</span></div>
        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div className="flex items-center gap-4">
            <img src={asset.image_url || 'https://placehold.co/100'} alt={asset.item_name || 'Asset'} className="w-20 h-20 object-cover rounded-md border" />
            <div><h1 className="text-3xl font-bold">{asset.item_name}</h1><p className="text-muted-foreground">Asset ID: {asset.id.substring(0, 8)} | Asset Name: {asset.asset_name || 'N/A'}</p></div>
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
                <CardHeader><CardTitle className="text-lg">Current Status</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                    {isDeployed ? (
                        <>
                         <div className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-sm font-medium text-primary"><span className="h-2 w-2 shrink-0 rounded-full bg-primary" /><span>Deployed</span></div>
                         <div className="text-sm space-y-1"><p className="text-muted-foreground">To:</p><p className="font-semibold flex items-center gap-2">{isLocationOwner ? <MapPin className="h-4 w-4" /> : <User className="h-4 w-4" />}{asset.owner}</p></div>
                          <div className="text-sm space-y-1"><p className="text-muted-foreground">Due Back:</p><p className="font-semibold flex items-center gap-1">{asset.expected_return_date ? format(new Date(asset.expected_return_date), 'PPP') : 'Indefinite'}<button onClick={() => { setNewReturnDate(asset.expected_return_date ? new Date(asset.expected_return_date) : undefined); setReturnDateDialogOpen(true); }}><Edit className="h-3 w-3 text-muted-foreground"/></button></p></div>
                         <Button className="w-full" onClick={() => setCheckinOpen(true)} disabled={isDisposed}>&lt; Checkin</Button>
                        </>
                    ) : asset.status === 'Disposed' ? (
                        <>
                            <div className="inline-flex items-center gap-1.5 rounded-md bg-destructive/10 px-2 py-1 text-sm font-medium text-destructive"><span className="h-2 w-2 shrink-0 rounded-full bg-destructive" /><span>Disposed</span></div>
                            {asset.dispose_date && <div className="text-sm space-y-1"><p className="text-muted-foreground">On:</p><p className="font-semibold">{format(new Date(asset.dispose_date), 'PPP')}</p></div>}
                            {asset.disposed_by && <div className="text-sm space-y-1"><p className="text-muted-foreground">By:</p><p className="font-semibold">{asset.disposed_by}</p></div>}
                            {disposalAttachments.length > 0 && (
                                <div className="text-sm space-y-2 pt-4 mt-4 border-t"><p className="font-semibold">Disposal Details:</p>{disposalAttachments.map(att => (
                                        <div key={att.id}>{att.file_url && <a href={att.file_url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline flex items-center gap-2 text-sm"><DownloadCloud className="h-4 w-4" /><span>{att.file_name.replace('Disposal - ', '')}</span></a>}{att.notes && <p className="text-muted-foreground mt-1 pl-6">{att.notes}</p>}</div>
                                    ))}</div>
                            )}
                        </>
                    ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-md bg-chart-2/10 px-2 py-1 text-sm font-medium text-chart-2"><span className="h-2 w-2 shrink-0 rounded-full bg-chart-2" /><span>{asset.status || 'Ready to Deploy'}</span></div>
                    )}
                </CardContent>
             </Card>
          </div>
          <div className="lg:col-span-2 lg:order-1">
            <Tabs defaultValue="about">
              <TabsList><TabsTrigger value="about">About</TabsTrigger><TabsTrigger value="checkout">Checkout Log</TabsTrigger><TabsTrigger value="changelog">Change Log</TabsTrigger><TabsTrigger value="attachments">Attachments</TabsTrigger><TabsTrigger value="maintenances">Maintenances</TabsTrigger></TabsList>
              <TabsContent value="about" className="mt-4">
                <Card>
                  <CardHeader><CardTitle className="text-lg">General Information</CardTitle></CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                        <div>
                            <h4 className="font-semibold mb-2 text-primary flex items-center gap-2"><Info className="h-4 w-4"/>Identity Details</h4>
                            <DetailRow label="Serial Number" value={asset.serial_number} icon={Archive} />
                            <DetailRow label="Asset Name" value={asset.asset_name} icon={Info} />
                            <DetailRow label="Purchase Date" value={asset.purchase_date ? format(new Date(asset.purchase_date), 'PPP') : null} icon={Save} />
                            <DetailRow label="Purchase Cost" value={formatCurrency(asset.purchase_value, asset.original_currency)} icon={Banknote} />
                            <DetailRow label="Cost (USD)" value={formatCurrency(asset.equivalent_in_usd, 'USD')} icon={Banknote} />
                            <DetailRow label="Exchange Rate" value={asset.exchange_rate ? asset.exchange_rate.toLocaleString('en-US') : null} icon={RefreshCw} />
                            <DetailRow label="Color" value={asset.colors?.name} icon={Palette} />
                            <DetailRow label="Condition" value={asset.condition} icon={CheckCircle2} />
                            <div className="flex justify-between py-2 border-b last:border-0 items-start">
                                <span className="text-muted-foreground flex items-center gap-2"><RefreshCw className="h-3.5 w-3.5" />End of Life</span>
                                {eolDate ? (<div className="text-right">{isEolPast ? <span className="font-medium text-destructive">Expired on {format(eolDate, 'PPP')}</span> : <><span className="font-medium">{formatDistanceToNowStrict(eolDate, { addSuffix: true })}</span><p className="text-xs text-muted-foreground">({format(eolDate, 'PPP')})</p></>}</div>) : <span className="font-medium">N/A</span>}
                            </div>
                        </div>
                        <div>
                            <h4 className="font-semibold mb-2 text-primary flex items-center gap-2"><MapPin className="h-4 w-4"/>Classification</h4>
                            <DetailRow label="Category" value={asset.groups?.categories?.name} icon={Layers} />
                            <DetailRow label="Group" value={asset.groups?.name} icon={Package} />
                            <DetailRow label="Type" value={asset.types?.name} icon={Tag} />
                            <DetailRow label="Manufacturer" value={asset.manufacturer} icon={Building} />
                            <DetailRow label="Current Location" value={asset.locations?.name} icon={MapPin} />
                            <DetailRow label="Department" value={asset.departments?.name} icon={Briefcase} />
                            <DetailRow label="Useful Life" value={displayUsefulLife ? `${displayUsefulLife} Years` : null} icon={Clock} />
                        </div>
                    </div>

                    {categoryType === 'computer' && (
                        <div className="mt-8 pt-6 border-t">
                            <h4 className="font-semibold mb-4 text-primary flex items-center gap-2"><Cpu className="h-4 w-4"/>Technical Specifications</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                                <DetailRow label="CPU" value={asset.cpu} icon={Cpu} />
                                <DetailRow label="GPU" value={asset.gpu} icon={Cpu} />
                                <DetailRow label="RAM" value={asset.ram} icon={Layers} />
                                <DetailRow label="Storage" value={asset.storage_size} icon={HardDrive} />
                                <DetailRow label="OS" value={asset.operating_system} icon={Settings} />
                                <DetailRow label="Screen Size" value={asset.screen_size} icon={Monitor} />
                            </div>
                        </div>
                    )}

                    {categoryType === 'vehicle' && (
                        <div className="mt-8 pt-6 border-t">
                            <h4 className="font-semibold mb-4 text-primary flex items-center gap-2"><Car className="h-4 w-4"/>Vehicle Details</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                                <DetailRow label="Brand" value={asset.brand} icon={Car} />
                                <DetailRow label="Model" value={asset.vehicle_model} icon={Car} />
                                <DetailRow label="License Plate" value={asset.license_plate} icon={Hash} />
                                <DetailRow label="Engine No" value={asset.engine_no} icon={Hash} />
                                <DetailRow label="VIN" value={asset.vin} icon={Hash} />
                                <DetailRow label="Year" value={asset.year} icon={Save} />
                                <DetailRow label="Mileage" value={asset.mileage ? `${asset.mileage.toLocaleString()} km` : null} icon={Gauge} />
                            </div>
                        </div>
                    )}

                    {categoryType === 'general' && asset.size && (
                        <div className="mt-8 pt-6 border-t">
                            <h4 className="font-semibold mb-4 text-primary flex items-center gap-2"><Settings2 className="h-4 w-4"/>Attributes</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                                <DetailRow label="Size" value={asset.size} icon={Maximize} />
                            </div>
                        </div>
                    )}

                    {asset.notes && (
                        <div className="mt-8 pt-6 border-t text-sm">
                            <h4 className="font-semibold mb-2 text-primary flex items-center gap-2"><MessageSquare className="h-4 w-4"/>Notes</h4>
                            <p className="bg-muted/30 p-4 rounded-md text-muted-foreground whitespace-pre-wrap">{asset.notes}</p>
                        </div>
                    )}

                    {financialCalculations && (
                        <div className="mt-8 pt-6 border-t">
                            <h4 className="font-semibold mb-4 text-lg">Daily Pro-rata Depreciation</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                                <div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Cost (USD)</span><span className="font-medium">{formatCurrency(financialCalculations.usdCost, 'USD')}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Useful Life</span><span className="font-medium">{financialCalculations.usefulLifeYears} Years</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Daily Depreciation</span><span className="font-medium">{formatCurrency(financialCalculations.dailyDepr, 'USD')}</span></div>
                                </div>
                                <div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Total Accumulated</span><span className="font-medium text-amber-600">{formatCurrency(financialCalculations.totalAccumulated, 'USD')}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Net Book Value</span><span className="font-medium text-primary">{formatCurrency(financialCalculations.currentValue, 'USD')}</span></div>
                                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Days Elapsed</span><span className="font-medium">{financialCalculations.daysPassed} days</span></div>
                                </div>
                            </div>
                        </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="checkout" className="mt-4">
                <Card className="border-none shadow-none bg-transparent">
                  <CardContent className="p-0">
                    {history.length > 0 ? (
                      <div className="space-y-6 relative before:absolute before:inset-y-0 before:left-[19px] before:w-px before:bg-muted-foreground/20">
                        {history.map((entry) => {
                          const isIssue = entry.transaction_type === TransactionType.Issue;
                          return (
                            <div key={entry.id} className="relative pl-12 group">
                              {/* Timeline Dot/Icon */}
                              <div className={cn(
                                "absolute left-0 top-0 size-10 rounded-full border-4 border-background flex items-center justify-center shadow-sm z-10 transition-all group-hover:scale-110 group-hover:shadow-md",
                                isIssue ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-blue-50 text-blue-600 border-blue-100"
                              )}>
                                {isIssue ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownLeft className="h-5 w-5" />}
                              </div>

                              <div className="bg-card border rounded-xl p-5 shadow-sm space-y-4 transition-all hover:shadow-md hover:border-primary/20">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Badge variant={isIssue ? "destructive" : "success"} className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5">
                                      {isIssue ? 'Checkout' : 'Check-in'}
                                    </Badge>
                                    <span className="text-sm font-semibold">
                                      {isIssue ? 'Issued to' : 'Received from'}: <span className="text-primary">{entry.requested_by || 'N/A'}</span>
                                    </span>
                                  </div>
                                  <time className="text-xs text-muted-foreground flex items-center gap-1.5 font-medium whitespace-nowrap">
                                    <Clock className="h-3.5 w-3.5" />
                                    {format(new Date(entry.created_at), 'PPP p')}
                                  </time>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] bg-muted/30 p-3 rounded-lg border border-dashed border-muted-foreground/20">
                                  <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                                    <MapPin className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold opacity-50">Location</span>
                                      <span className="truncate font-medium" title={entry.location_name || 'N/A'}>
                                        {entry.location_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 text-muted-foreground border-t sm:border-t-0 sm:border-l sm:pl-4 min-w-0 pt-2 sm:pt-0">
                                    <Briefcase className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold opacity-50">Department</span>
                                      <span className="truncate font-medium" title={entry.department_name || 'N/A'}>
                                        {entry.department_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 text-muted-foreground border-t sm:border-t-0 sm:border-l sm:pl-4 min-w-0 pt-2 sm:pt-0">
                                    <Layers className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold opacity-50">Floor</span>
                                      <span className="truncate font-medium" title={entry.floor_name || 'N/A'}>
                                        {entry.floor_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-3">
                                  {entry.remarks && (
                                    <div className="flex items-start gap-2 text-sm">
                                      <MessageSquare className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                                      <p className="leading-relaxed text-muted-foreground italic">
                                        "{entry.remarks}"
                                      </p>
                                    </div>
                                  )}
                                  
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1 border-t border-muted-foreground/5">
                                    <div className="size-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold">
                                      {(entry.issued_by || entry.received_by || 'S').substring(0, 1).toUpperCase()}
                                    </div>
                                    <span>Logged by: <span className="font-medium text-foreground">{entry.issued_by || entry.received_by || 'System'}</span></span>
                                  </div>
                                </div>

                                {entry.photo_url && (
                                  <div className="pt-1">
                                    <a 
                                      href={entry.photo_url} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="inline-flex items-center gap-2 text-[11px] font-bold text-primary hover:bg-primary/10 px-3 py-1.5 rounded-lg border border-primary/10 transition-all active:scale-95"
                                    >
                                      <ImageIcon className="h-3.5 w-3.5" />
                                      View Evidence Attachment
                                    </a>
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-20 bg-card border border-dashed rounded-2xl">
                        <div className="size-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
                          <History className="h-8 w-8 text-muted-foreground/30" />
                        </div>
                        <h3 className="text-lg font-semibold text-foreground">No Checkout History</h3>
                        <p className="text-sm text-muted-foreground max-w-[280px] mx-auto mt-2 leading-relaxed">
                          When this asset is deployed to a person or project, the activity trail will be automatically tracked here.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="changelog" className="mt-4">
                <Card>
                  <CardHeader><CardTitle>Change Log</CardTitle></CardHeader>
                  <CardContent><Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>User</TableHead><TableHead>Action</TableHead><TableHead>Details</TableHead></TableRow></TableHeader><TableBody>{history.length > 0 ? (history.slice((changelogPage - 1) * changelogRowsPerPage, changelogPage * changelogRowsPerPage).map((entry) => (<TableRow key={entry.id}><TableCell>{format(new Date(entry.created_at), 'PPP p')}</TableCell><TableCell>{entry.transaction_type === TransactionType.Issue ? entry.issued_by : entry.received_by}</TableCell><TableCell><Badge variant={entry.transaction_type === TransactionType.Issue ? 'destructive' : 'success'}>{entry.transaction_type === TransactionType.Issue ? 'Checkout' : 'Check-in'}</Badge></TableCell><TableCell>{entry.transaction_type === TransactionType.Issue ? `Checked out to ${entry.requested_by}` : `Checked in from ${entry.requested_by}`}.{entry.remarks && ` Notes: ${entry.remarks}`}</TableCell></TableRow>))) : (<TableRow><TableCell colSpan={4} className="h-24 text-center">No history.</TableCell></TableRow>)}</TableBody></Table></CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="attachments" className="mt-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-4">
                    <CardTitle>Attachments ({attachments.length})</CardTitle>
                    <Button onClick={() => setUploadDialogOpen(true)} disabled={isDisposed}><Upload className="mr-2 h-4 w-4" /> Upload File</Button>
                  </CardHeader>
                  <CardContent>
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
                              <TableCell><a href={att.file_url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline flex items-center gap-2"><DownloadCloud className="h-4 w-4" />{att.file_name}</a></TableCell>
                              <TableCell>{att.notes || '-'}</TableCell>
                              <TableCell>{format(new Date(att.created_at), 'PPP')}</TableCell>
                              <TableCell className="text-right"><Button variant="ghost" size="icon" onClick={() => setAttachmentToDelete(att)}><Trash2 className="h-4 w-4 text-destructive"/></Button></TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">No attachments yet.</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="maintenances" className="mt-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Maintenances</CardTitle>
                    {isDisposed ? <Button disabled><PlusCircle className="mr-2 h-4 w-4" /> New</Button> : <Button asChild><Link href={`/asset/maintenances/new?assetId=${asset.id}`}><PlusCircle className="mr-2 h-4 w-4" /> New</Link></Button>}
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>TYPE</TableHead>
                          <TableHead>NAME</TableHead>
                          <TableHead>START</TableHead>
                          <TableHead>COST</TableHead>
                          <TableHead>ACTIONS</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {maintenances.length > 0 ? (
                          maintenances.map((maint) => (
                            <TableRow key={maint.id}>
                              <TableCell>{maint.maintenance_type}</TableCell>
                              <TableCell>{maint.title}</TableCell>
                              <TableCell>{maint.start_date ? format(new Date(maint.start_date), 'PPP') : '-'}</TableCell>
                              <TableCell>{maint.cost ? formatCurrency(maint.cost, maint.currency) : '-'}</TableCell>
                              <TableCell className="flex gap-2"><Button variant="ghost" size="icon" onClick={() => setMaintenanceToEdit(maint)}><Edit className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="text-destructive" onClick={() => setMaintenanceToDelete(maint)}><Trash2 className="h-4 w-4" /></Button></TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={5} className="h-24 text-center">No records.</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      <Dialog open={isCheckinOpen} onOpenChange={setCheckinOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Check-in Asset: {asset.item_name}</DialogTitle></DialogHeader>
          <CheckinForm part={asset} onCheckin={handleCheckin} tableName="asset_parts" />
        </DialogContent>
      </Dialog>
      
      <Dialog open={isCloneDialogOpen} onOpenChange={setCloneDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Clone Asset: {asset.item_name}</DialogTitle></DialogHeader>
          <CreatePartForm onPartCreated={handleCloneSuccess} tableName="asset_parts" partToClone={asset} />
        </DialogContent>
      </Dialog>
      
      <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit Asset: {asset.item_name}</DialogTitle></DialogHeader>
          <EditPartForm part={asset} onPartUpdated={handleAssetUpdated} tableName="asset_parts" />
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle><AlertDialogDescription>This action cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={isDisposeDialogOpen} onOpenChange={setDisposeDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Dispose Asset</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <Label>Notes</Label>
            <Textarea value={disposalNotes} onChange={(e) => setDisposalNotes(e.target.value)} />
            <Label>Attachment</Label>
            <Input type="file" onChange={(e) => setDisposalFile(e.target.files ? e.target.files[0] : null)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDisposeDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleDispose} disabled={isDisposing}>{isDisposing && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isUploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Upload Attachment</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <Label>File</Label>
            <Input type="file" onChange={(e) => setFileToUpload(e.target.files ? e.target.files[0] : null)} />
            <Label>Notes</Label>
            <Textarea value={uploadNotes} onChange={(e) => setUploadNotes(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleUploadFile} disabled={isUploading || !fileToUpload}>{isUploading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Upload</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={!!attachmentToDelete} onOpenChange={() => setAttachmentToDelete(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleDeleteAttachment}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={!!maintenanceToEdit} onOpenChange={() => setMaintenanceToEdit(null)}>
        <DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Edit Maintenance</DialogTitle></DialogHeader>{maintenanceToEdit && <MaintenanceForm maintenance={maintenanceToEdit} onFormSubmitted={handleMaintenanceUpdated} />}</DialogContent>
      </Dialog>
      
      <AlertDialog open={!!maintenanceToDelete} onOpenChange={() => setMaintenanceToDelete(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleDeleteMaintenance}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
