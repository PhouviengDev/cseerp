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
  Upload, DownloadCloud, Loader2, 
  Archive, Info, Layers, Clock, ArrowUpRight, ArrowDownLeft, 
  History, ImageIcon, ShieldCheck, 
  Calendar as CalendarIcon, ChevronRight,
  Settings, Car, Hash, MessageSquare, Gauge,
  Banknote, Package, ArrowLeft,
  CalendarCheck, ShieldAlert,
  QrCode, Printer, Check, ExternalLink, Briefcase
} from 'lucide-react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { useToast } from '@/hooks/use-toast';
import { CheckinForm } from '@/components/CheckinForm';
import { CheckoutForm } from '@/components/CheckoutForm';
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
import { format, formatDistanceToNowStrict, isPast } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Label } from '@/components/ui/label';
import { CreatePartForm } from '@/components/CreatePartForm';
import { EditPartForm } from '@/components/EditPartForm';
import { Textarea } from '@/components/ui/textarea';
import { MaintenanceForm } from '@/components/MaintenanceForm';
import { cn } from '@/lib/utils';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { useLanguage } from '@/contexts/LanguageContext';

const formatCurrency = (amount: number | null | undefined, currency?: string | null) => {
    if (amount == null) amount = 0;
    if (currency === 'LAK') {
        return `${amount.toLocaleString('en-US')} ₭`;
    }
    if (currency === 'THB') {
        return `${amount.toLocaleString('en-US')} ฿`;
    }
    return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

type Asset = SparePart & {
  locations: Location | null;
  departments: Department | null;
};

function AssetDetailSkeleton() {
  return (
    <div className="p-3 sm:p-5 space-y-2.5 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-xl" />
      <div className="bg-white/80 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3.5">
          <Skeleton className="size-18 sm:size-20 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-60 rounded-lg" />
            <Skeleton className="h-4 w-40 rounded-lg" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-24 rounded-xl" />
          <Skeleton className="h-8 w-24 rounded-xl" />
        </div>
      </div>
      <Skeleton className="h-96 w-full rounded-2xl bg-white/80 border border-white/80" />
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
  const { t, language } = useLanguage();

  const [isCheckoutDialogOpen, setCheckoutDialogOpen] = useState(false);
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
  const [isNewMaintenanceOpen, setIsNewMaintenanceOpen] = useState(false);
  const [disposalNotes, setDisposalNotes] = useState("");
  const [disposalFile, setDisposalFile] = useState<File | null>(null);
  const [isDisposing, setIsDisposing] = useState(false);
  const [isQrDialogOpen, setQrDialogOpen] = useState(false);
  const [copiedTag, setCopiedTag] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);

  const assetId = params?.id as string;

  const fetchAssetData = useCallback(async () => {
      if (!assetId) return;

      // Handle non-UUID slugs matching [id] route (e.g. /asset/maintenance)
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assetId);
      if (!isUUID) {
        if (assetId.toLowerCase() === 'maintenance' || assetId.toLowerCase() === 'maintenances') {
          router.replace('/asset/maintenances');
          return;
        }
        if (assetId.toLowerCase() === 'new') {
          router.replace('/asset');
          return;
        }
      }

      setLoading(true);
      try {
          const { data: assetData, error: assetError } = await supabase
              .from('asset_parts')
              .select('*, locations(*), departments(*), types(name), colors(name), groups(*, categories(*))')
              .eq('id', assetId)
              .maybeSingle();
          if (assetError) throw assetError;
          
          if (!assetData) {
              setAsset(null);
              setLoading(false);
              return;
          }

          // Set core asset details first so the page renders reliably
          setAsset(assetData as Asset);

          // Fetch side relationships non-blockingly
          try {
            const [locationsRes, historyRes, maintenancesRes, attachmentsRes] = await Promise.all([
                supabase.from('locations').select('*'),
                assetData.item_code 
                  ? supabase
                    .from('transactions')
                    .select('*')
                    .eq('item_code', assetData.item_code)
                    .eq('part_type', 'asset_parts')
                    .order('created_at', { ascending: false })
                  : Promise.resolve({ data: [], error: null }),
                supabase.from('asset_maintenances').select('*, suppliers(supplier_company_name)').eq('asset_id', assetId),
                supabase.from('asset_attachments').select('*').eq('asset_id', assetId).order('created_at', { ascending: false })
            ]);

            if (locationsRes?.data) setLocations(locationsRes.data);
            if (historyRes?.data) setHistory(historyRes.data);
            if (maintenancesRes?.data) setMaintenances(maintenancesRes.data);
            if (attachmentsRes?.data) setAttachments(attachmentsRes.data);
          } catch (sideErr) {
            console.warn('Non-critical error loading asset side relations:', sideErr);
          }

      } catch (error: any) {
        console.error('Error fetching asset details:', error?.message || error?.details || JSON.stringify(error) || error);
        setAsset(null);
      } finally {
        setLoading(false);
      }
  }, [assetId, router]);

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
    setCheckinOpen(false);
    fetchAssetData();
  };

  const handleCheckoutSuccess = () => {
    setCheckoutDialogOpen(false);
    fetchAssetData();
  };

  const handleCloneSuccess = () => {
    setCloneDialogOpen(false);
    fetchAssetData();
    toast({ title: language === 'lo' ? "ຄັດລອກຊັບສິນສຳເລັດ" : "Asset Cloned Successfully" });
  };

  const handleAssetUpdated = () => {
    setEditDialogOpen(false);
    fetchAssetData();
    toast({ title: language === 'lo' ? "ບັນທຶກການແກ້ໄຂສຳເລັດ" : "Asset Updated Successfully" });
  };

  const handleCopyTag = () => {
    if (asset?.item_code) {
      navigator.clipboard.writeText(asset.item_code);
      setCopiedTag(true);
      setTimeout(() => setCopiedTag(false), 2000);
      toast({
        title: language === 'lo' ? 'ຄັດລອກສຳເລັດ' : 'Tag Copied',
        description: asset.item_code,
      });
    }
  };

  const handleDownloadQr = () => {
    const svg = document.getElementById('asset-detail-qr-svg');
    if (!svg) return;
    try {
      const svgData = new XMLSerializer().serializeToString(svg);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.onload = () => {
        canvas.width = img.width + 40;
        canvas.height = img.height + 40;
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 20, 20);
          const pngFile = canvas.toDataURL('image/png');
          const downloadLink = document.createElement('a');
          downloadLink.download = `QR-${asset?.item_code || 'asset'}.png`;
          downloadLink.href = pngFile;
          downloadLink.click();
          toast({
            title: language === 'lo' ? 'ດາວໂຫຼດສຳເລັດ' : 'Download Complete',
            description: `QR-${asset?.item_code || 'asset'}.png`,
          });
        }
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgData);
    } catch (err) {
      toast({
        title: 'Download Failed',
        description: (err as Error).message,
        variant: 'destructive',
      });
    }
  };

  const handlePrintQr = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      window.print();
      return;
    }
    const svg = document.getElementById('asset-detail-qr-svg');
    const svgHtml = svg ? svg.outerHTML : '';
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${asset?.item_code || 'Asset QR Label'}</title>
          <style>
            @page { size: 70mm 25mm; margin: 0; }
            body { 
              margin: 0; 
              padding: 2mm 3mm; 
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; 
              display: flex; 
              align-items: center; 
              justify-content: space-between; 
              height: 21mm; 
              box-sizing: border-box; 
            }
            .info { flex: 1; min-width: 0; padding-right: 3mm; }
            .tag { font-family: monospace; font-size: 11pt; font-weight: 900; line-height: 1.1; margin-bottom: 1mm; color: #0f172a; }
            .name { font-size: 8.5pt; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #1e293b; }
            .loc { font-size: 7pt; font-weight: 500; color: #64748b; margin-top: 1mm; }
            .qr { flex-shrink: 0; width: 19mm; height: 19mm; display: flex; align-items: center; justify-content: center; }
            .qr svg { width: 100%; height: 100%; }
          </style>
        </head>
        <body>
          <div class="info">
            <div class="tag">${asset?.item_code || ''}</div>
            <div class="name">${asset?.item_name || ''}</div>
            <div class="loc">${asset?.locations?.name ? 'Location: ' + asset.locations.name : ''}</div>
          </div>
          <div class="qr">${svgHtml}</div>
          <script>
            window.onload = () => { window.print(); window.close(); };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleDelete = async () => {
    if (!asset) return;
    try {
      const { error } = await supabase.from('asset_parts').delete().eq('id', asset.id);
      if (error) throw error;
      toast({ title: language === 'lo' ? "ລຶບຊັບສິນສຳເລັດ" : "Asset Deleted Successfully" });
      router.push('/asset');
    } catch (error) {
      toast({ title: "Delete Failed", description: (error as Error).message, variant: "destructive" });
    }
  };

  const handleDispose = async () => {
    if (!asset) return;
    setIsDisposing(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated.");

      let fileUrl = null;
      if (disposalFile) {
        const fileName = `${user.id}-${Date.now()}-${disposalFile.name.replace(/[^\w.-]/g, '_')}`;
        const filePath = `disposal-documents/${fileName}`;
        await supabase.storage.from('images').upload(filePath, disposalFile);
        const { data } = supabase.storage.from('images').getPublicUrl(filePath);
        fileUrl = data.publicUrl;
      }

      await supabase.from('asset_parts').update({
        status: 'Disposed',
        owner: null,
        notes: disposalNotes ? `DISPOSAL NOTE: ${disposalNotes}\n${asset.notes || ''}` : asset.notes
      }).eq('id', asset.id);

      if (fileUrl) {
        await supabase.from('asset_attachments').insert({
          asset_id: asset.id,
          file_name: `Disposal - ${disposalFile?.name}`,
          file_url: fileUrl,
          notes: disposalNotes,
          user_id: user.id
        });
      }

      toast({ title: language === 'lo' ? "ສະສາງຊັບສິນສຳເລັດ" : "Asset Disposed" });
      setDisposeDialogOpen(false);
      fetchAssetData();
    } catch (error) {
      toast({ title: "Disposal Failed", description: (error as Error).message, variant: "destructive" });
    } finally {
      setIsDisposing(false);
    }
  };

  const handleUpdateReturnDate = async () => {
    if (!asset || !newReturnDate) return;
    try {
      const { error } = await supabase.from('asset_parts').update({
        expected_return_date: newReturnDate.toISOString(),
      }).eq('id', asset.id);
      if (error) throw error;
      toast({ title: language === 'lo' ? "ອັບເດດວັນທີສົ່ງຄືນສຳເລັດ" : "Return schedule updated" });
      setReturnDateDialogOpen(false);
      fetchAssetData();
    } catch (error) {
      toast({ title: "Update Failed", description: (error as Error).message, variant: "destructive" });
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
      toast({ title: language === 'lo' ? "ອັບໂຫລດໄຟລ໌ສຳເລັດແລ້ວ" : "File uploaded successfully!" });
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
      toast({ title: language === 'lo' ? "ລຶບເອກະສານສຳເລັດ" : "Attachment deleted" });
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
    toast({ title: language === 'lo' ? "ອັບເດດຂໍ້ມູນສ້ອມແປງສຳເລັດ" : 'Maintenance Updated Successfully!' });
  };

  const handleMaintenanceCreated = () => {
    setIsNewMaintenanceOpen(false);
    fetchAssetData();
    toast({ title: language === 'lo' ? "ບັນທຶກການສ້ອມແປງສຳເລັດ" : 'Maintenance Created Successfully!' });
  };

  const handleDeleteMaintenance = async () => {
    if (!maintenanceToDelete) return;
    try {
      if (maintenanceToDelete.attachment_url) {
          const filePath = new URL(maintenanceToDelete.attachment_url).pathname.split('/images/')[1];
          if (filePath) await supabase.storage.from('images').remove([filePath]);
      }
      await supabase.from('asset_maintenances').delete().eq('id', maintenanceToDelete.id);
      toast({ title: language === 'lo' ? "ລຶບລາຍການສ້ອມແປງສຳເລັດ" : "Maintenance record deleted" });
      fetchAssetData();
    } catch (error) {
       toast({ title: "Delete Failed", description: (error as Error).message, variant: "destructive" });
    } finally {
        setMaintenanceToDelete(null);
    }
  };

  const categoryType = useMemo(() => {
    if (!asset?.groups?.categories?.name) return 'general';
    const name = asset.groups.categories.name.toLowerCase();
    if (name.includes('ຄອມພິວເຕີ') || name.includes('computer') || name.includes('it') || name.includes('laptop')) return 'computer';
    if (name.includes('ພາຫະນະ') || name.includes('vehicle') || name.includes('car')) return 'vehicle';
    return 'general';
  }, [asset]);

  if (loading || !session || !now) return <AppLayout session={session}><AssetDetailSkeleton /></AppLayout>;
  if (!asset) return (
    <AppLayout session={session}>
      <div className="p-8 text-center bg-[#F5F2ED] min-h-screen flex flex-col items-center justify-center">
        <Package className="size-12 text-slate-300 mb-3" />
        <h2 className="text-xl font-bold text-slate-800 mb-2">{language === 'lo' ? 'ບໍ່ພົບຂໍ້ມູນຊັບສິນ' : 'Asset Not Found'}</h2>
        <Button asChild className="rounded-xl shadow-sm bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs h-8 px-4">
          <Link href="/asset"><ArrowLeft className="mr-2 h-4 w-4" />{language === 'lo' ? 'ກັບຄືນໜ້າຊັບສິນ' : 'Back to Assets'}</Link>
        </Button>
      </div>
    </AppLayout>
  );

  const isDeployed = !!asset.owner;
  const isDisposed = asset.status === 'Disposed';
  const eolDate = asset.end_of_life_date ? new Date(asset.end_of_life_date) : null;
  const isEolPast = eolDate ? isPast(eolDate) : false;
  const warrantyExpiryDate = asset.warranty_expiry ? new Date(asset.warranty_expiry) : null;
  const isWarrantyExpired = warrantyExpiryDate ? isPast(warrantyExpiryDate) : false;

  const MetricItem = ({ 
    label, 
    value, 
    icon: Icon, 
    isMono, 
    isHighlight, 
    color 
  }: { 
    label: string, 
    value: string | number | null | undefined, 
    icon?: any, 
    isMono?: boolean, 
    isHighlight?: boolean, 
    color?: string 
  }) => {
    if (value === null || value === undefined || value === '') return null;
    return (
      <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50/70 border border-slate-100/80 hover:bg-slate-50 transition-colors">
        <span className="text-xs font-semibold text-slate-500 flex items-center gap-2">
          {Icon && <Icon className="size-3.5 text-slate-400 shrink-0" />}
          {label}
        </span>
        <span className={cn("text-xs font-bold text-slate-800 text-right truncate max-w-[220px]", isMono && "font-mono", isHighlight && "text-primary text-sm font-black", color)}>
          {value}
        </span>
      </div>
    );
  };

  const getConditionLabel = (cond: string | null | undefined) => {
    if (!cond) return '';
    if (language === 'lo') {
      const map: Record<string, string> = {
        'Good': 'ດີ',
        'New': 'ໃໝ່',
        'Old': 'ເກົ່າ',
        'Fair': 'ປານກາງ',
        'Poor': 'ຊຸດໂຊມ',
        'Broken': 'ຊຳລຸດ',
        'Damaged': 'ເພເສຍຫາຍ',
        'Excellent': 'ດີເລີດ',
        'Critical': 'ວິກິດ',
      };
      return map[cond] || t(cond) || cond;
    }
    return t(cond) || cond;
  };

  const getConditionColor = (cond: string | null | undefined) => {
    if (cond === 'Good' || cond === 'New' || cond === 'Excellent') return 'bg-emerald-500';
    if (cond === 'Old' || cond === 'Fair') return 'bg-amber-500';
    return 'bg-rose-500';
  };

  const getConditionTextColor = (cond: string | null | undefined) => {
    if (cond === 'Good' || cond === 'New' || cond === 'Excellent') return 'text-emerald-600';
    if (cond === 'Old' || cond === 'Fair') return 'text-amber-600';
    return 'text-rose-600';
  };

  const displayUsefulLife = asset.useful_life || asset.groups?.useful_life;

  return (
    <AppLayout session={session}>
      <div className="p-3 sm:p-5 space-y-2.5 bg-[#F5F2ED] min-h-full">
        
        {/* Modern Breadcrumb */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">
            <Link href="/asset" className="hover:text-primary transition-colors flex items-center gap-1.5">
              <ArrowLeft className="size-3 text-slate-400" />
              <span>{language === 'lo' ? 'ຊັບສິນຕົວຈິງ' : 'Assets'}</span>
            </Link>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="text-primary font-bold truncate max-w-[280px]">{asset.item_name}</span>
          </div>
        </div>
        
        {/* HERO HEADER CARD */}
        <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-5 transition-all">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            
            {/* Left: Asset Thumbnail, QR Code & Details */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3.5 min-w-0">
              {/* 1. Asset Photo */}
              <div className="size-18 sm:size-20 rounded-2xl border border-slate-200/70 bg-white shadow-2xs flex items-center justify-center overflow-hidden shrink-0 group">
                {asset.image_url ? (
                  <img src={asset.image_url} alt={asset.item_name} className="size-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <Package className="size-8 text-slate-300" />
                )}
              </div>

              {/* 2. Directly Visible QR Code Card (No click needed to view) */}
              {asset.item_code && (
                <div 
                  onClick={() => setQrDialogOpen(true)}
                  className="size-18 sm:size-20 rounded-2xl border border-slate-200/70 bg-white shadow-2xs p-1.5 flex flex-col items-center justify-between shrink-0 group cursor-pointer hover:border-primary/40 hover:shadow-md transition-all relative"
                  title={language === 'lo' ? 'ກົດເພື່ອພິມ ຫຼື ດາວໂຫຼດລະຫັດ QR' : 'Click to print or download QR Code'}
                >
                  <div className="size-12 sm:size-14 flex items-center justify-center">
                    <QRCodeSVG 
                      id="header-direct-qr-svg"
                      value={asset.item_code} 
                      size={54} 
                      level="H" 
                      includeMargin={false} 
                    />
                  </div>
                  <span className="font-mono text-[8px] font-black text-slate-500 group-hover:text-primary truncate max-w-full leading-none">
                    {asset.item_code}
                  </span>
                </div>
              )}

              {/* 3. Asset Details */}
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">
                    {asset.item_name}
                  </h1>
                  {asset.asset_name && (
                    <span className="text-xs text-slate-400 font-medium">({asset.asset_name})</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Status Badge */}
                  <Badge 
                    variant={isDisposed ? 'destructive' : isDeployed ? 'default' : 'success'} 
                    className="text-[10px] font-bold px-2.5 py-0.5 rounded-lg border-none shadow-2xs flex items-center gap-1.5"
                  >
                    <span className={cn("size-1.5 rounded-full", isDisposed ? "bg-rose-400" : isDeployed ? "bg-blue-300" : "bg-emerald-400 animate-pulse")} />
                    <span>
                      {isDisposed 
                        ? (language === 'lo' ? 'ສະສາງ' : 'Disposed') 
                        : isDeployed 
                        ? `${language === 'lo' ? 'ຖືກນຳໃຊ້' : 'Deployed'}: ${asset.owner}`
                        : (language === 'lo' ? 'ພ້ອມໃຊ້ງານ' : 'Ready to Deploy')}
                    </span>
                  </Badge>

                  {/* Category / Group */}
                  {asset.groups?.name && (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-lg bg-primary/10 text-primary border border-primary/20 shadow-2xs">
                      {asset.groups.name}
                    </span>
                  )}

                  {/* Condition Badge */}
                  {asset.condition && (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-lg bg-white border border-slate-200/70 text-slate-600 shadow-2xs flex items-center gap-1.5">
                      <span className={cn(
                        "size-1.5 rounded-full",
                        getConditionColor(asset.condition)
                      )} />
                      <span>{getConditionLabel(asset.condition)}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
            
            {/* Right: Modern Action Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto shrink-0">
              {!isDisposed && (
                isDeployed ? (
                  <Button 
                    onClick={() => setCheckinOpen(true)} 
                    className="h-8 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm active:scale-95 transition-all flex items-center gap-1.5"
                  >
                    <ArrowDownLeft className="h-3.5 w-3.5 stroke-[2.5]" />
                    <span>{language === 'lo' ? 'ຮັບຄືນ' : 'Return Asset'}</span>
                  </Button>
                ) : (
                  <Button 
                    onClick={() => setCheckoutDialogOpen(true)} 
                    className="h-8 px-4 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs shadow-sm shadow-primary/20 active:scale-95 transition-all flex items-center gap-1.5"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" />
                    <span>{language === 'lo' ? 'ກົດມອບ' : 'Deploy Asset'}</span>
                  </Button>
                )
              )}

              <Button 
                variant="outline" 
                onClick={() => setEditDialogOpen(true)} 
                disabled={isDisposed} 
                className="h-8 px-3 rounded-xl border border-slate-200/70 bg-white hover:bg-slate-50 font-bold text-xs text-slate-700 shadow-2xs transition-all active:scale-95"
              >
                <Edit className="mr-1.5 h-3.5 w-3.5 text-primary" />
                <span>{language === 'lo' ? 'ແກ້ໄຂ' : 'Edit'}</span>
              </Button>

              <Button 
                variant="outline" 
                onClick={() => setCloneDialogOpen(true)} 
                disabled={isDisposed} 
                className="h-8 px-3 rounded-xl border border-slate-200/70 bg-white hover:bg-slate-50 font-bold text-xs text-slate-700 shadow-2xs transition-all active:scale-95"
              >
                <Copy className="mr-1.5 h-3.5 w-3.5 text-slate-500" />
                <span>{language === 'lo' ? 'ຄັດລອກ' : 'Clone'}</span>
              </Button>

              <Button 
                variant="outline" 
                onClick={() => setDisposeDialogOpen(true)} 
                disabled={isDisposed} 
                className="h-8 px-3 rounded-xl border border-slate-200/70 bg-white hover:bg-slate-50 font-bold text-xs text-amber-700 shadow-2xs transition-all active:scale-95"
              >
                <Archive className="mr-1.5 h-3.5 w-3.5 text-amber-600" />
                <span>{language === 'lo' ? 'ສະສາງ' : 'Dispose'}</span>
              </Button>

              <Button 
                variant="ghost" 
                onClick={() => setDeleteDialogOpen(true)} 
                disabled={isDisposing} 
                className="h-8 px-2.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 font-bold text-xs transition-all"
                title={language === 'lo' ? 'ລຶບຊັບສິນ' : 'Delete Asset'}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* TABS CONTAINER */}
        <div className="pb-8">
          <Tabs defaultValue="about" className="w-full space-y-2.5">
            
            {/* Underline Tab Navigation (matching target design) */}
            <div className="w-full bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)]">
              <div className="border-b border-slate-200/80 px-2 sm:px-4 pt-1 overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <TabsList className="w-full min-w-[580px] sm:min-w-full bg-transparent p-0 rounded-none h-11 grid grid-cols-5 relative">
                  <TabsTrigger 
                    value="about" 
                    className="group relative flex items-center justify-center gap-2 h-11 pb-2 pt-1 px-2 text-xs sm:text-sm font-medium text-slate-400 hover:text-slate-700 data-[state=active]:text-blue-600 data-[state=active]:font-bold data-[state=active]:bg-transparent data-[state=active]:shadow-none bg-transparent rounded-none transition-all cursor-pointer whitespace-nowrap shadow-none ring-0 focus-visible:ring-0 [&>svg]:text-slate-400 data-[state=active]:[&>svg]:text-blue-600 after:absolute after:bottom-0 after:inset-x-0 after:h-[3px] after:bg-blue-600 after:rounded-t-sm after:opacity-0 data-[state=active]:after:opacity-100 after:transition-opacity after:shadow-sm after:shadow-blue-500/30"
                  >
                    <Info className="size-4 shrink-0 transition-colors" />
                    <span>{language === 'lo' ? 'ຂໍ້ມູນຊັບສິນ' : 'Identity'}</span>
                    <span className="absolute bottom-0 inset-x-0 h-[3px] bg-blue-600 rounded-t-sm hidden group-data-[state=active]:block shadow-sm shadow-blue-500/30 z-20 pointer-events-none" />
                  </TabsTrigger>

                  <TabsTrigger 
                    value="checkout" 
                    className="group relative flex items-center justify-center gap-2 h-11 pb-2 pt-1 px-2 text-xs sm:text-sm font-medium text-slate-400 hover:text-slate-700 data-[state=active]:text-blue-600 data-[state=active]:font-bold data-[state=active]:bg-transparent data-[state=active]:shadow-none bg-transparent rounded-none transition-all cursor-pointer whitespace-nowrap shadow-none ring-0 focus-visible:ring-0 [&>svg]:text-slate-400 data-[state=active]:[&>svg]:text-blue-600 after:absolute after:bottom-0 after:inset-x-0 after:h-[3px] after:bg-blue-600 after:rounded-t-sm after:opacity-0 data-[state=active]:after:opacity-100 after:transition-opacity after:shadow-sm after:shadow-blue-500/30"
                  >
                    <History className="size-4 shrink-0 transition-colors" />
                    <span>{language === 'lo' ? 'ປະຫວັດການມອບ-ຮັບ' : 'Timeline'}</span>
                    <span className="absolute bottom-0 inset-x-0 h-[3px] bg-blue-600 rounded-t-sm hidden group-data-[state=active]:block shadow-sm shadow-blue-500/30 z-20 pointer-events-none" />
                  </TabsTrigger>

                  <TabsTrigger 
                    value="changelog" 
                    className="group relative flex items-center justify-center gap-2 h-11 pb-2 pt-1 px-2 text-xs sm:text-sm font-medium text-slate-400 hover:text-slate-700 data-[state=active]:text-blue-600 data-[state=active]:font-bold data-[state=active]:bg-transparent data-[state=active]:shadow-none bg-transparent rounded-none transition-all cursor-pointer whitespace-nowrap shadow-none ring-0 focus-visible:ring-0 [&>svg]:text-slate-400 data-[state=active]:[&>svg]:text-blue-600 after:absolute after:bottom-0 after:inset-x-0 after:h-[3px] after:bg-blue-600 after:rounded-t-sm after:opacity-0 data-[state=active]:after:opacity-100 after:transition-opacity after:shadow-sm after:shadow-blue-500/30"
                  >
                    <Layers className="size-4 shrink-0 transition-colors" />
                    <span>{language === 'lo' ? 'ບັນທຶກລະບົບ' : 'System Log'}</span>
                    <span className="absolute bottom-0 inset-x-0 h-[3px] bg-blue-600 rounded-t-sm hidden group-data-[state=active]:block shadow-sm shadow-blue-500/30 z-20 pointer-events-none" />
                  </TabsTrigger>

                  <TabsTrigger 
                    value="attachments" 
                    className="group relative flex items-center justify-center gap-2 h-11 pb-2 pt-1 px-2 text-xs sm:text-sm font-medium text-slate-400 hover:text-slate-700 data-[state=active]:text-blue-600 data-[state=active]:font-bold data-[state=active]:bg-transparent data-[state=active]:shadow-none bg-transparent rounded-none transition-all cursor-pointer whitespace-nowrap shadow-none ring-0 focus-visible:ring-0 [&>svg]:text-slate-400 data-[state=active]:[&>svg]:text-blue-600 after:absolute after:bottom-0 after:inset-x-0 after:h-[3px] after:bg-blue-600 after:rounded-t-sm after:opacity-0 data-[state=active]:after:opacity-100 after:transition-opacity after:shadow-sm after:shadow-blue-500/30"
                  >
                    <ImageIcon className="size-4 shrink-0 transition-colors" />
                    <span>{language === 'lo' ? 'ເອກະສານ & ຫຼັກຖານ' : 'Evidence'}</span>
                    <span className="ml-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-500 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-600 shrink-0">
                      {attachments.length}
                    </span>
                    <span className="absolute bottom-0 inset-x-0 h-[3px] bg-blue-600 rounded-t-sm hidden group-data-[state=active]:block shadow-sm shadow-blue-500/30 z-20 pointer-events-none" />
                  </TabsTrigger>

                  <TabsTrigger 
                    value="maintenances" 
                    className="group relative flex items-center justify-center gap-2 h-11 pb-2 pt-1 px-2 text-xs sm:text-sm font-medium text-slate-400 hover:text-slate-700 data-[state=active]:text-blue-600 data-[state=active]:font-bold data-[state=active]:bg-transparent data-[state=active]:shadow-none bg-transparent rounded-none transition-all cursor-pointer whitespace-nowrap shadow-none ring-0 focus-visible:ring-0 [&>svg]:text-slate-400 data-[state=active]:[&>svg]:text-blue-600 after:absolute after:bottom-0 after:inset-x-0 after:h-[3px] after:bg-blue-600 after:rounded-t-sm after:opacity-0 data-[state=active]:after:opacity-100 after:transition-opacity after:shadow-sm after:shadow-blue-500/30"
                  >
                    <Settings className="size-4 shrink-0 transition-colors" />
                    <span>{language === 'lo' ? 'ການສ້ອມແປງ' : 'Maintenance'}</span>
                    {maintenances.length > 0 && (
                      <span className="ml-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-500 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-600 shrink-0">
                        {maintenances.length}
                      </span>
                    )}
                    <span className="absolute bottom-0 inset-x-0 h-[3px] bg-blue-600 rounded-t-sm hidden group-data-[state=active]:block shadow-sm shadow-blue-500/30 z-20 pointer-events-none" />
                  </TabsTrigger>
                </TabsList>
              </div>
            </div>
            
            {/* TAB 1: IDENTITY & SPECIFICATIONS */}
            <TabsContent value="about" className="space-y-2.5 mt-0">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                
                {/* CARD 1: FINANCIAL & IDENTIFIERS */}
                <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
                  <div className="flex items-center gap-3 pb-2.5 border-b border-slate-100/80">
                    <div className="size-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                      <Banknote className="size-4.5 stroke-[1.8]" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                        {language === 'lo' ? 'ມູນຄ່າ & ຂໍ້ມູນລະບຸຕົວຕົນ' : 'Financial & Identifiers'}
                      </h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        {language === 'lo' ? 'ຂໍ້ມູນການຈັດຊື້ ແລະ ເລກລະຫັດ' : 'Acquisition cost and reference tags'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <MetricItem 
                      label={language === 'lo' ? 'ມູນຄ່າຊື້ (ຕົ້ນສະບັບ)' : 'Base Value'} 
                      value={formatCurrency(asset.purchase_value, asset.original_currency)} 
                      isHighlight
                      icon={Banknote} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ມູນຄ່າທຽບເທົ່າ (USD)' : 'Cost (USD)'} 
                      value={formatCurrency(asset.equivalent_in_usd, 'USD')} 
                      isHighlight
                      color="text-primary font-black"
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ເລກຊີຣຽວ (S/N)' : 'Serial Number'} 
                      value={asset.serial_number} 
                      isMono 
                      icon={Hash} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ລະຫັດ QR / Barcode' : 'QR Tag & Barcode'} 
                      value={asset.item_code} 
                      isMono 
                      icon={QrCode} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ເລກທີ PO ຊັບສິນ' : 'Internal PO'} 
                      value={asset.asset_po_number} 
                      isMono 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ວັນທີໄດ້ຮັບ' : 'Acquisition Date'} 
                      value={asset.purchase_date ? format(new Date(asset.purchase_date), 'dd/MM/yyyy') : null} 
                      icon={CalendarIcon} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ອັດຕາແລກປ່ຽນ' : 'Exchange Rate'} 
                      value={asset.exchange_rate ? asset.exchange_rate.toLocaleString('en-US') : null} 
                      isMono 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ສີສັນ (Color)' : 'Visual Theme'} 
                      value={asset.colors?.name} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ສະພາບຊັບສິນ' : 'State / Condition'} 
                      value={getConditionLabel(asset.condition)} 
                      color={getConditionTextColor(asset.condition)}
                    />
                  </div>
                </div>

                {/* CARD 2: TAXONOMY & LOCATION */}
                <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
                  <div className="flex items-center gap-3 pb-2.5 border-b border-slate-100/80">
                    <div className="size-9 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 shadow-inner shrink-0">
                      <Layers className="size-4.5 stroke-[1.8]" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                        {language === 'lo' ? 'ການຈັດໝວດໝູ່ & ສະຖານທີ່' : 'Taxonomy & Location'}
                      </h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        {language === 'lo' ? 'ໝວດຊັບສິນ, ພະແນກ ແລະ ບ່ອນເກັບ' : 'Classification and storage site'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <MetricItem 
                      label={language === 'lo' ? 'ໝວດຊັບສິນ' : 'Core Category'} 
                      value={asset.groups?.categories?.name} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ກຸ່ມຊັບສິນ' : 'Hardware Group'} 
                      value={asset.groups?.name} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ປະເພດຊັບສິນ' : 'Product Type'} 
                      value={asset.types?.name} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ຜູ້ຜະລິດ' : 'Manufacturer'} 
                      value={asset.manufacturer} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ສະຖານທີ່ເກັບຮັກສາ' : 'Storage Site'} 
                      value={asset.locations?.name} 
                      icon={MapPin} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ພະແນກສັງກັດ' : 'Department'} 
                      value={asset.departments?.name} 
                    />
                    <MetricItem 
                      label={language === 'lo' ? 'ຊັ້ນ' : 'Floor Level'} 
                      value={asset.floors?.name} 
                    />
                    {asset.location_details && (
                      <MetricItem 
                        label={language === 'lo' ? 'ລາຍລະອຽດສະຖານທີ່' : 'Location Details'} 
                        value={asset.location_details} 
                      />
                    )}
                  </div>
                </div>

                {/* CARD 3: WARRANTY & LIFECYCLE */}
                <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-4.5 space-y-3 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
                  <div className="flex items-center gap-3 pb-2.5 border-b border-slate-100/80">
                    <div className="size-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 shadow-inner shrink-0">
                      <ShieldCheck className="size-4.5 stroke-[1.8]" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                        {language === 'lo' ? 'ການຮັບປະກັນ & ອາຍຸການໃຊ້ງານ' : 'Warranty & Lifecycle'}
                      </h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        {language === 'lo' ? 'ກຳນົດເວລາປະກັນໄພ ແລະ ອາຍຸສິນຄ້າ' : 'Coverage period and end of life'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <MetricItem 
                      label={language === 'lo' ? 'ອາຍຸການໃຊ້ງານ' : 'Useful Life'} 
                      value={displayUsefulLife ? `${displayUsefulLife} ${language === 'lo' ? 'ປີ' : 'Years'}` : null} 
                      icon={Clock} 
                    />

                    {/* Warranty Status Card */}
                    <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100/80 space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-slate-500 flex items-center gap-1.5">
                          <ShieldCheck className="size-3.5 text-slate-400" />
                          <span>{language === 'lo' ? 'ສະຖານະປະກັນໄພ' : 'Warranty Status'}</span>
                        </span>
                        {warrantyExpiryDate ? (
                          isWarrantyExpired ? (
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100">
                              {language === 'lo' ? 'ໝົດປະກັນແລ້ວ' : 'EXPIRED'}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                              {language === 'lo' ? 'ຍັງມີປະກັນ' : 'ACTIVE'}
                            </span>
                          )
                        ) : (
                          <span className="text-xs text-slate-400 font-medium">{language === 'lo' ? 'ບໍ່ມີຂໍ້ມູນ' : 'N/A'}</span>
                        )}
                      </div>
                      {warrantyExpiryDate && (
                        <div className="text-right pt-0.5">
                          <div className="text-xs font-bold text-slate-800">{format(warrantyExpiryDate, 'dd/MM/yyyy')}</div>
                          <p className="text-[10px] text-slate-400 font-medium">({formatDistanceToNowStrict(warrantyExpiryDate, { addSuffix: true })})</p>
                        </div>
                      )}
                    </div>

                    {/* End of Life Status Card */}
                    <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100/80 space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-slate-500 flex items-center gap-1.5">
                          <Clock className="size-3.5 text-slate-400" />
                          <span>{language === 'lo' ? 'ວັນໝົດອາຍຸການໃຊ້ງານ' : 'End of Life'}</span>
                        </span>
                        {eolDate ? (
                          isEolPast ? (
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100">
                              {language === 'lo' ? 'ຮອດກຳນົດ EOL' : 'REACHED EOL'}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                              {language === 'lo' ? 'ປົກກະຕິ' : 'IN CYCLE'}
                            </span>
                          )
                        ) : (
                          <span className="text-xs text-slate-400 font-medium">{language === 'lo' ? 'ບໍ່ມີກຳນົດ' : 'Indefinite'}</span>
                        )}
                      </div>
                      {eolDate && (
                        <div className="text-right pt-0.5">
                          <div className="text-xs font-bold text-slate-800">{format(eolDate, 'dd/MM/yyyy')}</div>
                          <p className="text-[10px] text-slate-400 font-medium">({formatDistanceToNowStrict(eolDate, { addSuffix: true })})</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* FLEET SPECIFICATIONS (If Vehicle) */}
              {categoryType === 'vehicle' && (
                <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-5 space-y-3 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
                  <div className="flex items-center gap-3 pb-2.5 border-b border-slate-100/80">
                    <div className="size-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-inner shrink-0">
                      <Car className="size-4.5 stroke-[1.8]" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                        {language === 'lo' ? 'ຂໍ້ມູນສະເພາະຂອງພາຫະນະ' : 'Fleet & Vehicle Specifications'}
                      </h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        {language === 'lo' ? 'ລາຍລະອຽດທະບຽນລົດ, ເລກຈັກ ແລະ ເລກຖັງ' : 'License, engine number and chassis identification'}
                      </p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    <MetricItem label={language === 'lo' ? 'ຍີ່ຫໍ້ລົດ' : 'Vehicle Brand'} value={asset.brand} icon={Car} />
                    <MetricItem label={language === 'lo' ? 'ລຸ້ນລົດ' : 'Model Series'} value={asset.vehicle_model} icon={Car} />
                    <MetricItem label={language === 'lo' ? 'ປ້າຍທະບຽນ' : 'License Plate'} value={asset.license_plate} icon={Hash} isMono />
                    <MetricItem label={language === 'lo' ? 'ເລກເຄື່ອງຈັກ' : 'Engine Block ID'} value={asset.engine_no} icon={Hash} isMono />
                    <MetricItem label={language === 'lo' ? 'ເລກຕົວຖັງ (VIN)' : 'Chassis (VIN)'} value={asset.vin} icon={Hash} isMono />
                    <MetricItem label={language === 'lo' ? 'ປີຜະລິດ' : 'Manufacturing Year'} value={asset.year || null} icon={CalendarIcon} />
                    <MetricItem label={language === 'lo' ? 'ໄລຍະທາງ (ເລກໄມ)' : 'Current Odometer'} value={asset.mileage ? `${asset.mileage.toLocaleString()} km` : null} icon={Gauge} />
                  </div>
                </div>
              )}

              {/* ADMINISTRATIVE NOTES */}
              {asset.notes && (
                <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-5 space-y-2.5 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
                  <div className="flex items-center gap-3 pb-2 border-b border-slate-100/80">
                    <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary shadow-inner shrink-0">
                      <MessageSquare className="size-4" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {language === 'lo' ? 'ໝາຍເຫດການບໍລິຫານ' : 'Administrative Notes'}
                    </h3>
                  </div>
                  <p className="bg-slate-50/70 p-3.5 rounded-xl text-slate-700 text-xs leading-relaxed border border-slate-100/80 font-medium whitespace-pre-wrap">
                    {asset.notes}
                  </p>
                </div>
              )}
            </TabsContent>
            
            {/* TAB 2: TIMELINE */}
            <TabsContent value="checkout" className="mt-0">
              <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] p-4 sm:p-5">
                {history.length > 0 ? (
                  <div className="space-y-4 relative before:absolute before:inset-y-0 before:left-[17px] before:w-px before:bg-slate-200">
                    {history.map((entry) => {
                      const isIssue = entry.transaction_type === TransactionType.Issue;
                      return (
                        <div key={entry.id} className="relative pl-10 group">
                          <div className={cn(
                            "absolute left-0 top-1 size-9 rounded-full border-2 border-white flex items-center justify-center shadow-sm z-10 transition-all group-hover:scale-110",
                            isIssue ? "bg-amber-50 text-amber-600 border-amber-200" : "bg-emerald-50 text-emerald-600 border-emerald-200"
                          )}>
                            {isIssue ? <ArrowUpRight className="h-4 w-4 stroke-[2.5]" /> : <ArrowDownLeft className="h-4 w-4 stroke-[2.5]" />}
                          </div>

                          <div className="bg-slate-50/70 border border-slate-200/60 rounded-2xl p-4 space-y-3 transition-all hover:bg-slate-50 hover:shadow-2xs">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant={isIssue ? "destructive" : "success"} className="text-[10px] font-bold px-2 py-0.5 rounded-md border-none shadow-2xs">
                                  {isIssue ? (language === 'lo' ? 'ກົດມອບ (Checkout)' : 'Checkout') : (language === 'lo' ? 'ຮັບຄືນ (Return)' : 'Return')}
                                </Badge>
                                <span className="text-xs font-bold text-slate-900">
                                  {isIssue ? (language === 'lo' ? 'ມອບໝາຍໃຫ້' : 'Deployed to') : (language === 'lo' ? 'ຮັບຄືນຈາກ' : 'Returned from')}: <span className="text-primary font-bold">{entry.requested_by || 'N/A'}</span>
                                </span>
                              </div>
                              <time className="text-[10px] font-bold text-slate-500 flex items-center gap-1.5 whitespace-nowrap bg-white px-2.5 py-0.5 rounded-lg border border-slate-200/60 shadow-2xs">
                                <Clock className="h-3 w-3 text-slate-400" />
                                {format(new Date(entry.created_at), 'dd/MM/yyyy HH:mm')}
                              </time>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                              {entry.location_name && (
                                <div className="p-2 rounded-xl bg-white border border-slate-100 flex items-center gap-2">
                                  <MapPin className="size-3.5 text-slate-400" />
                                  <span className="font-semibold text-slate-700 truncate">{entry.location_name}</span>
                                </div>
                              )}
                              {entry.department_name && (
                                <div className="p-2 rounded-xl bg-white border border-slate-100 flex items-center gap-2">
                                  <Briefcase className="size-3.5 text-slate-400" />
                                  <span className="font-semibold text-slate-700 truncate">{entry.department_name}</span>
                                </div>
                              )}
                              {entry.floor_name && (
                                <div className="p-2 rounded-xl bg-white border border-slate-100 flex items-center gap-2">
                                  <Layers className="size-3.5 text-slate-400" />
                                  <span className="font-semibold text-slate-700 truncate">{entry.floor_name}</span>
                                </div>
                              )}
                            </div>

                            {entry.remarks && (
                              <p className="text-xs text-slate-600 italic bg-white p-2.5 rounded-xl border border-slate-100 leading-relaxed">
                                "{entry.remarks}"
                              </p>
                            )}

                            {entry.photo_url && (
                              <div className="pt-1">
                                <a 
                                  href={entry.photo_url} 
                                  target="_blank" 
                                  rel="noopener noreferrer" 
                                  className="group relative inline-block rounded-2xl overflow-hidden border border-slate-200/80 shadow-2xs hover:shadow-md transition-all duration-200 bg-slate-100"
                                >
                                  <img 
                                    src={entry.photo_url} 
                                    alt="Evidence" 
                                    className="h-24 w-36 sm:h-28 sm:w-44 object-cover rounded-2xl group-hover:scale-105 transition-transform duration-300"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                                    <span className="text-[10px] font-bold text-white flex items-center gap-1 drop-shadow-sm">
                                      <ExternalLink className="size-3" />
                                      <span>{language === 'lo' ? 'ເບິ່ງຮູບເຕັມ' : 'View Full Image'}</span>
                                    </span>
                                  </div>
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-16 bg-slate-50/50 border border-dashed border-slate-200/80 rounded-2xl">
                    <History className="size-8 text-slate-300 mx-auto mb-2" />
                    <h3 className="text-sm font-bold text-slate-800">{language === 'lo' ? 'ຍັງບໍ່ມີປະຫວັດການມອບ-ຮັບ' : 'No Historical Data'}</h3>
                    <p className="text-xs text-slate-400 max-w-[300px] mx-auto mt-1 font-medium">
                      {language === 'lo' ? 'ປະຫວັດການມອບໝາຍຈະເລີ່ມຕົ້ນເມື່ອມີການມອບຊັບສິນຄັ້ງທຳອິດ' : 'Lifecycle tracking will automatically record when the asset is deployed.'}
                    </p>
                  </div>
                )}
              </div>
            </TabsContent>
            
            {/* TAB 3: SYSTEM LOG */}
            <TabsContent value="changelog" className="mt-0">
              <Card className="rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] bg-white/80 backdrop-blur-md overflow-hidden">
                <CardHeader className="bg-slate-50/40 border-b border-slate-100/80 py-3 px-5">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {language === 'lo' ? 'ບັນທຶກການເຮັດທຸລະກຳ' : 'Transaction Audit Trail'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-slate-50/40">
                      <TableRow className="border-b border-slate-100/80">
                        <TableHead className="text-xs font-bold uppercase tracking-wider px-5">{language === 'lo' ? 'ວັນທີ' : 'Audit Date'}</TableHead>
                        <TableHead className="text-xs font-bold uppercase tracking-wider">{language === 'lo' ? 'ຜູ້ບັນທຶກ' : 'Processor'}</TableHead>
                        <TableHead className="text-xs font-bold uppercase tracking-wider">{language === 'lo' ? 'ປະເພດ' : 'Event'}</TableHead>
                        <TableHead className="text-xs font-bold uppercase tracking-wider">{language === 'lo' ? 'ລາຍລະອຽດ' : 'Context'}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {history.length > 0 ? (
                        history.map((entry) => (
                          <TableRow key={entry.id} className="hover:bg-slate-50/50 transition-colors border-b border-slate-100/80">
                            <TableCell className="text-xs font-medium text-slate-500 px-5 whitespace-nowrap">{format(new Date(entry.created_at), 'dd/MM/yyyy HH:mm')}</TableCell>
                            <TableCell className="text-xs font-semibold text-slate-900">{entry.transaction_type === TransactionType.Issue ? entry.issued_by : entry.received_by}</TableCell>
                            <TableCell>
                              <Badge variant={entry.transaction_type === TransactionType.Issue ? 'destructive' : 'success'} className="text-[10px] font-bold border-none shadow-2xs">
                                {entry.transaction_type === TransactionType.Issue ? 'Checkout' : 'Return'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-slate-700 font-medium">
                              {entry.transaction_type === TransactionType.Issue ? `Handover to ${entry.requested_by}` : `Recovered from ${entry.requested_by}`}
                              {entry.remarks && <span className="block mt-0.5 text-[11px] text-slate-400 italic">"{entry.remarks}"</span>}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow><TableCell colSpan={4} className="h-32 text-center text-slate-400 font-medium text-xs">{language === 'lo' ? 'ບໍ່ມີລາຍການບັນທຶກ' : 'No audit records available.'}</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
            
            {/* TAB 4: EVIDENCE / ATTACHMENTS */}
            <TabsContent value="attachments" className="mt-0">
              <Card className="rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] bg-white/80 backdrop-blur-md overflow-hidden">
                <CardHeader className="flex flex-row items-center justify-between bg-slate-50/40 border-b border-slate-100/80 py-3 px-5">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {language === 'lo' ? 'ເອກະສານ & ໄຟລ໌ແນບ' : 'Supporting Evidence'} ({attachments.length})
                  </CardTitle>
                  <Button onClick={() => setUploadDialogOpen(true)} disabled={isDisposed} size="sm" className="rounded-xl h-8 bg-primary hover:bg-primary/90 text-white font-bold text-xs px-3.5 shadow-sm shadow-primary/20 transition-all active:scale-95 flex items-center gap-1.5">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{language === 'lo' ? 'ອັບໂຫລດໄຟລ໌' : 'Upload File'}</span>
                  </Button>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-slate-50/40">
                      <TableRow className="border-b border-slate-100/80">
                        <TableHead className="text-xs font-bold uppercase tracking-wider px-5">{language === 'lo' ? 'ຊື່ໄຟລ໌' : 'Document'}</TableHead>
                        <TableHead className="text-xs font-bold uppercase tracking-wider">{language === 'lo' ? 'ໝາຍເຫດ' : 'Remarks'}</TableHead>
                        <TableHead className="text-xs font-bold uppercase tracking-wider">{language === 'lo' ? 'ວັນທີອັບໂຫລດ' : 'Uploaded'}</TableHead>
                        <TableHead className="text-right pr-5 text-xs font-bold uppercase tracking-wider">{language === 'lo' ? 'ຈັດການ' : 'Actions'}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {attachments.length > 0 ? (
                        attachments.map(att => {
                          const isImage = /\.(jpg|jpeg|png|webp|gif|svg|bmp|avif)(\?.*)?$/i.test(att.file_name || '') ||
                            /\.(jpg|jpeg|png|webp|gif|svg|bmp|avif)(\?.*)?$/i.test(att.file_url || '') ||
                            !att.file_name?.match(/\.(pdf|docx?|xlsx?|csv|zip|rar|txt)$/i);

                          return (
                            <TableRow key={att.id} className="group hover:bg-slate-50/50 transition-colors border-b border-slate-100/80">
                              <TableCell className="px-5 py-2.5">
                                {isImage ? (
                                  <button 
                                    type="button"
                                    onClick={() => setPreviewImage({ url: att.file_url, name: att.file_name || 'Evidence Image' })}
                                    className="group/img relative block rounded-xl overflow-hidden border border-slate-200/80 shadow-2xs hover:shadow-md transition-all bg-slate-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/40"
                                    title={language === 'lo' ? 'ກົດເພື່ອເບິ່ງຮູບເຕັມ' : 'Click to preview full size'}
                                  >
                                    <img 
                                      src={att.file_url} 
                                      alt={att.file_name || 'Evidence Image'} 
                                      className="h-14 w-20 sm:h-16 sm:w-24 object-cover rounded-xl group-hover/img:scale-105 transition-transform duration-300"
                                    />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                                      <div className="size-6 rounded-full bg-white/90 text-slate-800 flex items-center justify-center shadow-xs">
                                        <ExternalLink className="size-3" />
                                      </div>
                                    </div>
                                  </button>
                                ) : (
                                  <a href={att.file_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-xs text-primary hover:underline flex items-center gap-2">
                                    <div className="size-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary"><DownloadCloud className="size-3.5" /></div>
                                    <span className="truncate max-w-[240px]">{att.file_name}</span>
                                  </a>
                                )}
                              </TableCell>
                              <TableCell className="text-xs text-slate-500 font-medium">{att.notes || '—'}</TableCell>
                              <TableCell className="text-xs font-medium text-slate-400 whitespace-nowrap">{format(new Date(att.created_at), 'dd/MM/yyyy')}</TableCell>
                              <TableCell className="text-right pr-5">
                                <Button variant="ghost" size="icon" onClick={() => setAttachmentToDelete(att)} className="h-7 w-7 rounded-lg text-rose-500 hover:bg-rose-50">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      ) : (
                        <TableRow><TableCell colSpan={4} className="h-32 text-center text-slate-400 font-medium text-xs">{language === 'lo' ? 'ຍັງບໍ່ມີເອກະສານແນບ' : 'No documents attached.'}</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
            
            {/* TAB 5: MAINTENANCE */}
            <TabsContent value="maintenances" className="mt-0">
              <Card className="rounded-2xl border border-white/80 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] bg-white/80 backdrop-blur-md overflow-hidden">
                <CardHeader className="flex flex-row items-center justify-between bg-slate-50/40 border-b border-slate-100/80 py-3 px-5">
                  <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {language === 'lo' ? 'ປະຫວັດການສ້ອມແປງ' : 'Maintenance Log'} ({maintenances.length})
                  </CardTitle>
                  <Button 
                    onClick={() => setIsNewMaintenanceOpen(true)} 
                    size="sm" 
                    className="rounded-xl h-8 bg-primary hover:bg-primary/90 text-white font-bold text-xs px-3.5 shadow-sm shadow-primary/20 transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>{language === 'lo' ? 'ບັນທຶກສ້ອມແປງໃໝ່' : 'New Maintenance'}</span>
                  </Button>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-slate-50/40">
                      <TableRow className="border-b border-slate-100/80">
                        <TableHead className="text-xs font-bold uppercase tracking-wider px-5">{language === 'lo' ? 'ວັນທີ' : 'Date'}</TableHead>
                        <TableHead className="text-xs font-bold uppercase tracking-wider">{language === 'lo' ? 'ປະເພດ' : 'Type'}</TableHead>
                        <TableHead className="text-xs font-bold uppercase tracking-wider">{language === 'lo' ? 'ລາຍລະອຽດ' : 'Details'}</TableHead>
                        <TableHead className="text-xs font-bold uppercase tracking-wider">{language === 'lo' ? 'ຄ່າໃຊ້ຈ່າຍ' : 'Cost'}</TableHead>
                        <TableHead className="text-right pr-5 text-xs font-bold uppercase tracking-wider">{language === 'lo' ? 'ຈັດການ' : 'Actions'}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {maintenances.length > 0 ? (
                        maintenances.map(maint => (
                          <TableRow key={maint.id} className="hover:bg-slate-50/50 transition-colors border-b border-slate-100/80">
                            <TableCell className="text-xs font-medium text-slate-500 px-5 whitespace-nowrap">{format(new Date(maint.maintenance_date), 'dd/MM/yyyy')}</TableCell>
                            <TableCell><Badge variant="outline" className="text-[10px] font-bold rounded-md bg-slate-50 text-slate-700">{maint.maintenance_type}</Badge></TableCell>
                            <TableCell className="text-xs text-slate-700 font-medium max-w-[200px] truncate">{maint.title || maint.notes || '—'}</TableCell>
                            <TableCell className="text-xs font-bold text-slate-900">{formatCurrency(maint.cost)}</TableCell>
                            <TableCell className="text-right pr-5">
                              <div className="flex justify-end gap-1">
                                <Button variant="ghost" size="icon" onClick={() => setMaintenanceToEdit(maint)} className="h-7 w-7 rounded-lg hover:bg-slate-100"><Edit className="h-3.5 w-3.5 text-slate-600" /></Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg text-rose-500 hover:bg-rose-50" onClick={() => setMaintenanceToDelete(maint)}><Trash2 className="h-3.5 w-3.5" /></Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow><TableCell colSpan={5} className="h-32 text-center text-slate-400 font-medium text-xs">{language === 'lo' ? 'ບໍ່ມີປະຫວັດການສ້ອມແປງ' : 'No maintenance history recorded.'}</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Modern Dialogs & Overlays */}
      <Dialog open={isCheckoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED] [&>button]:hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>{language === 'lo' ? 'ມອບໝາຍຊັບສິນ' : 'Deploy Asset'}</DialogTitle>
          </DialogHeader>
          <CheckoutForm part={asset} onCheckout={handleCheckoutSuccess} tableName="asset_parts" onClose={() => setCheckoutDialogOpen(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={isCheckinOpen} onOpenChange={setCheckinOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED] [&>button]:hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>{language === 'lo' ? 'ຮັບຊັບສິນຄືນເຂົ້າສາງ' : 'Return to Inventory'}</DialogTitle>
          </DialogHeader>
          <CheckinForm part={asset} onCheckin={handleCheckin} tableName="asset_parts" onClose={() => setCheckinOpen(false)} />
        </DialogContent>
      </Dialog>
      
      <Dialog open={isCloneDialogOpen} onOpenChange={setCloneDialogOpen}>
        <DialogContent className="max-w-5xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED] [&>button]:hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>{language === 'lo' ? 'ຄັດລອກຊັບສິນ' : 'Clone Asset Instance'}</DialogTitle>
          </DialogHeader>
          <CreatePartForm onPartCreated={handleCloneSuccess} tableName="asset_parts" partToClone={asset} onClose={() => setCloneDialogOpen(false)} />
        </DialogContent>
      </Dialog>
      
      <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED]">
          <div className="bg-white px-5 sm:px-6 pt-2.5 pb-2 border-b border-slate-100 shrink-0 flex items-center justify-between">
            <DialogHeader className="space-y-0.5 text-left">
              <div className="flex items-center gap-2.5">
                <DialogTitle className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-tight">
                  {language === 'lo' ? 'ແກ້ໄຂຂໍ້ມູນຊັບສິນ' : 'Update Asset Record'}
                </DialogTitle>
                {asset?.item_code && (
                  <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-mono font-bold text-[11px] border border-blue-100">
                    {asset.item_code}
                  </span>
                )}
              </div>
              <DialogDescription className="text-slate-500 font-medium text-xs leading-tight mt-0.5">
                {language === 'lo' ? 'ປັບປຸງລາຍລະອຽດທາງເຕັກນິກ, ສະຖານທີ່ ແລະ ຂໍ້ມູນຕິດຕາມ' : 'Modify specifications, logistics, and tracking data for this asset.'}
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="px-3 sm:px-4 pt-1 pb-3 overflow-y-auto flex-1">
            <EditPartForm part={asset} onPartUpdated={handleAssetUpdated} tableName="asset_parts" onClose={() => setEditDialogOpen(false)} />
          </div>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-3xl border border-slate-200 shadow-2xl p-8 max-w-md">
          <AlertDialogHeader className="space-y-3">
            <div className="size-12 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-600">
              <Trash2 className="size-6 stroke-[1.8]" />
            </div>
            <div className="space-y-1">
              <AlertDialogTitle className="text-lg font-black text-slate-900">{language === 'lo' ? 'ຢືນຢັນການລຶບຊັບສິນນີ້?' : 'Permanently delete asset?'}</AlertDialogTitle>
              <AlertDialogDescription className="text-xs font-medium text-slate-500 leading-relaxed">
                {language === 'lo' ? 'ການກະທຳນີ້ບໍ່ສາມາດຍົກເລີກໄດ້. ປະຫວັດ ແລະ ຂໍ້ມູນທັງໝົດຂອງ' : 'This action is final. All history and data for'} <strong>"{asset.item_name}"</strong> {language === 'lo' ? 'ຈະຖືກລຶບຖາວອນ.' : 'will be purged.'}
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-6 gap-2">
            <AlertDialogCancel className="rounded-xl h-10 px-5 border-slate-200 font-bold text-xs text-slate-600 hover:bg-slate-100">{language === 'lo' ? 'ຍົກເລີກ' : 'Keep Record'}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="rounded-xl h-10 px-5 bg-rose-600 text-white hover:bg-rose-700 font-bold text-xs shadow-md shadow-rose-500/20">{language === 'lo' ? 'ລຶບຖາວອນ' : 'Delete Record'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={isDisposeDialogOpen} onOpenChange={setDisposeDialogOpen}>
        <DialogContent className="rounded-3xl border border-slate-200/80 shadow-2xl p-0 overflow-hidden flex flex-col max-h-[90vh] max-w-lg bg-white">
          <div className="bg-slate-50/80 px-5 sm:px-6 pt-3.5 pb-2.5 border-b border-slate-100 shrink-0">
            <DialogHeader className="space-y-0.5 text-left">
              <DialogTitle className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-tight">
                {language === 'lo' ? 'ປົດລະວາງ / ສະສາງຊັບສິນ' : 'Retire & Dispose'}
              </DialogTitle>
              <DialogDescription className="text-slate-500 font-medium text-xs leading-tight mt-0.5">
                {language === 'lo' ? 'ກຳນົດໃຫ້ຊັບສິນນີ້ຖືກສະສາງອອກຈາກສາງ' : 'Decommission this asset from active inventory.'}
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="px-5 sm:px-6 pt-3 pb-2.5 space-y-2.5 overflow-y-auto flex-1">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">{language === 'lo' ? 'ເຫດຜົນການສະສາງ' : 'Disposal Rationale'}</Label>
              <Textarea 
                placeholder={language === 'lo' ? 'ຕົວຢ່າງ: ເພເສຍຫາຍເກີນຈະສ້ອມແປງ, ໝົດອາຍຸການໃຊ້ງານ...' : 'e.g. Broken beyond repair, End of Life cycle replacement'} 
                value={disposalNotes} 
                onChange={(e) => setDisposalNotes(e.target.value)} 
                className="rounded-xl min-h-[70px] bg-slate-50/70 border-slate-200 text-xs font-medium focus:bg-white transition-colors py-2 px-3 shadow-2xs" 
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">{language === 'lo' ? 'ເອກະສານ / ໃບຢັ້ງຢືນການສະສາງ' : 'Decommission Certificate / Evidence'}</Label>
              <input 
                type="file" 
                onChange={(e) => setDisposalFile(e.target.files ? e.target.files[0] : null)} 
                className="w-full text-xs font-medium text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer" 
              />
            </div>
          </div>
          <DialogFooter className="gap-2 px-5 sm:px-6 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end">
            <Button variant="ghost" onClick={() => setDisposeDialogOpen(false)} className="rounded-xl font-bold text-xs h-9 px-4">{language === 'lo' ? 'ຍົກເລີກ' : 'Cancel'}</Button>
            <Button onClick={handleDispose} disabled={isDisposing} className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold px-5 shadow-md shadow-amber-500/20 text-xs h-9">
              {isDisposing ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Archive className="mr-1.5 h-3.5 w-3.5" />}
              {language === 'lo' ? 'ຢືນຢັນການສະສາງ' : 'Decommission Asset'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isUploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="rounded-3xl border border-slate-200/80 shadow-2xl p-0 overflow-hidden max-w-md bg-white">
          <div className="bg-slate-50/80 px-5 sm:px-6 pt-3.5 pb-2.5 border-b border-slate-100 shrink-0">
            <DialogHeader className="space-y-0.5 text-left">
              <DialogTitle className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-tight">
                {language === 'lo' ? 'ເພີ່ມເອກະສານແນບ' : 'Add Documentation'}
              </DialogTitle>
              <DialogDescription className="text-slate-500 font-medium text-xs leading-tight mt-0.5">
                {language === 'lo' ? 'ອັບໂຫລດໃບຮັບປະກັນ, ໃບເກັບເງິນ ຫຼື ຄູ່ມື' : 'Upload certificates, invoices, or manual documents.'}
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="px-5 sm:px-6 pt-3 pb-2.5 space-y-2.5">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">{language === 'lo' ? 'ເລືອກໄຟລ໌' : 'Select File'}</Label>
              <input 
                type="file" 
                onChange={(e) => setFileToUpload(e.target.files ? e.target.files[0] : null)} 
                className="w-full text-xs font-medium text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer" 
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">{language === 'lo' ? 'ຄຳອະທິບາຍເອກະສານ' : 'Document Description'}</Label>
              <Textarea 
                placeholder={language === 'lo' ? 'ຕົວຢ່າງ: ໃບຮັບປະກັນ 3 ປີ, ໃບເກັບເງິນ...' : 'e.g. 3-Year Warranty Certificate, Purchase Invoice'} 
                value={uploadNotes} 
                onChange={(e) => setUploadNotes(e.target.value)} 
                className="rounded-xl bg-slate-50/70 border-slate-200 text-xs font-medium min-h-[70px] py-2 px-3 shadow-2xs" 
              />
            </div>
          </div>
          <DialogFooter className="gap-2 px-5 sm:px-6 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end">
            <Button variant="ghost" onClick={() => setUploadDialogOpen(false)} className="rounded-xl font-bold text-xs h-9 px-4">{language === 'lo' ? 'ຍົກເລີກ' : 'Cancel'}</Button>
            <Button onClick={handleUploadFile} disabled={isUploading || !fileToUpload} className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold px-5 shadow-md shadow-blue-500/20 text-xs h-9">
              {isUploading ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Upload className="mr-1.5 h-3.5 w-3.5" />}
              {language === 'lo' ? 'ອັບໂຫລດ' : 'Begin Upload'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={!!attachmentToDelete} onOpenChange={() => setAttachmentToDelete(null)}>
        <AlertDialogContent className="rounded-3xl border border-slate-200 shadow-2xl p-8 max-w-md">
          <AlertDialogHeader className="space-y-3">
            <div className="size-12 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-600">
              <Trash2 className="size-6 stroke-[1.8]" />
            </div>
            <div className="space-y-1">
              <AlertDialogTitle className="text-lg font-black text-slate-900">{language === 'lo' ? 'ລຶບເອກະສານນີ້?' : 'Purge Document?'}</AlertDialogTitle>
              <AlertDialogDescription className="text-xs font-medium text-slate-500 leading-relaxed">
                {language === 'lo' ? 'ໄຟລ໌ນີ້ຈະຖືກລຶບອອກຈາກລະບົບເກັບຂໍ້ມູນຢ່າງຖາວອນ.' : 'This file will be permanently removed from secure storage.'}
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-6 gap-2">
            <AlertDialogCancel className="rounded-xl h-10 px-5 border-slate-200 font-bold text-xs text-slate-600 hover:bg-slate-100">{language === 'lo' ? 'ຍົກເລີກ' : 'Keep File'}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAttachment} className="rounded-xl h-10 px-5 bg-rose-600 text-white font-bold text-xs shadow-md shadow-rose-500/20">{language === 'lo' ? 'ລຶບຖາວອນ' : 'Delete Permanently'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      {/* Create New Maintenance Dialog */}
      <Dialog open={isNewMaintenanceOpen} onOpenChange={setIsNewMaintenanceOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED] [&>button]:hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>{language === 'lo' ? 'ບັນທຶກການສ້ອມແປງໃໝ່' : 'New Maintenance'}</DialogTitle>
          </DialogHeader>
          {isNewMaintenanceOpen && asset && (
            <MaintenanceForm 
              maintenance={null} 
              defaultAssetId={asset.id} 
              onFormSubmitted={handleMaintenanceCreated} 
              onClose={() => setIsNewMaintenanceOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
      
      <Dialog open={!!maintenanceToEdit} onOpenChange={() => setMaintenanceToEdit(null)}>
        <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col rounded-[2rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-[#F5F2ED] [&>button]:hidden">
          <DialogHeader className="sr-only">
            <DialogTitle>{language === 'lo' ? 'ແກ້ໄຂບັນທຶກສ້ອມແປງ' : 'Edit Maintenance'}</DialogTitle>
          </DialogHeader>
          {maintenanceToEdit && (
            <MaintenanceForm 
              maintenance={maintenanceToEdit} 
              onFormSubmitted={handleMaintenanceUpdated} 
              onClose={() => setMaintenanceToEdit(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={!!maintenanceToDelete} onOpenChange={() => setMaintenanceToDelete(null)}>
        <AlertDialogContent className="rounded-3xl border border-slate-200 shadow-2xl p-8 max-w-md">
          <AlertDialogHeader className="space-y-3">
            <div className="size-12 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-600">
              <Trash2 className="size-6 stroke-[1.8]" />
            </div>
            <div className="space-y-1">
              <AlertDialogTitle className="text-lg font-black text-slate-900">{language === 'lo' ? 'ລຶບລາຍການສ້ອມແປງນີ້?' : 'Remove maintenance entry?'}</AlertDialogTitle>
              <AlertDialogDescription className="text-xs font-medium text-slate-500 leading-relaxed">
                {language === 'lo' ? 'ບັນທຶກປະຫວັດນີ້ຈະຖືກລຶບອອກຈາກລະບົບຢ່າງຖາວອນ.' : 'This historical event record will be purged from the system archives.'}
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-6 gap-2">
            <AlertDialogCancel className="rounded-xl h-10 px-5 border-slate-200 font-bold text-xs text-slate-600 hover:bg-slate-100">{language === 'lo' ? 'ຍົກເລີກ' : 'Cancel'}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteMaintenance} className="rounded-xl h-10 px-5 bg-rose-600 text-white font-bold text-xs shadow-md shadow-rose-500/20">{language === 'lo' ? 'ລຶບຖາວອນ' : 'Delete Entry'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={isReturnDateDialogOpen} onOpenChange={setReturnDateDialogOpen}>
        <DialogContent className="rounded-[2rem] border border-slate-200/80 shadow-2xl sm:max-w-md p-6 bg-white">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-center text-slate-900">{language === 'lo' ? 'ປ່ຽນແປງກຳນົດສົ່ງຄືນ' : 'Reschedule Return'}</DialogTitle>
            <DialogDescription className="text-center font-medium text-slate-500 text-xs">{language === 'lo' ? 'ຂະຫຍາຍ ຫຼື ປັບປຸງວັນທີສົ່ງຄືນໂດຍປະມານ' : 'Extend or modify the expected return timeline.'}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 shadow-inner">
              <CalendarComponent
                mode="single"
                selected={newReturnDate}
                onSelect={setNewReturnDate}
                initialFocus
              />
            </div>
          </div>
          <DialogFooter className="sm:justify-center pt-2 gap-2">
            <Button variant="ghost" onClick={() => setReturnDateDialogOpen(false)} className="rounded-xl font-bold text-xs h-10">{language === 'lo' ? 'ຍົກເລີກ' : 'Cancel'}</Button>
            <Button onClick={handleUpdateReturnDate} className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 shadow-md shadow-blue-500/20 h-10 text-xs active:scale-95 transition-all">{language === 'lo' ? 'ບັນທຶກ' : 'Apply Schedule'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ASSET QR CODE & LABEL MODAL */}
      <Dialog open={isQrDialogOpen} onOpenChange={setQrDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-[2.5rem] border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-white">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                  <QrCode className="size-5.5" />
                </div>
                <div>
                  <DialogTitle className="text-xl font-black text-slate-900 tracking-tight">
                    {language === 'lo' ? 'ລະຫັດ QR ຂອງຊັບສິນ' : 'Asset QR Code & Tag'}
                  </DialogTitle>
                  <DialogDescription className="text-xs font-medium text-slate-500">
                    {language === 'lo' ? 'ສະແກນ ຫຼື ພິມປ້າຍລະຫັດສຳລັບຊັບສິນນີ້' : 'Scan, download, or print identification label for this asset'}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
          </div>

          <div className="p-6 flex flex-col items-center gap-5">
            {/* QR Visual Card */}
            <div className="p-5 bg-slate-50/80 rounded-2xl border border-slate-200/80 shadow-inner flex flex-col items-center gap-3 w-full">
              <div className="bg-white p-4 rounded-xl border border-slate-200/60 shadow-sm flex items-center justify-center">
                {asset?.item_code ? (
                  <QRCodeSVG
                    id="asset-detail-qr-svg"
                    value={asset.item_code}
                    size={180}
                    level="H"
                    includeMargin={false}
                  />
                ) : (
                  <div className="size-44 flex items-center justify-center text-xs text-slate-400 italic">
                    {language === 'lo' ? 'ບໍ່ມີລະຫັດ' : 'No Tag Assigned'}
                  </div>
                )}
              </div>
              <div className="text-center space-y-0.5">
                <div className="font-mono font-black text-base tracking-wider text-slate-900">
                  {asset?.item_code}
                </div>
                <div className="text-xs font-semibold text-slate-600 max-w-[280px] truncate">
                  {asset?.item_name}
                </div>
              </div>
            </div>

            {/* Quick Specs Grid */}
            <div className="grid grid-cols-2 gap-2.5 w-full text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-0.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                  {language === 'lo' ? 'ໂຄງການ' : 'Project'}
                </span>
                <span className="font-bold text-slate-800 truncate block">
                  {asset?.projects?.name || 'N/A'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-0.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                  {language === 'lo' ? 'ສະຖານທີ່' : 'Location'}
                </span>
                <span className="font-bold text-slate-800 truncate block">
                  {asset?.locations?.name || 'N/A'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-0.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                  {language === 'lo' ? 'ສະພາບ' : 'Condition'}
                </span>
                <span className={cn("font-bold truncate block", getConditionTextColor(asset?.condition))}>
                  {getConditionLabel(asset?.condition || 'Good')}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-0.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                  {language === 'lo' ? 'ສະຖານະ' : 'Status'}
                </span>
                <span className="font-bold text-slate-800 truncate block">
                  {isDisposed 
                    ? (language === 'lo' ? 'ສະສາງ' : 'Disposed') 
                    : isDeployed 
                    ? (language === 'lo' ? 'ຖືກນຳໃຊ້' : 'Deployed') 
                    : (language === 'lo' ? 'ພ້ອມໃຊ້ງານ' : 'Ready')}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="p-4 bg-slate-50 border-t border-slate-100 gap-2 flex-col sm:flex-row sm:justify-between items-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyTag}
              className="rounded-xl h-10 w-full sm:w-auto text-xs font-bold border-slate-200 hover:bg-white text-slate-700"
            >
              {copiedTag ? <Check className="size-3.5 mr-1.5 text-emerald-600" /> : <Copy className="size-3.5 mr-1.5" />}
              {copiedTag ? (language === 'lo' ? 'ຄັດລອກແລ້ວ!' : 'Copied!') : (language === 'lo' ? 'ຄັດລອກ Tag' : 'Copy Tag')}
            </Button>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadQr}
                className="rounded-xl h-10 text-xs font-bold border-slate-200 hover:bg-white text-slate-700"
              >
                <DownloadCloud className="size-3.5 mr-1.5 text-blue-600" />
                {language === 'lo' ? 'ດາວໂຫຼດ' : 'Download PNG'}
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handlePrintQr}
                className="rounded-xl h-10 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20"
              >
                <Printer className="size-3.5 mr-1.5" />
                {language === 'lo' ? 'ພິມປ້າຍ' : 'Print Label'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Lightbox / Full-size Image Preview Dialog */}
      <Dialog open={!!previewImage} onOpenChange={(open) => !open && setPreviewImage(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden bg-slate-950/95 backdrop-blur-md border border-slate-800 shadow-2xl rounded-2xl">
          <DialogHeader className="p-4 bg-slate-900/60 border-b border-slate-800 flex flex-row items-center justify-between">
            <DialogTitle className="text-sm font-semibold text-white truncate max-w-[70%]">
              {previewImage?.name || 'Image Preview'}
            </DialogTitle>
            {previewImage && (
              <a
                href={previewImage.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-blue-400 hover:text-blue-300 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors mr-6"
              >
                <ExternalLink className="size-3.5" />
                <span>{language === 'lo' ? 'ເປີດໃນແທັບໃໝ່' : 'Open original'}</span>
              </a>
            )}
          </DialogHeader>
          <div className="p-4 flex items-center justify-center min-h-[320px] max-h-[75vh] overflow-auto bg-black/40">
            {previewImage && (
              <img
                src={previewImage.url}
                alt={previewImage.name}
                className="max-h-[70vh] max-w-full object-contain rounded-xl shadow-2xl transition-all"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
