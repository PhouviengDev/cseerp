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
  ArrowUpRight, ArrowDownLeft, History, Image as ImageIcon,
  ShieldCheck, Calendar as CalendarIcon, ChevronRight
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
  if (!asset) return <AppLayout session={session}><div className="p-8 text-center"><h2 className="text-2xl font-bold mb-4">Asset Not Found</h2><Button asChild className="mt-4"><Link href="/asset"><ArrowLeft className="mr-2 h-4 w-4" />Back to Assets</Link></Button></div></AppLayout>;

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
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          {Icon && <Icon className="h-3.5 w-3.5 opacity-50" />}
          {label}
        </span>
        <span className={cn("text-sm font-medium", isMono && "font-mono text-xs", color)}>{value}</span>
      </div>
    );
  };

  const displayUsefulLife = asset.useful_life || asset.groups?.useful_life;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
        {/* Breadcrumb & Title Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            <Link href="/asset" className="hover:text-primary transition-colors">Assets</Link>
            <ChevronRight className="h-3 w-3" />
            <span>Show Asset</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="flex items-center gap-6">
              <div className="size-20 rounded-2xl border bg-white shadow-sm flex items-center justify-center overflow-hidden shrink-0">
                <img src={asset.image_url || 'https://placehold.co/100'} alt={asset.item_name || 'Asset'} className="h-full w-full object-cover" />
              </div>
              <div className="space-y-1">
                <h1 className="text-3xl font-serif font-bold text-slate-900">{asset.item_name}</h1>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px] bg-white border-slate-200">ID: {asset.id.substring(0, 8)}</Badge>
                  <Badge variant="outline" className="font-mono text-[10px] bg-white border-slate-200">TAG: {asset.item_code || 'N/A'}</Badge>
                  {asset.asset_name && <span className="text-sm text-slate-500 font-medium">| {asset.asset_name}</span>}
                </div>
              </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <Button variant="outline" onClick={() => setDisposeDialogOpen(true)} disabled={isDisposed} className="bg-white rounded-xl shadow-sm h-10 border-slate-200">
                <Archive className="mr-2 h-4 w-4" /> Dispose
              </Button>
              <Button variant="outline" onClick={() => setCloneDialogOpen(true)} disabled={isDisposed} className="bg-white rounded-xl shadow-sm h-10 border-slate-200">
                <Copy className="mr-2 h-4 w-4" /> Clone
              </Button>
              <Button variant="outline" onClick={() => setEditDialogOpen(true)} disabled={isDisposed} className="bg-white rounded-xl shadow-sm h-10 border-slate-200">
                <Edit className="mr-2 h-4 w-4" /> Edit
              </Button>
              <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)} disabled={isDisposed} className="rounded-xl shadow-sm h-10">
                <Trash2 className="mr-2 h-4 w-4" /> Delete
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Status Column */}
          <div className="lg:order-2 space-y-6">
             <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                  <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-500">Current Status</CardTitle>
                </CardHeader>
                <CardContent className="pt-6 space-y-6">
                    {isDeployed ? (
                        <div className="space-y-6">
                          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-xs font-bold text-primary border border-primary/5">
                            <span className="h-2 w-2 shrink-0 rounded-full bg-primary animate-pulse" />
                            <span>DEPLOYED</span>
                          </div>
                          
                          <div className="space-y-4">
                            <div className="flex items-start gap-3">
                              <div className="size-10 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0">
                                {isLocationOwner ? <MapPin className="h-5 w-5 text-slate-400" /> : <User className="h-5 w-5 text-slate-400" />}
                              </div>
                              <div className="space-y-0.5">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Possession of</p>
                                <p className="font-bold text-slate-900">{asset.owner}</p>
                              </div>
                            </div>
                            
                            <div className="flex items-start gap-3">
                              <div className="size-10 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0">
                                <Clock className="h-5 w-5 text-slate-400" />
                              </div>
                              <div className="space-y-0.5">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Due Back</p>
                                <div className="flex items-center gap-2">
                                  <p className="font-bold text-slate-900">{asset.expected_return_date ? format(new Date(asset.expected_return_date), 'PPP') : 'Indefinite'}</p>
                                  <Button variant="ghost" size="icon" className="h-6 w-6 rounded-md hover:bg-slate-100" onClick={() => { setNewReturnDate(asset.expected_return_date ? new Date(asset.expected_return_date) : undefined); setReturnDateDialogOpen(true); }}>
                                    <Edit className="h-3 w-3 text-slate-400"/>
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          <Button className="w-full rounded-xl h-11 font-bold shadow-sm" onClick={() => setCheckinOpen(true)} disabled={isDisposed}>
                            <ArrowDownLeft className="mr-2 h-4 w-4" /> Check in to Inventory
                          </Button>
                        </div>
                    ) : asset.status === 'Disposed' ? (
                        <div className="space-y-6">
                            <div className="inline-flex items-center gap-2 rounded-full bg-destructive/10 px-4 py-1.5 text-xs font-bold text-destructive border border-destructive/5">
                              <span className="h-2 w-2 shrink-0 rounded-full bg-destructive" />
                              <span>DISPOSED</span>
                            </div>
                            <div className="space-y-4">
                              {asset.dispose_date && (
                                <div className="space-y-0.5">
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Disposal Date</p>
                                  <p className="font-bold text-slate-900">{format(new Date(asset.dispose_date), 'PPP')}</p>
                                </div>
                              )}
                              {asset.disposed_by && (
                                <div className="space-y-0.5">
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Authorized By</p>
                                  <p className="font-bold text-slate-900">{asset.disposed_by}</p>
                                </div>
                              )}
                            </div>
                            
                            {disposalAttachments.length > 0 && (
                                <div className="space-y-3 pt-4 border-t border-slate-100">
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Supporting Evidence</p>
                                  {disposalAttachments.map(att => (
                                      <div key={att.id} className="space-y-1">
                                        <a href={att.file_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs font-bold text-primary hover:underline">
                                          <DownloadCloud className="h-3.5 w-3.5" />
                                          <span>{att.file_name.replace('Disposal - ', '')}</span>
                                        </a>
                                        {att.notes && <p className="text-[11px] text-slate-500 italic pl-5">"{att.notes}"</p>}
                                      </div>
                                  ))}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-6">
                          <div className="inline-flex items-center gap-2 rounded-full bg-success/10 px-4 py-1.5 text-xs font-bold text-success border border-success/5">
                            <span className="h-2 w-2 shrink-0 rounded-full bg-success" />
                            <span>{asset.status?.toUpperCase() || 'READY TO DEPLOY'}</span>
                          </div>
                          <p className="text-sm text-slate-500 leading-relaxed">
                            This asset is currently in inventory at <span className="font-bold text-slate-900">{asset.locations?.name || 'Main Warehouse'}</span> and is available for deployment.
                          </p>
                          <Button className="w-full rounded-xl h-11 font-bold shadow-sm" asChild>
                            <Link href={`/asset/products/${asset.item_code}`}>
                              <ArrowUpRight className="mr-2 h-4 w-4" /> Deploy Asset
                            </Link>
                          </Button>
                        </div>
                    )}
                </CardContent>
             </Card>
             
             {financialCalculations && (
                <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                  <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                    <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-500">Financial Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6 space-y-6">
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Net Book Value (USD)</p>
                      <p className="text-3xl font-bold text-primary tracking-tight">{formatCurrency(financialCalculations.currentValue, 'USD')}</p>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                        <span>Depreciation Progress</span>
                        <span>{financialCalculations.deprPercent.toFixed(1)}%</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-primary transition-all duration-500" style={{ width: `${financialCalculations.deprPercent}%` }} />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 pt-2">
                      <div className="space-y-0.5">
                        <p className="text-[9px] font-bold text-slate-400 uppercase">Total Cost</p>
                        <p className="text-sm font-bold">{formatCurrency(financialCalculations.usdCost, 'USD')}</p>
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-[9px] font-bold text-slate-400 uppercase">Useful Life</p>
                        <p className="text-sm font-bold">{financialCalculations.usefulLifeYears} Years</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
             )}
          </div>

          {/* Details Column */}
          <div className="lg:col-span-2 lg:order-1">
            <Tabs defaultValue="about" className="w-full">
              <TabsList className="bg-slate-200/50 p-1 w-full justify-start overflow-x-auto">
                <TabsTrigger value="about" className="gap-2 px-6"><Info className="h-4 w-4" /> About</TabsTrigger>
                <TabsTrigger value="checkout" className="gap-2 px-6"><History className="h-4 w-4" /> Checkout Log</TabsTrigger>
                <TabsTrigger value="changelog" className="gap-2 px-6"><Layers className="h-4 w-4" /> Change Log</TabsTrigger>
                <TabsTrigger value="attachments" className="gap-2 px-6"><PlusCircle className="h-4 w-4" /> Attachments</TabsTrigger>
                <TabsTrigger value="maintenances" className="gap-2 px-6"><Settings2 className="h-4 w-4" /> Maintenances</TabsTrigger>
              </TabsList>
              
              <TabsContent value="about" className="mt-6">
                <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                  <CardContent className="p-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-10">
                        <div>
                            <h4 className="font-bold text-xs uppercase tracking-widest text-primary flex items-center gap-2 mb-4">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5"><Hash className="h-3 w-3 mr-1" />IDENTITY</Badge>
                            </h4>
                            <div className="space-y-1">
                              <DetailRow label="Serial Number" value={asset.serial_number} isMono />
                              <DetailRow label="Asset Name" value={asset.asset_name} />
                              <DetailRow label="Asset PO Number" value={asset.asset_po_number} isMono />
                              <DetailRow label="Purchase Date" value={asset.purchase_date ? format(new Date(asset.purchase_date), 'PPP') : null} />
                              <DetailRow label="Purchase Cost" value={formatCurrency(asset.purchase_value, asset.original_currency)} />
                              <DetailRow label="Cost (USD)" value={formatCurrency(asset.equivalent_in_usd, 'USD')} color="text-slate-900" />
                              <DetailRow label="Exchange Rate" value={asset.exchange_rate ? asset.exchange_rate.toLocaleString('en-US') : null} isMono />
                              <DetailRow label="Color" value={asset.colors?.name} />
                              <DetailRow label="Condition" value={asset.condition} color={cn(asset.condition === 'New' ? "text-success" : "text-slate-900")} />
                              
                              <div className="flex justify-between py-2 border-b border-slate-100 last:border-0 items-start">
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                    <Clock className="h-3.5 w-3.5 opacity-50" />
                                    End of Life
                                  </span>
                                  {eolDate ? (
                                    <div className="text-right">
                                      {isEolPast ? (
                                        <span className="text-xs font-bold text-destructive">EXPIRED ({format(eolDate, 'MMM d, yyyy')})</span>
                                      ) : (
                                        <div className="space-y-0.5">
                                          <span className="text-sm font-bold text-slate-900">{formatDistanceToNowStrict(eolDate, { addSuffix: true })}</span>
                                          <p className="text-[10px] text-muted-foreground uppercase tracking-tight">{format(eolDate, 'MMM d, yyyy')}</p>
                                        </div>
                                      )}
                                    </div>
                                  ) : <span className="text-sm font-medium">N/A</span>}
                              </div>
                            </div>
                        </div>
                        
                        <div>
                            <h4 className="font-bold text-xs uppercase tracking-widest text-primary flex items-center gap-2 mb-4">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5"><Layers className="h-3 w-3 mr-1" />CLASSIFICATION</Badge>
                            </h4>
                            <div className="space-y-1">
                              <DetailRow label="Category" value={asset.groups?.categories?.name} />
                              <DetailRow label="Group" value={asset.groups?.name} />
                              <DetailRow label="Type" value={asset.types?.name} />
                              <DetailRow label="Manufacturer" value={asset.manufacturer} />
                              <DetailRow label="Current Location" value={asset.locations?.name} />
                              <DetailRow label="Department" value={asset.departments?.name} />
                              <DetailRow label="Useful Life" value={displayUsefulLife ? `${displayUsefulLife} Years` : null} />
                              
                              <div className="flex justify-between py-2 border-b border-slate-100 last:border-0 items-start">
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                    <ShieldCheck className="h-3.5 w-3.5 opacity-50" />
                                    Warranty
                                  </span>
                                  {warrantyExpiryDate ? (
                                    <div className="text-right">
                                      {isWarrantyExpired ? (
                                        <span className="text-xs font-bold text-destructive">EXPIRED ({format(warrantyExpiryDate, 'MMM d, yyyy')})</span>
                                      ) : (
                                        <div className="space-y-0.5">
                                          <span className="text-sm font-bold text-slate-900">{formatDistanceToNowStrict(warrantyExpiryDate, { addSuffix: true })}</span>
                                          <p className="text-[10px] text-muted-foreground uppercase tracking-tight">{format(warrantyExpiryDate, 'MMM d, yyyy')}</p>
                                        </div>
                                      )}
                                    </div>
                                  ) : <span className="text-sm font-medium">N/A</span>}
                              </div>
                            </div>
                        </div>
                    </div>

                    {categoryType === 'computer' && (
                        <div className="mt-12 pt-8 border-t border-slate-100">
                            <h4 className="font-bold text-xs uppercase tracking-widest text-primary flex items-center gap-2 mb-6">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5"><Cpu className="h-3 w-3 mr-1" />TECHNICAL SPECIFICATIONS</Badge>
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-1 text-sm">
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
                        <div className="mt-12 pt-8 border-t border-slate-100">
                            <h4 className="font-bold text-xs uppercase tracking-widest text-primary flex items-center gap-2 mb-6">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5"><Car className="h-3 w-3 mr-1" />VEHICLE DETAILS</Badge>
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-1 text-sm">
                                <DetailRow label="Brand" value={asset.brand} icon={Car} />
                                <DetailRow label="Model" value={asset.vehicle_model} icon={Car} />
                                <DetailRow label="License Plate" value={asset.license_plate} icon={Hash} isMono />
                                <DetailRow label="Engine No" value={asset.engine_no} icon={Hash} isMono />
                                <DetailRow label="VIN" value={asset.vin} icon={Hash} isMono />
                                <DetailRow label="Year" value={asset.year} icon={CalendarIcon} />
                                <DetailRow label="Mileage" value={asset.mileage ? `${asset.mileage.toLocaleString()} km` : null} icon={Gauge} />
                            </div>
                        </div>
                    )}

                    {categoryType === 'general' && asset.size && (
                        <div className="mt-12 pt-8 border-t border-slate-100">
                            <h4 className="font-bold text-xs uppercase tracking-widest text-primary flex items-center gap-2 mb-6">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5"><Maximize className="h-3 w-3 mr-1" />ATTRIBUTES</Badge>
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-1 text-sm">
                                <DetailRow label="Size" value={asset.size} icon={Maximize} />
                            </div>
                        </div>
                    )}

                    {asset.notes && (
                        <div className="mt-12 pt-8 border-t border-slate-100">
                            <h4 className="font-bold text-xs uppercase tracking-widest text-primary flex items-center gap-2 mb-4">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5"><MessageSquare className="h-3 w-3 mr-1" />NOTES</Badge>
                            </h4>
                            <p className="bg-slate-50 p-6 rounded-2xl text-slate-600 text-sm leading-relaxed whitespace-pre-wrap italic">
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
                      <div className="space-y-6 relative before:absolute before:inset-y-0 before:left-[19px] before:w-px before:bg-muted-foreground/20">
                        {history.map((entry) => {
                          const isIssue = entry.transaction_type === TransactionType.Issue;
                          return (
                            <div key={entry.id} className="relative pl-12 group">
                              <div className={cn(
                                "absolute left-0 top-0 size-10 rounded-full border-4 border-[#F5F2ED] flex items-center justify-center shadow-sm z-10 transition-all group-hover:scale-110 group-hover:shadow-md",
                                isIssue ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-blue-50 text-blue-600 border-blue-100"
                              )}>
                                {isIssue ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownLeft className="h-5 w-5" />}
                              </div>

                              <div className="bg-white border-none shadow-sm rounded-2xl p-6 space-y-4 transition-all hover:shadow-md">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Badge variant={isIssue ? "destructive" : "success"} className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5">
                                      {isIssue ? 'Checkout' : 'Check-in'}
                                    </Badge>
                                    <span className="text-sm font-bold text-slate-900">
                                      {isIssue ? 'Issued to' : 'Received from'}: <span className="text-primary">{entry.requested_by || 'N/A'}</span>
                                    </span>
                                  </div>
                                  <time className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1.5 whitespace-nowrap">
                                    <Clock className="h-3.5 w-3.5" />
                                    {format(new Date(entry.created_at), 'PPP p')}
                                  </time>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[11px] bg-slate-50 p-4 rounded-xl border border-dashed border-slate-200">
                                  <div className="flex items-center gap-2 text-slate-600 min-w-0">
                                    <MapPin className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold opacity-50">Location</span>
                                      <span className="truncate font-bold" title={entry.location_name || 'N/A'}>
                                        {entry.location_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 text-slate-600 border-t sm:border-t-0 sm:border-l sm:pl-4 min-w-0 pt-2 sm:pt-0">
                                    <Briefcase className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold opacity-50">Department</span>
                                      <span className="truncate font-bold" title={entry.department_name || 'N/A'}>
                                        {entry.department_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 text-slate-600 border-t sm:border-t-0 sm:border-l sm:pl-4 min-w-0 pt-2 sm:pt-0">
                                    <Layers className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold opacity-50">Floor</span>
                                      <span className="truncate font-bold" title={entry.floor_name || 'N/A'}>
                                        {entry.floor_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-3">
                                  {entry.remarks && (
                                    <div className="flex items-start gap-2 text-sm text-slate-600 italic">
                                      <MessageSquare className="h-4 w-4 text-slate-300 mt-0.5 shrink-0" />
                                      <p className="leading-relaxed">
                                        "{entry.remarks}"
                                      </p>
                                    </div>
                                  )}
                                  
                                  <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 pt-2 border-t border-slate-50 uppercase tracking-widest">
                                    <div className="size-5 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                                      {(entry.issued_by || entry.received_by || 'S').substring(0, 1).toUpperCase()}
                                    </div>
                                    <span>Logged by: <span className="text-slate-600">{entry.issued_by || entry.received_by || 'System'}</span></span>
                                  </div>
                                </div>

                                {entry.photo_url && (
                                  <div className="pt-1">
                                    <a 
                                      href={entry.photo_url} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="inline-flex items-center gap-2 text-[11px] font-bold text-primary hover:bg-primary/10 px-4 py-2 rounded-xl border border-primary/10 transition-all active:scale-95"
                                    >
                                      <ImageIcon className="h-3.5 w-3.5" />
                                      VIEW EVIDENCE ATTACHMENT
                                    </a>
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-24 bg-white/50 border-2 border-dashed border-slate-200 rounded-[2rem]">
                        <div className="size-16 rounded-2xl bg-white shadow-sm flex items-center justify-center mx-auto mb-4 border border-slate-100">
                          <History className="h-8 w-8 text-slate-300" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">No Checkout History</h3>
                        <p className="text-sm text-slate-500 max-w-[280px] mx-auto mt-2 leading-relaxed font-medium">
                          Activity trail will be automatically tracked once this asset is deployed.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="changelog" className="mt-6">
                <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                  <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                    <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-500">Full System Log</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50">
                        <TableRow className="hover:bg-transparent border-b">
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Date</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">User</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Action</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Details</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {history.length > 0 ? (
                          history.map((entry) => (
                            <TableRow key={entry.id} className="hover:bg-slate-50/50 transition-colors">
                              <TableCell className="text-xs font-medium text-slate-500">{format(new Date(entry.created_at), 'PPP p')}</TableCell>
                              <TableCell className="text-xs font-bold text-slate-900">{entry.transaction_type === TransactionType.Issue ? entry.issued_by : entry.received_by}</TableCell>
                              <TableCell>
                                <Badge variant={entry.transaction_type === TransactionType.Issue ? 'destructive' : 'success'} className="text-[9px] font-bold uppercase tracking-wider">
                                  {entry.transaction_type === TransactionType.Issue ? 'Checkout' : 'Check-in'}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs text-slate-600">
                                {entry.transaction_type === TransactionType.Issue ? `Deployed to ${entry.requested_by}` : `Returned from ${entry.requested_by}`}
                                {entry.remarks && <span className="block mt-0.5 text-[10px] text-slate-400 italic">"{entry.remarks}"</span>}
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={4} className="h-32 text-center text-muted-foreground font-medium italic">No log entries found.</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="attachments" className="mt-6">
                <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                  <CardHeader className="flex flex-row items-center justify-between bg-slate-50/50 border-b border-slate-100 py-4">
                    <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-500">Attachments ({attachments.length})</CardTitle>
                    <Button onClick={() => setUploadDialogOpen(true)} disabled={isDisposed} size="sm" className="rounded-xl h-9 bg-slate-900 hover:bg-slate-800 text-white shadow-sm font-bold text-[10px] uppercase tracking-widest">
                      <Upload className="mr-2 h-3.5 w-3.5" /> Add File
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50">
                        <TableRow className="hover:bg-transparent border-b">
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">FILE</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">NOTES</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">UPLOADED</TableHead>
                          <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest">ACTIONS</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {attachments.length > 0 ? (
                          attachments.map(att => (
                            <TableRow key={att.id} className="group hover:bg-slate-50/50 transition-colors">
                              <TableCell>
                                <a href={att.file_url} target="_blank" rel="noopener noreferrer" className="font-bold text-sm text-primary hover:underline flex items-center gap-2">
                                  <DownloadCloud className="h-4 w-4" />{att.file_name}
                                </a>
                              </TableCell>
                              <TableCell className="text-xs text-slate-500 italic max-w-[200px] truncate">{att.notes || '-'}</TableCell>
                              <TableCell className="text-[11px] font-medium text-slate-400">{format(new Date(att.created_at), 'PPP')}</TableCell>
                              <TableCell className="text-right pr-8">
                                <Button variant="ghost" size="icon" onClick={() => setAttachmentToDelete(att)} className="h-8 w-8 rounded-lg opacity-0 group-hover:opacity-100 text-destructive hover:bg-destructive/10 transition-all">
                                  <Trash2 className="h-4 w-4"/>
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={4} className="h-32 text-center text-muted-foreground font-medium italic">No attachments uploaded.</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="maintenances" className="mt-6">
                <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                  <CardHeader className="flex flex-row items-center justify-between bg-slate-50/50 border-b border-slate-100 py-4">
                    <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-500">Maintenance History</CardTitle>
                    <Button asChild disabled={isDisposed} size="sm" className="rounded-xl h-9 bg-slate-900 hover:bg-slate-800 text-white shadow-sm font-bold text-[10px] uppercase tracking-widest">
                      <Link href={`/asset/maintenances/new?assetId=${asset.id}`}>
                        <PlusCircle className="mr-2 h-3.5 w-3.5" /> New Record
                      </Link>
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50">
                        <TableRow className="hover:bg-transparent border-b">
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">TYPE</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">TITLE</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">DATE</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">COST</TableHead>
                          <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest">ACTIONS</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {maintenances.length > 0 ? (
                          maintenances.map((maint) => (
                            <TableRow key={maint.id} className="group hover:bg-slate-50/50 transition-colors">
                              <TableCell><Badge variant="outline" className="text-[9px] font-bold uppercase tracking-tight bg-slate-50">{maint.maintenance_type}</Badge></TableCell>
                              <TableCell className="text-xs font-bold text-slate-900">{maint.title}</TableCell>
                              <TableCell className="text-[11px] font-medium text-slate-500">{maint.start_date ? format(new Date(maint.start_date), 'PPP') : '-'}</TableCell>
                              <TableCell className="text-xs font-mono font-bold text-slate-900">{maint.cost ? formatCurrency(maint.cost, maint.currency) : '-'}</TableCell>
                              <TableCell className="text-right pr-8">
                                <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                  <Button variant="ghost" size="icon" onClick={() => setMaintenanceToEdit(maint)} className="h-8 w-8 rounded-lg hover:bg-slate-100"><Edit className="h-4 w-4" /></Button>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10" onClick={() => setMaintenanceToDelete(maint)}><Trash2 className="h-4 w-4" /></Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={5} className="h-32 text-center text-muted-foreground font-medium italic">No maintenance records found.</TableCell></TableRow>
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
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto rounded-[2rem] border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold">Return to Inventory</DialogTitle>
            <DialogDescription>Process the check-in for <strong>{asset.item_name}</strong>.</DialogDescription>
          </DialogHeader>
          <CheckinForm part={asset} onCheckin={handleCheckin} tableName="asset_parts" />
        </DialogContent>
      </Dialog>
      
      <Dialog open={isCloneDialogOpen} onOpenChange={setCloneDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2rem] border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold">Clone Asset Instance</DialogTitle>
            <DialogDescription>Create a duplicate record based on <strong>{asset.item_name}</strong>.</DialogDescription>
          </DialogHeader>
          <CreatePartForm onPartCreated={handleCloneSuccess} tableName="asset_parts" partToClone={asset} />
        </DialogContent>
      </Dialog>
      
      <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2rem] border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold">Update Asset Record</DialogTitle>
            <DialogDescription>Modify technical specifications or tracking data for this asset.</DialogDescription>
          </DialogHeader>
          <EditPartForm part={asset} onPartUpdated={handleAssetUpdated} tableName="asset_parts" />
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-8">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold">Permanently delete asset?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              This action is destructive and cannot be reversed. All tracking history for <strong>"{asset.item_name}"</strong> will be purged.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-6 gap-3">
            <AlertDialogCancel className="rounded-xl h-11 px-6 border-none bg-slate-100">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="rounded-xl h-11 px-6 bg-destructive text-white hover:bg-destructive/90">Delete Record</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={isDisposeDialogOpen} onOpenChange={setDisposeDialogOpen}>
        <DialogContent className="rounded-[2rem] border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold">Retire & Dispose</DialogTitle>
            <DialogDescription>Mark this asset as decommissioned and remove it from active inventory.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-6 py-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Disposal Notes</Label>
              <Textarea placeholder="Reason for disposal (e.g. Broken beyond repair, End of Life replacement)" value={disposalNotes} onChange={(e) => setDisposalNotes(e.target.value)} className="rounded-xl min-h-[100px] bg-slate-50 border-slate-100" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Supporting Documentation</Label>
              <div className="flex items-center gap-3">
                <Input type="file" onChange={(e) => setDisposalFile(e.target.files ? e.target.files[0] : null)} className="rounded-xl bg-slate-50 border-slate-100 cursor-pointer" />
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setDisposeDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase">Cancel</Button>
            <Button onClick={handleDispose} disabled={isDisposing} className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold px-8 shadow-lg">
              {isDisposing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Archive className="mr-2 h-4 w-4" />}
              Confirm Disposal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isUploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="rounded-[2rem] border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold">Add Attachment</DialogTitle>
            <DialogDescription>Upload certificates, invoices, or photos related to this asset.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-6 py-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Select File</Label>
              <Input type="file" onChange={(e) => setFileToUpload(e.target.files ? e.target.files[0] : null)} className="rounded-xl bg-slate-50 border-slate-100 cursor-pointer" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Description</Label>
              <Textarea placeholder="e.g. Warranty certificate, Purchase receipt" value={uploadNotes} onChange={(e) => setUploadNotes(e.target.value)} className="rounded-xl bg-slate-50 border-slate-100" />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setUploadDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase">Cancel</Button>
            <Button onClick={handleUploadFile} disabled={isUploading || !fileToUpload} className="rounded-xl bg-primary hover:bg-primary/90 text-white font-bold px-8 shadow-lg">
              {isUploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              Start Upload
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={!!attachmentToDelete} onOpenChange={() => setAttachmentToDelete(null)}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-8">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold">Delete attachment?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">This file will be permanently removed from storage.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-6 gap-3">
            <AlertDialogCancel className="rounded-xl h-11 px-6 border-none bg-slate-100">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAttachment} className="rounded-xl h-11 px-6 bg-destructive text-white">Delete Permanently</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={!!maintenanceToEdit} onOpenChange={() => setMaintenanceToEdit(null)}>
        <DialogContent className="max-w-3xl rounded-[2rem] border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold">Update Maintenance Record</DialogTitle>
          </DialogHeader>
          {maintenanceToEdit && <MaintenanceForm maintenance={maintenanceToEdit} onFormSubmitted={handleMaintenanceUpdated} />}
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={!!maintenanceToDelete} onOpenChange={() => setMaintenanceToDelete(null)}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-8">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold">Remove maintenance entry?</AlertDialogTitle>
            <AlertDialogDescription className="text-base">This historical record will be purged from the system.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-6 gap-3">
            <AlertDialogCancel className="rounded-xl h-11 px-6 border-none bg-slate-100">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteMaintenance} className="rounded-xl h-11 px-6 bg-destructive text-white">Delete Entry</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={isReturnDateDialogOpen} onOpenChange={setReturnDateDialogOpen}>
        <DialogContent className="rounded-[2rem] border-none shadow-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold text-center">Update Expected Return</DialogTitle>
            <DialogDescription className="text-center font-medium">Extend or modify the deployment duration.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-6 py-8">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
              <CalendarComponent
                mode="single"
                selected={newReturnDate}
                onSelect={setNewReturnDate}
                initialFocus
              />
            </div>
          </div>
          <DialogFooter className="sm:justify-center pt-2">
            <Button variant="ghost" onClick={() => setReturnDateDialogOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleUpdateReturnDate} className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold px-8 shadow-lg">Save New Date</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
