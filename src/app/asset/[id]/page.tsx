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
  Edit, Trash2, Copy, User, MapPin, 
  Upload, PlusCircle, DownloadCloud, Loader2, 
  Archive, Info, Cpu, Car, MessageSquare, Hash, 
  Layers, Clock, ArrowUpRight, ArrowDownLeft, 
  History, ImageIcon, ShieldCheck, 
  Calendar as CalendarIcon, ChevronRight, Maximize, 
  Settings, Monitor, Gauge, Briefcase, ArrowLeft,
  TrendingUp, Banknote, Package, CheckCircle2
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
import { Calendar as CalendarComponent } from '@/components/ui/calendar';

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
    <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-6">
          <Skeleton className="size-20 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-24 rounded-xl" />
          <Skeleton className="h-10 w-24 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:order-2"><Skeleton className="h-64 w-full rounded-[2rem]" /></div>
        <div className="lg:col-span-2 lg:order-1"><Skeleton className="h-96 w-full rounded-[2rem]" /></div>
      </div>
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
    const deprPercent = usdCost > 0 ? (totalAccumulated / usdCost) * 100 : 0;
    return { usdCost, usefulLifeYears, yearlyDepr, dailyDepr, daysPassed, totalAccumulated, currentValue, deprPercent };
  }, [asset, now]);

  const categoryType = useMemo(() => {
    if (!asset?.groups?.categories?.name) return 'general';
    const name = asset.groups.categories.name.toLowerCase();
    if (name.includes('ຄອມພິວເຕີ') || name.includes('computer') || name.includes('it') || name.includes('laptop')) return 'computer';
    if (name.includes('ພາຫະນະ') || name.includes('vehicle') || name.includes('car')) return 'vehicle';
    return 'general';
  }, [asset]);

  if (loading || !session || !now) return <AppLayout session={session}><AssetDetailSkeleton /></AppLayout>;
  if (!asset) return <AppLayout session={session}><div className="p-8 text-center bg-[#F5F2ED] min-h-full"><h2 className="text-2xl font-bold mb-4">Asset Not Found</h2><Button asChild className="mt-4 rounded-xl shadow-sm"><Link href="/asset"><ArrowLeft className="mr-2 h-4 w-4" />Back to Assets</Link></Button></div></AppLayout>;

  const isDeployed = !!asset.owner;
  const isDisposed = asset.status === 'Disposed';
  const isLocationOwner = locations.some(loc => loc.name === asset.owner);
  const eolDate = asset.end_of_life_date ? new Date(asset.end_of_life_date) : null;
  const isEolPast = eolDate ? isPast(eolDate) : false;
  const warrantyExpiryDate = asset.warranty_expiry ? new Date(asset.warranty_expiry) : null;
  const isWarrantyExpired = warrantyExpiryDate ? isPast(warrantyExpiryDate) : false;
  const disposalAttachments = attachments.filter(att => att.file_name?.startsWith('Disposal - '));

  const DetailRow = ({ label, value, icon: Icon, color, isMono }: { label: string, value: string | number | null | undefined, icon?: any, color?: string, isMono?: boolean }) => {
    if (value === null || value === undefined || value === '') return null;
    return (
      <div className="flex justify-between py-2 border-b border-slate-100 last:border-0 items-center">
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
          {Icon && <Icon className="h-3.5 w-3.5 opacity-50" />}
          {label}
        </span>
        <span className={cn("text-sm font-medium text-slate-900", isMono && "font-mono text-xs", color)}>{value}</span>
      </div>
    );
  };

  const displayUsefulLife = asset.useful_life || asset.groups?.useful_life;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
        {/* Breadcrumb & Title Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href="/asset" className="hover:text-primary transition-colors">Assets</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Show Asset</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="flex items-center gap-6">
              <div className="size-20 rounded-2xl border bg-white shadow-xl flex items-center justify-center overflow-hidden shrink-0 border-white">
                <img src={asset.image_url || 'https://placehold.co/100'} alt={asset.item_name || 'Asset'} className="h-full w-full object-cover" />
              </div>
              <div className="space-y-1">
                <h1 className="text-3xl font-serif font-bold text-slate-900 tracking-tight">{asset.item_name}</h1>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[9px] font-bold bg-white border-slate-200 shadow-sm text-slate-500 tracking-tighter">ID: {asset.id.substring(0, 8).toUpperCase()}</Badge>
                  <Badge variant="outline" className="font-mono text-[9px] font-bold bg-white border-slate-200 shadow-sm text-slate-500 tracking-tighter uppercase">TAG: {asset.item_code || 'N/A'}</Badge>
                  {asset.asset_name && <span className="text-sm text-slate-400 font-medium italic">| {asset.asset_name}</span>}
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
              <Button variant="outline" onClick={() => setDisposeDialogOpen(true)} disabled={isDisposed} className="bg-white rounded-xl shadow-sm h-11 px-5 border-slate-200 font-bold text-xs uppercase tracking-widest text-slate-600">
                <Archive className="mr-2 h-4 w-4" /> Dispose
              </Button>
              <Button variant="outline" onClick={() => setCloneDialogOpen(true)} disabled={isDisposed} className="bg-white rounded-xl shadow-sm h-11 px-5 border-slate-200 font-bold text-xs uppercase tracking-widest text-slate-600">
                <Copy className="mr-2 h-4 w-4" /> Clone
              </Button>
              <Button variant="outline" onClick={() => setEditDialogOpen(true)} disabled={isDisposed} className="bg-white rounded-xl shadow-sm h-11 px-5 border-slate-200 font-bold text-xs uppercase tracking-widest text-slate-600">
                <Edit className="mr-2 h-4 w-4" /> Edit
              </Button>
              <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)} disabled={isDisposed} className="rounded-xl shadow-lg h-11 px-5 font-bold text-xs uppercase tracking-widest active:scale-95 transition-all">
                <Trash2 className="mr-2 h-4 w-4" /> Delete
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start pb-12">
          {/* Status Column */}
          <div className="lg:order-2 space-y-4">
             <Card className="rounded-[2.5rem] border-none shadow-2xl bg-white overflow-hidden group hover:shadow-primary/5 transition-all duration-500">
                <CardHeader className="bg-slate-900 pb-8 pt-6 px-6 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl -mr-16 -mt-16" />
                  <CardTitle className="text-[10px] font-bold uppercase tracking-[0.3em] text-primary-foreground/60 relative z-10">Current Possession</CardTitle>
                  <div className="mt-4 flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Asset State</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={cn(
                          "h-2 w-2 rounded-full",
                          isDeployed ? "bg-primary animate-pulse shadow-[0_0_10px_rgba(59,130,246,0.5)]" : 
                          asset.status === 'Disposed' ? "bg-destructive shadow-[0_0_10px_rgba(239,68,68,0.5)]" : "bg-success shadow-[0_0_10px_rgba(34,197,94,0.5)]"
                        )} />
                        <p className="text-xl font-bold text-white tracking-tight">
                          {isDeployed ? "ACTIVE DEPLOYMENT" : asset.status === 'Disposed' ? "DECOMMISSIONED" : "IN STORAGE"}
                        </p>
                      </div>
                    </div>
                    <div className="size-12 rounded-2xl bg-white/5 backdrop-blur-md flex items-center justify-center border border-white/10 shadow-inner">
                      {isDeployed ? <Package className="h-6 w-6 text-primary" /> : asset.status === 'Disposed' ? <Archive className="h-6 w-6 text-destructive" /> : <ShieldCheck className="h-6 w-6 text-success" />}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6 -mt-4 bg-white rounded-t-[2rem] relative z-20 space-y-6 shadow-[0_-8px_30px_rgb(0,0,0,0.04)]">
                    {isDeployed ? (
                        <div className="space-y-6">
                          <div className="space-y-3">
                            <div className="flex items-start gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 group/item hover:bg-white hover:border-primary/20 transition-all duration-300 shadow-sm">
                              <div className="size-10 rounded-xl bg-white shadow-sm flex items-center justify-center border border-slate-100 shrink-0 text-slate-400 group-hover/item:text-primary transition-colors">
                                {isLocationOwner ? <MapPin className="h-5 w-5" /> : <User className="h-5 w-5" />}
                              </div>
                              <div className="space-y-0.5 min-w-0">
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">In Custody of</p>
                                <p className="font-bold text-slate-900 truncate text-sm">{asset.owner}</p>
                              </div>
                            </div>
                            
                            <div className="flex items-start gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 group/item hover:bg-white hover:border-primary/20 transition-all duration-300 shadow-sm">
                              <div className="size-10 rounded-xl bg-white shadow-sm flex items-center justify-center border border-slate-100 shrink-0 text-slate-400 group-hover/item:text-primary transition-colors">
                                <Clock className="h-5 w-5" />
                              </div>
                              <div className="space-y-0.5">
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Due for Return</p>
                                <div className="flex items-center gap-2">
                                  <p className="font-bold text-slate-900 text-sm">{asset.expected_return_date ? format(new Date(asset.expected_return_date), 'MMM d, yyyy') : 'Indefinite'}</p>
                                  <Button variant="ghost" size="icon" className="h-6 w-6 rounded-lg hover:bg-slate-100" onClick={() => { setNewReturnDate(asset.expected_return_date ? new Date(asset.expected_return_date) : undefined); setReturnDateDialogOpen(true); }}>
                                    <Edit className="h-3 w-3 text-slate-400"/>
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          <Button className="w-full rounded-2xl h-14 font-bold shadow-xl bg-slate-900 hover:bg-slate-800 transition-all active:scale-95 text-xs uppercase tracking-widest" onClick={() => setCheckinOpen(true)} disabled={isDisposed}>
                            <ArrowDownLeft className="mr-2 h-4 w-4" /> Finalize Check-in
                          </Button>
                        </div>
                    ) : asset.status === 'Disposed' ? (
                        <div className="space-y-6">
                            <div className="space-y-4 p-5 rounded-2xl bg-destructive/[0.02] border border-destructive/10 shadow-inner">
                              {asset.dispose_date && (
                                <div className="space-y-0.5">
                                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Decommission Date</p>
                                  <p className="font-bold text-slate-900 text-sm">{format(new Date(asset.dispose_date), 'PPP')}</p>
                                </div>
                              )}
                              {asset.disposed_by && (
                                <div className="space-y-0.5 pt-2 border-t border-destructive/5">
                                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Authorized By</p>
                                  <p className="font-bold text-slate-900 text-xs truncate">{asset.disposed_by}</p>
                                </div>
                              )}
                            </div>
                            
                            {disposalAttachments.length > 0 && (
                                <div className="space-y-3 pt-2">
                                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest px-1">Archived Evidence</p>
                                  <div className="space-y-2">
                                    {disposalAttachments.map(att => (
                                        <div key={att.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-primary/20 transition-all group/doc">
                                          <a href={att.file_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between">
                                            <div className="flex items-center gap-2 min-w-0">
                                              <DownloadCloud className="h-3.5 w-3.5 text-primary/60" />
                                              <span className="text-[11px] font-bold text-slate-700 truncate">{att.file_name.replace('Disposal - ', '')}</span>
                                            </div>
                                            <ChevronRight className="h-3 w-3 text-slate-300 group-hover/doc:translate-x-0.5 transition-transform" />
                                          </a>
                                        </div>
                                    ))}
                                  </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-6 text-center">
                          <div className="p-8 rounded-[2rem] bg-success/[0.02] border border-dashed border-success/20">
                            <div className="size-16 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
                              <CheckCircle2 className="h-8 w-8 text-success" />
                            </div>
                            <p className="text-xs font-medium text-slate-500 leading-relaxed">
                              This asset is currently in inventory and available for deployment.
                            </p>
                          </div>
                          
                          <Button className="w-full rounded-2xl h-14 font-bold shadow-xl bg-primary hover:bg-primary/90 transition-all active:scale-95 text-xs uppercase tracking-widest" asChild>
                            <Link href={`/asset/products/${asset.item_code}`}>
                              <ArrowUpRight className="mr-2 h-4 w-4" /> Initiate Deployment
                            </Link>
                          </Button>
                        </div>
                    )}
                </CardContent>
             </Card>
             
             {financialCalculations && (
                <Card className="rounded-[2.5rem] border-none shadow-2xl bg-white overflow-hidden group hover:shadow-primary/5 transition-all duration-500">
                  <CardHeader className="bg-slate-900 pb-8 pt-6 px-6 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl -mr-16 -mt-16" />
                    <div className="absolute bottom-0 left-0 w-24 h-24 bg-primary/10 rounded-full blur-2xl -ml-12 -mb-12" />
                    <CardTitle className="text-[10px] font-bold uppercase tracking-[0.3em] text-primary-foreground/60 relative z-10">Valuation Metrics</CardTitle>
                    <div className="mt-4 space-y-1 relative z-10">
                      <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Current Net Book Value</p>
                      <p className="text-4xl font-bold text-white tracking-tighter tabular-nums drop-shadow-sm">
                        {formatCurrency(financialCalculations.currentValue, 'USD')}
                      </p>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6 -mt-4 bg-white rounded-t-[2rem] relative z-20 space-y-6 shadow-[0_-8px_30px_rgb(0,0,0,0.04)]">
                    <div className="space-y-3">
                      <div className="flex justify-between items-end">
                        <div className="space-y-0.5">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Asset Depreciation</p>
                          <p className="text-sm font-bold text-slate-900">{financialCalculations.deprPercent.toFixed(1)}% <span className="text-[10px] font-medium text-slate-400 uppercase ml-1">Allocated</span></p>
                        </div>
                        <div className="size-8 rounded-lg bg-primary/5 flex items-center justify-center text-primary border border-primary/10 shadow-inner">
                          <TrendingUp className="h-4 w-4" />
                        </div>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden shadow-inner p-0.5">
                        <div 
                          className="h-full bg-gradient-to-r from-primary to-blue-400 rounded-full transition-all duration-1000 shadow-lg" 
                          style={{ width: `${financialCalculations.deprPercent}%` }} 
                        />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1 group/item hover:bg-white hover:border-primary/20 transition-all duration-300 shadow-sm">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="size-6 rounded-md bg-white shadow-sm flex items-center justify-center text-slate-400 group-hover/item:text-primary transition-colors">
                            <Banknote className="h-3.5 w-3.5" />
                          </div>
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Cost Basis</span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">{formatCurrency(financialCalculations.usdCost, 'USD')}</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1 group/item hover:bg-white hover:border-primary/20 transition-all duration-300 shadow-sm">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="size-6 rounded-md bg-white shadow-sm flex items-center justify-center text-slate-400 group-hover/item:text-primary transition-colors">
                            <Clock className="h-3.5 w-3.5" />
                          </div>
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Svc Life</span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">{financialCalculations.usefulLifeYears} <span className="text-[10px] font-medium text-slate-400 uppercase">Yrs</span></p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
             )}
          </div>

          {/* Details Column */}
          <div className="lg:col-span-2 lg:order-1">
            <Tabs defaultValue="about" className="w-full">
              <TabsList className="bg-slate-200/50 p-1.5 w-full justify-start overflow-x-auto rounded-2xl h-14">
                <TabsTrigger value="about" className="h-full gap-2 px-6 rounded-xl text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all"><Info className="h-3.5 w-3.5" /> Identity</TabsTrigger>
                <TabsTrigger value="checkout" className="h-full gap-2 px-6 rounded-xl text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all"><History className="h-3.5 w-3.5" /> Timeline</TabsTrigger>
                <TabsTrigger value="changelog" className="h-full gap-2 px-6 rounded-xl text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all"><Layers className="h-3.5 w-3.5" /> System Log</TabsTrigger>
                <TabsTrigger value="attachments" className="h-full gap-2 px-6 rounded-xl text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all"><PlusCircle className="h-3.5 w-3.5" /> Evidence ({attachments.length})</TabsTrigger>
                <TabsTrigger value="maintenances" className="h-full gap-2 px-6 rounded-xl text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all"><Settings className="h-3.5 w-3.5" /> Maintenance</TabsTrigger>
              </TabsList>
              
              <TabsContent value="about" className="mt-6">
                <Card className="rounded-[2rem] border-none shadow-xl bg-white overflow-hidden">
                  <CardContent className="p-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8">
                        <div>
                            <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-primary mb-6 flex items-center gap-2">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5 rounded-md"><Hash className="h-3 w-3 mr-1" />IDENTIFIERS</Badge>
                            </h4>
                            <div className="space-y-1">
                              <DetailRow label="Serial Number" value={asset.serial_number} isMono />
                              <DetailRow label="Asset Handle" value={asset.asset_name} />
                              <DetailRow label="Internal PO" value={asset.asset_po_number} isMono />
                              <DetailRow label="Acquisition" value={asset.purchase_date ? format(new Date(asset.purchase_date), 'PPP') : null} />
                              <DetailRow label="Base Value" value={formatCurrency(asset.purchase_value, asset.original_currency)} />
                              <DetailRow label="Cost (USD)" value={formatCurrency(asset.equivalent_in_usd, 'USD')} color="text-primary" />
                              <DetailRow label="Exchange Rate" value={asset.exchange_rate ? asset.exchange_rate.toLocaleString('en-US') : null} isMono />
                              <DetailRow label="Visual Identity" value={asset.colors?.name} />
                              <DetailRow label="State" value={asset.condition} color={cn(asset.condition === 'New' ? "text-success" : "text-slate-900")} />
                              
                              <div className="flex justify-between py-2 border-b border-slate-100 last:border-0 items-start">
                                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                    <Clock className="h-3.5 w-3.5 opacity-50" />
                                    End of Life
                                  </span>
                                  {eolDate ? (
                                    <div className="text-right">
                                      {isEolPast ? (
                                        <span className="text-[10px] font-bold text-destructive uppercase tracking-widest bg-destructive/5 px-2 py-0.5 rounded-md border border-destructive/10">REACHED EOL ({format(eolDate, 'MMM d, yyyy')})</span>
                                      ) : (
                                        <div className="space-y-0.5">
                                          <span className="text-sm font-bold text-slate-900">{formatDistanceToNowStrict(eolDate, { addSuffix: true })}</span>
                                          <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{format(eolDate, 'MMM d, yyyy')}</p>
                                        </div>
                                      )}
                                    </div>
                                  ) : <span className="text-sm font-medium text-slate-300">Indefinite</span>}
                              </div>
                            </div>
                        </div>
                        
                        <div>
                            <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-primary mb-6 flex items-center gap-2">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5 rounded-md"><Layers className="h-3 w-3 mr-1" />TAXONOMY</Badge>
                            </h4>
                            <div className="space-y-1">
                              <DetailRow label="Core Category" value={asset.groups?.categories?.name} />
                              <DetailRow label="Hardware Group" value={asset.groups?.name} />
                              <DetailRow label="Product Type" value={asset.types?.name} />
                              <DetailRow label="Manufacturer" value={asset.manufacturer} />
                              <DetailRow label="Origin Site" value={asset.locations?.name} />
                              <DetailRow label="Owner Unit" value={asset.departments?.name} />
                              <DetailRow label="Useful Life" value={displayUsefulLife ? `${displayUsefulLife} Years` : null} />
                              
                              <div className="flex justify-between py-2 border-b border-slate-100 last:border-0 items-start">
                                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                    <ShieldCheck className="h-3.5 w-3.5 opacity-50" />
                                    Warranty
                                  </span>
                                  {warrantyExpiryDate ? (
                                    <div className="text-right">
                                      {isWarrantyExpired ? (
                                        <span className="text-[10px] font-bold text-destructive uppercase tracking-widest bg-destructive/5 px-2 py-0.5 rounded-md border border-destructive/10">EXPIRED ({format(warrantyExpiryDate, 'MMM d, yyyy')})</span>
                                      ) : (
                                        <div className="space-y-0.5">
                                          <span className="text-sm font-bold text-slate-900">{formatDistanceToNowStrict(warrantyExpiryDate, { addSuffix: true })}</span>
                                          <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{format(warrantyExpiryDate, 'MMM d, yyyy')}</p>
                                        </div>
                                      )}
                                    </div>
                                  ) : <span className="text-sm font-medium text-slate-300">N/A</span>}
                              </div>
                            </div>
                        </div>
                    </div>

                    {categoryType === 'computer' && (
                        <div className="mt-6 pt-4 border-t border-slate-50">
                            <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-4 flex items-center gap-2">
                              <Cpu className="h-3.5 w-3.5" /> Technical Specifications
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                                <div className="space-y-3">
                                    <div className="space-y-1"><p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Processor</p><p className="text-xs font-bold text-slate-900 flex items-center gap-2"><Cpu className="size-3.5 text-primary/40"/>{asset.cpu || '-'}</p></div>
                                    <div className="space-y-1"><p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Graphics Unit</p><p className="text-xs font-bold text-slate-900 flex items-center gap-2"><Monitor className="size-3.5 text-primary/40"/>{asset.gpu || '-'}</p></div>
                                </div>
                                <div className="space-y-3">
                                    <div className="space-y-1"><p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Memory Capacity</p><p className="text-xs font-bold text-slate-900 flex items-center gap-2"><Layers className="size-3.5 text-primary/40"/>{asset.ram || '-'}</p></div>
                                    <div className="space-y-1"><p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Storage Type</p><p className="text-xs font-bold text-slate-900 flex items-center gap-2"><ImageIcon className="size-3.5 text-primary/40"/>{asset.storage_size || '-'}</p></div>
                                </div>
                                <div className="space-y-3">
                                    <div className="space-y-1"><p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">OS Environment</p><p className="text-xs font-bold text-slate-900 flex items-center gap-2"><Settings className="size-3.5 text-primary/40"/>{asset.operating_system || '-'}</p></div>
                                    <div className="space-y-1"><p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Screen Diameter</p><p className="text-xs font-bold text-slate-900 flex items-center gap-2"><Maximize className="size-3.5 text-primary/40"/>{asset.screen_size || '-'}</p></div>
                                </div>
                            </div>
                        </div>
                    )}

                    {categoryType === 'vehicle' && (
                        <div className="mt-6 pt-4 border-t border-slate-50">
                            <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-4 flex items-center gap-2">
                              <Car className="h-3.5 w-3.5" /> Fleet Specifications
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-1 text-sm">
                                <DetailRow label="Vehicle Brand" value={asset.brand} icon={Car} />
                                <DetailRow label="Model series" value={asset.vehicle_model} icon={Car} />
                                <DetailRow label="Identification Plate" value={asset.license_plate} icon={Hash} isMono />
                                <DetailRow label="Engine Block ID" value={asset.engine_no} icon={Hash} isMono />
                                <DetailRow label="Chassis (VIN)" value={asset.vin} icon={Hash} isMono />
                                <DetailRow label="Manufacturing Year" value={asset.year} icon={CalendarIcon} />
                                <DetailRow label="Current Odometer" value={asset.mileage ? `${asset.mileage.toLocaleString()} km` : null} icon={Gauge} />
                            </div>
                        </div>
                    )}

                    {asset.notes && (
                        <div className="mt-6 pt-4 border-t border-slate-50">
                            <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-2 flex items-center gap-2">
                              <MessageSquare className="h-3.5 w-3.5" /> Administrative Notes
                            </h4>
                            <p className="bg-slate-50/50 p-6 rounded-2xl text-slate-600 text-sm leading-relaxed border border-slate-100 border-dashed italic whitespace-pre-wrap">
                              "{asset.notes}"
                            </p>
                        </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="checkout" className="mt-6">
                <Card className="border-none shadow-none bg-transparent">
                  <CardContent className="p-0">
                    {history.length > 0 ? (
                      <div className="space-y-6 relative before:absolute before:inset-y-0 before:left-[19px] before:w-px before:bg-slate-200">
                        {history.map((entry) => {
                          const isIssue = entry.transaction_type === TransactionType.Issue;
                          return (
                            <div key={entry.id} className="relative pl-12 group">
                              <div className={cn(
                                "absolute left-0 top-0 size-10 rounded-full border-4 border-[#F5F2ED] flex items-center justify-center shadow-md z-10 transition-all group-hover:scale-110",
                                isIssue ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-blue-50 text-blue-600 border-blue-100"
                              )}>
                                {isIssue ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownLeft className="h-5 w-5" />}
                              </div>

                              <div className="bg-white border-none shadow-xl rounded-[2rem] p-8 space-y-6 transition-all hover:shadow-2xl">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                  <div className="flex flex-wrap items-center gap-3">
                                    <Badge variant={isIssue ? "destructive" : "success"} className="text-[9px] uppercase font-bold tracking-[0.2em] px-3 py-1 rounded-md border-none shadow-sm">
                                      {isIssue ? 'Checkout' : 'Return'}
                                    </Badge>
                                    <span className="text-sm font-bold text-slate-900">
                                      {isIssue ? 'Deployed to' : 'Returned from'}: <span className="text-primary">{entry.requested_by || 'N/A'}</span>
                                    </span>
                                  </div>
                                  <time className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2 whitespace-nowrap bg-slate-50 px-3 py-1 rounded-full border border-slate-100">
                                    <Clock className="h-3 w-3" />
                                    {format(new Date(entry.created_at), 'PPP p')}
                                  </time>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-[11px] bg-slate-50/50 p-6 rounded-2xl border border-slate-100 border-dashed">
                                  <div className="flex items-center gap-3 text-slate-600 min-w-0">
                                    <div className="size-8 rounded-lg bg-white flex items-center justify-center shadow-sm shrink-0 border border-slate-100"><MapPin className="h-4 w-4 text-primary/40" /></div>
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">Site</span>
                                      <span className="truncate font-bold text-slate-900" title={entry.location_name || 'N/A'}>
                                        {entry.location_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3 text-slate-600 min-w-0">
                                    <div className="size-8 rounded-lg bg-white flex items-center justify-center shadow-sm shrink-0 border border-slate-100"><Briefcase className="h-4 w-4 text-primary/40" /></div>
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">Dept</span>
                                      <span className="truncate font-bold text-slate-900" title={entry.department_name || 'N/A'}>
                                        {entry.department_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3 text-slate-600 min-w-0">
                                    <div className="size-8 rounded-lg bg-white flex items-center justify-center shadow-sm shrink-0 border border-slate-100"><Layers className="h-4 w-4 text-primary/40" /></div>
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">Floor</span>
                                      <span className="truncate font-bold text-slate-900" title={entry.floor_name || 'N/A'}>
                                        {entry.floor_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-4">
                                  {entry.remarks && (
                                    <div className="flex items-start gap-3 text-sm text-slate-500 italic bg-slate-50 p-4 rounded-xl">
                                      <MessageSquare className="h-4 w-4 text-primary/20 mt-0.5 shrink-0" />
                                      <p className="leading-relaxed">
                                        "{entry.remarks}"
                                      </p>
                                    </div>
                                  )}
                                  
                                  <div className="flex items-center gap-3 text-[10px] font-bold text-slate-400 pt-4 border-t border-slate-100 uppercase tracking-[0.2em]">
                                    <div className="size-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 border border-slate-200">
                                      {(entry.issued_by || entry.received_by || 'S').substring(0, 1).toUpperCase()}
                                    </div>
                                    <span>Audit logged by: <span className="text-slate-900">{entry.issued_by || entry.received_by || 'System'}</span></span>
                                  </div>
                                </div>

                                {entry.photo_url && (
                                  <div className="pt-2">
                                    <a 
                                      href={entry.photo_url} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="inline-flex items-center gap-2 text-[10px] font-bold text-primary hover:bg-primary/10 px-5 py-2.5 rounded-xl border border-primary/10 transition-all active:scale-95 shadow-sm uppercase tracking-widest"
                                    >
                                      <ImageIcon className="h-3.5 w-3.5" />
                                      Inspection Evidence
                                    </a>
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-24 bg-white/50 border-2 border-dashed border-slate-200 rounded-[2.5rem] shadow-sm">
                        <div className="size-20 rounded-[2rem] bg-white shadow-xl flex items-center justify-center mx-auto mb-6 border border-slate-100">
                          <History className="h-10 w-10 text-slate-200" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900">No Historical Data</h3>
                        <p className="text-sm text-slate-400 max-w-[320px] mx-auto mt-3 leading-relaxed font-medium">
                          Lifecycle tracking will automatically initialize once the asset is deployed for the first time.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="changelog" className="mt-6">
                <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                  <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                    <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Full Audit Log</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50/50">
                        <TableRow className="hover:bg-transparent border-b h-14">
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest px-8">Audit Date</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Processor</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Event</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Context</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {history.length > 0 ? (
                          history.map((entry) => (
                            <TableRow key={entry.id} className="hover:bg-slate-50/50 transition-colors border-b border-slate-50 h-16">
                              <TableCell className="text-xs font-bold text-slate-400 px-8">{format(new Date(entry.created_at), 'PPP p')}</TableCell>
                              <TableCell className="text-xs font-bold text-slate-900">{entry.transaction_type === TransactionType.Issue ? entry.issued_by : entry.received_by}</TableCell>
                              <TableCell>
                                <Badge variant={entry.transaction_type === TransactionType.Issue ? 'destructive' : 'success'} className="text-[9px] font-bold uppercase tracking-widest border-none shadow-sm px-2.5 py-0.5">
                                  {entry.transaction_type === TransactionType.Issue ? 'Checkout' : 'Return'}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs text-slate-600 font-medium">
                                {entry.transaction_type === TransactionType.Issue ? `Handover to ${entry.requested_by}` : `Recovered from ${entry.requested_by}`}
                                {entry.remarks && <span className="block mt-1 text-[10px] text-slate-400 italic">"{entry.remarks}"</span>}
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={4} className="h-48 text-center text-slate-300 font-bold uppercase tracking-[0.2em] italic text-xs">No records available.</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="attachments" className="mt-6">
                <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                  <CardHeader className="flex flex-row items-center justify-between bg-slate-50/50 border-b border-slate-100 py-5 px-8">
                    <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Supporting Evidence ({attachments.length})</CardTitle>
                    <Button onClick={() => setUploadDialogOpen(true)} disabled={isDisposed} size="sm" className="rounded-xl h-10 bg-slate-900 hover:bg-slate-800 text-white shadow-lg font-bold text-[10px] uppercase tracking-widest px-6 transition-all active:scale-95">
                      <Upload className="mr-2 h-3.5 w-3.5" /> Upload File
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50/50">
                        <TableRow className="hover:bg-transparent border-b h-14">
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest px-8">DOCUMENT</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">REMARKS</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">UPLOADED</TableHead>
                          <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest">ACTIONS</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {attachments.length > 0 ? (
                          attachments.map(att => (
                            <TableRow key={att.id} className="group hover:bg-slate-50/50 transition-colors border-b border-slate-50 h-20">
                              <TableCell className="px-8">
                                <a href={att.file_url} target="_blank" rel="noopener noreferrer" className="font-bold text-sm text-primary hover:underline flex items-center gap-3">
                                  <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center border border-primary/10 shadow-sm"><DownloadCloud className="h-5 w-5" /></div>
                                  <span className="truncate max-w-[200px]">{att.file_name}</span>
                                </a>
                              </TableCell>
                              <TableCell className="text-xs text-slate-500 italic max-w-[200px] truncate">{att.notes || '-'}</TableCell>
                              <TableCell className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{format(new Date(att.created_at), 'PPP')}</TableCell>
                              <TableCell className="text-right pr-8">
                                <Button variant="ghost" size="icon" onClick={() => setAttachmentToDelete(att)} className="h-9 w-9 rounded-xl opacity-0 group-hover:opacity-100 text-destructive hover:bg-destructive/10 transition-all hover:shadow-sm">
                                  <Trash2 className="h-4.5 w-4.5"/>
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={4} className="h-48 text-center text-slate-300 font-bold uppercase tracking-[0.2em] italic text-xs">No documentation uploaded.</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="maintenances" className="mt-6">
                <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                  <CardHeader className="flex flex-row items-center justify-between bg-slate-50/50 border-b border-slate-100 py-5 px-8">
                    <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Maintenance Events</CardTitle>
                    <Button asChild disabled={isDisposed} size="sm" className="rounded-xl h-10 bg-slate-900 hover:bg-slate-800 text-white shadow-lg font-bold text-[10px] uppercase tracking-widest px-6 transition-all active:scale-95">
                      <Link href={`/asset/maintenances/new?assetId=${asset.id}`}>
                        <PlusCircle className="mr-2 h-3.5 w-3.5" /> New Event
                      </Link>
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50/50">
                        <TableRow className="hover:bg-transparent border-b h-14">
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest px-8">CATEGORY</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">TITLE</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">DATE</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">TOTAL COST</TableHead>
                          <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest">ACTIONS</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {maintenances.length > 0 ? (
                          maintenances.map((maint) => (
                            <TableRow key={maint.id} className="group hover:bg-slate-50/50 transition-colors border-b border-slate-50 h-20">
                              <TableCell className="px-8"><Badge variant="outline" className="text-[9px] font-bold uppercase tracking-[0.2em] bg-white border-slate-200 text-slate-500 shadow-sm px-2 py-0.5">{maint.maintenance_type}</Badge></TableCell>
                              <TableCell className="text-xs font-bold text-slate-900">{maint.title}</TableCell>
                              <TableCell className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{maint.start_date ? format(new Date(maint.start_date), 'PPP') : '-'}</TableCell>
                              <TableCell className="text-xs font-mono font-bold text-slate-900">{maint.cost ? formatCurrency(maint.cost, maint.currency) : '-'}</TableCell>
                              <TableCell className="text-right pr-8">
                                <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                  <Button variant="ghost" size="icon" onClick={() => setMaintenanceToEdit(maint)} className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-sm"><Edit className="h-4 w-4" /></Button>
                                  <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/10 hover:shadow-sm" onClick={() => setMaintenanceToDelete(maint)}><Trash2 className="h-4 w-4" /></Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={5} className="h-48 text-center text-slate-300 font-bold uppercase tracking-[0.2em] italic text-xs">No maintenance history.</TableCell></TableRow>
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

      {/* Dialogs & Overlays */}
      <Dialog open={isCheckinOpen} onOpenChange={setCheckinOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Return to Inventory</DialogTitle>
              <DialogDescription className="text-slate-500 font-medium">Process the check-in for <strong>{asset.item_name}</strong>.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-8 overflow-y-auto flex-1">
            <CheckinForm part={asset} onCheckin={handleCheckin} tableName="asset_parts" />
          </div>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isCloneDialogOpen} onOpenChange={setCloneDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Clone Asset Instance</DialogTitle>
              <DialogDescription className="text-slate-500 font-medium">Create a duplicate record based on <strong>{asset.item_name}</strong>.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-8 overflow-y-auto flex-1">
            <CreatePartForm onPartCreated={handleCloneSuccess} tableName="asset_parts" partToClone={asset} />
          </div>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Update Asset Record</DialogTitle>
              <DialogDescription className="text-slate-500 font-medium">Modify technical specifications or tracking data for this asset.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-8 overflow-y-auto flex-1">
            <EditPartForm part={asset} onPartUpdated={handleAssetUpdated} tableName="asset_parts" />
          </div>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2.5rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Permanently delete asset?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This action is final. All tracking history and associated technical metadata for <strong>"{asset.item_name}"</strong> will be purged.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200 transition-colors">Keep Record</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg shadow-destructive/20">Delete Record</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={isDisposeDialogOpen} onOpenChange={setDisposeDialogOpen}>
        <DialogContent className="rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col max-h-[90vh]">
          <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Retire & Dispose</DialogTitle>
              <DialogDescription className="text-slate-500 font-medium">Mark this asset as decommissioned and remove it from active inventory.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-8 space-y-6 overflow-y-auto flex-1">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Disposal Rationale</Label>
              <Textarea placeholder="e.g. Broken beyond repair, End of Life cycle replacement" value={disposalNotes} onChange={(e) => setDisposalNotes(e.target.value)} className="rounded-xl min-h-[120px] bg-slate-50 border-slate-100 focus:bg-white transition-colors" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Decommission Certificate / Evidence</Label>
              <div className="flex items-center gap-3">
                <input type="file" onChange={(e) => setDisposalFile(e.target.files ? e.target.files[0] : null)} className="rounded-xl bg-slate-50 border-slate-100 cursor-pointer h-12 file:bg-slate-900 file:text-white file:font-bold file:text-xs file:uppercase file:tracking-widest file:rounded-lg file:mr-4 file:px-4 file:h-8 file:border-none" />
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2 p-8 pt-4 bg-slate-50/50 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setDisposeDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase tracking-widest">Cancel</Button>
            <Button onClick={handleDispose} disabled={isDisposing} className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold px-8 shadow-lg active:scale-95 transition-all text-xs uppercase tracking-widest h-12">
              {isDisposing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Archive className="mr-2 h-4 w-4" />}
              Decommission Asset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isUploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Add Documentation</DialogTitle>
              <DialogDescription className="text-slate-500 font-medium">Upload certificates, invoices, or manual documents.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-8 space-y-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Select File</Label>
              <input type="file" onChange={(e) => setFileToUpload(e.target.files ? e.target.files[0] : null)} className="rounded-xl bg-slate-50 border-slate-100 h-12 file:bg-slate-900 file:text-white file:font-bold file:text-xs file:rounded-lg file:mr-4 file:px-4 file:h-8 file:border-none" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Document Description</Label>
              <Textarea placeholder="e.g. 3-Year Warranty Certificate, Purchase Invoice" value={uploadNotes} onChange={(e) => setUploadNotes(e.target.value)} className="rounded-xl bg-slate-50 border-slate-100 min-h-[100px]" />
            </div>
          </div>
          <DialogFooter className="gap-2 p-8 pt-4 bg-slate-50/50 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setUploadDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase tracking-widest">Cancel</Button>
            <Button onClick={handleUploadFile} disabled={isUploading || !fileToUpload} className="rounded-xl bg-primary hover:bg-primary/90 text-white font-bold px-8 shadow-lg active:scale-95 transition-all h-12 text-xs uppercase tracking-widest">
              {isUploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              Begin Upload
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={!!attachmentToDelete} onOpenChange={() => setAttachmentToDelete(null)}>
        <AlertDialogContent className="rounded-[2.5rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold">Purge Document?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This file will be permanently removed from secure storage.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600">Keep File</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAttachment} className="rounded-2xl h-12 px-8 bg-destructive text-white font-bold shadow-lg">Delete Permanently</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={!!maintenanceToEdit} onOpenChange={() => setMaintenanceToEdit(null)}>
        <DialogContent className="max-w-3xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col max-h-[90vh]">
          <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Update Maintenance Record</DialogTitle>
            </DialogHeader>
          </div>
          <div className="p-8 overflow-y-auto flex-1">
            {maintenanceToEdit && <MaintenanceForm maintenance={maintenanceToEdit} onFormSubmitted={handleMaintenanceUpdated} />}
          </div>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={!!maintenanceToDelete} onOpenChange={() => setMaintenanceToDelete(null)}>
        <AlertDialogContent className="rounded-[2.5rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold">Remove maintenance entry?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This historical event record will be purged from the system archives.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteMaintenance} className="rounded-2xl h-12 px-8 bg-destructive text-white font-bold">Delete Entry</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={isReturnDateDialogOpen} onOpenChange={setReturnDateDialogOpen}>
        <DialogContent className="rounded-[2.5rem] border-none shadow-2xl sm:max-w-md p-8">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold text-center">Reschedule Return</DialogTitle>
            <DialogDescription className="text-center font-medium text-slate-500">Extend or modify the expected return timeline.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-6 py-8">
            <div className="bg-slate-50 p-4 rounded-[2rem] border border-slate-100 shadow-inner">
              <CalendarComponent
                mode="single"
                selected={newReturnDate}
                onSelect={setNewReturnDate}
                initialFocus
              />
            </div>
          </div>
          <DialogFooter className="sm:justify-center pt-2 gap-2">
            <Button variant="ghost" onClick={() => setReturnDateDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase tracking-widest h-12">Cancel</Button>
            <Button onClick={handleUpdateReturnDate} className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold px-8 shadow-lg h-12 text-xs uppercase tracking-widest active:scale-95 transition-all">Apply Schedule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
