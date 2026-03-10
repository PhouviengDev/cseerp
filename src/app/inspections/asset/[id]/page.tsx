'use client';

import { useEffect, useState, Suspense, useRef, useMemo, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { 
  ArrowLeft, 
  ArrowRight,
  Car, 
  MapPin, 
  User, 
  Camera, 
  Trash2, 
  MessageSquare, 
  ShieldCheck, 
  XCircle, 
  AlertTriangle, 
  Save, 
  Loader2,
  ChevronRight,
  CheckCircle2,
  Info,
  Gauge,
  ImageIcon,
  History,
  Building,
  RotateCcw,
  ExternalLink,
  Target,
  Smartphone,
  Eye,
  Scan,
  LayoutGrid
} from 'lucide-react';
import Link from 'next/link';
import type { SparePart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';

// Dynamic Campaign Generator helper
const generateBatches = () => {
  const batches = [];
  const startYear = 2024;
  const endYear = 2030;
  for (let y = startYear; y <= endYear; y++) {
    batches.push({
      id: `00000000-0000-0000-0000-00000000${y}`,
      name: `Annual Physical Inspection ${y}`
    });
  }
  return batches;
};

const inspectionBatches = generateBatches();

function InspectionFormComponent() {
    const [session, setSession] = useState<AuthSession | null>(null);
    const [loading, setLoading] = useState(true);
    const [asset, setAsset] = useState<SparePart | null>(null);
    const [batchInspections, setBatchInspections] = useState<any[]>([]);
    const [isFetchingQueue, setIsFetchingQueue] = useState(false);
    const router = useRouter();
    const params = useParams();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const assetId = params.id as string;
    
    const batchId = searchParams.get('batchId');
    const projectId = searchParams.get('projectId');

    const activeBatchName = useMemo(() => {
        if (!batchId) return 'Campaign Inspection';
        const found = inspectionBatches.find(b => b.id === batchId);
        return found ? found.name : 'Campaign Inspection';
    }, [batchId]);

    // Form state
    const [assetFound, setAssetFound] = useState(true);
    const [condition, setCondition] = useState<string | undefined>("Good");
    const [conditionRating, setConditionRating] = useState<string | undefined>("Good");
    const [locationCorrect, setLocationCorrect] = useState(true);
    const [actualLocation, setActualLocation] = useState('');
    const [currentMileage, setCurrentMileage] = useState<string>('');
    const [plateVerified, setPlateVerified] = useState(true);
    const [photo, setPhoto] = useState<File | null>(null);
    const [notes, setNotes] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const photoInputRef = useRef<HTMLInputElement>(null);

    const fetchBatchQueue = useCallback(async () => {
        if (!batchId) return;
        setIsFetchingQueue(true);
        try {
            const { data, error } = await supabase
                .from('asset_inspections')
                .select(`
                    *,
                    asset_parts (
                        id,
                        item_name,
                        item_code,
                        serial_number,
                        image_url,
                        locations(name),
                        departments(name),
                        groups(name)
                    )
                `)
                .eq('batch_id', batchId)
                .order('created_at', { ascending: false });
            
            if (!error && data) {
                setBatchInspections(data);
            }
        } catch (err) {
            console.error('Error fetching inspection queue:', err);
        } finally {
            setIsFetchingQueue(false);
        }
    }, [batchId]);

    useEffect(() => {
        const getSessionAndData = async () => {
            const { data: { session: currentSession } } = await supabase.auth.getSession();
            setSession(currentSession);
            if (!currentSession) {
                router.push('/login');
                return;
            }

            if (assetId) {
                const { data: assetData, error: assetError } = await supabase
                    .from('asset_parts')
                    .select('*, locations(name), groups(*, categories(*))')
                    .eq('id', assetId)
                    .single();
                
                if (assetError || !assetData) {
                    console.error('Error fetching asset:', assetError);
                    setAsset(null);
                } else {
                    setAsset(assetData as SparePart);
                    setCurrentMileage(assetData.mileage?.toString() || '');
                }
            }
            
            if (batchId) {
                fetchBatchQueue();
            }
            
            setLoading(false);
        };
        getSessionAndData();
    }, [router, assetId, batchId, fetchBatchQueue]);

    const handlePhotoClick = () => {
        photoInputRef.current?.click();
    }

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files && event.target.files[0]) {
            setPhoto(event.target.files[0]);
        }
    };

    const handleResetInspection = async (id: string) => {
        try {
            const { error } = await supabase
                .from('asset_inspections')
                .delete()
                .eq('id', id);
            
            if (error) throw error;
            toast({ title: 'Inspection Reset', description: 'The record has been removed.' });
            fetchBatchQueue();
        } catch (error) {
            toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
        }
    };

    const handleSubmit = async () => {
        if (!session) {
            toast({ title: "Error", description: "You must be logged in to submit an inspection.", variant: "destructive" });
            return;
        }

        if (!batchId || !projectId) {
            toast({ title: "Error", description: "Missing Inspection Batch or Project ID.", variant: "destructive" });
            return;
        }

        setIsSubmitting(true);
        
        try {
            let photoUrl = '';
            if (photo) {
                const fileExt = photo.name.split('.').pop();
                const fileName = `${session.user.id}-${Date.now()}.${fileExt}`;
                const filePath = `inspections/${fileName}`;

                const { error: uploadError } = await supabase.storage
                    .from('images')
                    .upload(filePath, photo);

                if (uploadError) throw new Error(`Photo upload failed: ${uploadError.message}`);

                const { data: publicUrlData } = supabase.storage
                    .from('images').getPublicUrl(filePath);
                
                photoUrl = publicUrlData.publicUrl;
            }

            const sanitizedMileage = currentMileage.toString().replace(/,/g, '').trim();
            const mileageNum = sanitizedMileage !== '' ? parseInt(sanitizedMileage, 10) : null;
            const finalMileage = (mileageNum !== null && !isNaN(mileageNum)) ? mileageNum : null;

            const payload = {
                asset_id: assetId,
                batch_id: batchId,
                project_id: projectId,
                status: assetFound ? 'Found' : 'Missing',
                condition: assetFound ? (condition || null) : null,
                condition_rating: assetFound ? (conditionRating || null) : null,
                location_correct: locationCorrect,
                actual_location: locationCorrect ? (asset?.locations?.name || null) : (actualLocation || null),
                mileage: finalMileage,
                plate_verified: plateVerified,
                notes: notes?.trim() || null,
                photo_url: photoUrl || null,
                user_id: session.user.id,
                inspector_email: session.user.email || null
            };

            const { error: insertError } = await supabase
                .from('asset_inspections')
                .insert(payload);

            if (insertError) {
                toast({ title: "Submission Failed", description: insertError.message, variant: "destructive" });
                setIsSubmitting(false);
                return;
            }

            toast({ title: "Success", description: "Inspection record saved successfully." });
            router.push(`/inspections?batchId=${batchId}&projectId=${projectId}`);
        } catch (error: any) {
            toast({ title: "Error", description: error.message || "An unexpected error occurred during submission.", variant: "destructive" });
            setIsSubmitting(false);
        }
    };

    const isVehicle = asset?.groups?.categories?.name === 'ພາຫະນະ' || asset?.groups?.categories?.name?.toLowerCase().includes('vehicle');

    if (loading) {
        return (
            <AppLayout session={session}>
                <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
                    <Skeleton className="h-4 w-48 rounded-md" />
                    <div className="h-20 w-full bg-white rounded-2xl" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Skeleton className="h-48 w-full rounded-2xl" />
                        <Skeleton className="h-48 w-full rounded-2xl" />
                    </div>
                </div>
            </AppLayout>
        );
    }

    const cardStyle = "transition-all duration-300 border-none shadow-sm rounded-2xl bg-white overflow-hidden hover:shadow-md";

    return (
        <AppLayout session={session}>
            <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
                {/* Minimal Header */}
                <div className="space-y-4">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.3em] text-slate-400 mb-2">
                        <Link href="/inspections" className="hover:text-primary transition-colors">Campaigns</Link>
                        <ChevronRight className="h-3 w-3" />
                        <Link href={`/inspections?batchId=${batchId}&projectId=${projectId}`} className="hover:text-primary transition-colors">Audit</Link>
                        <ChevronRight className="h-3 w-3" />
                        <span className="text-primary">Record</span>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" size="icon" className="bg-white rounded-xl h-10 w-10 shadow-sm border-slate-200" asChild>
                                <Link href={`/inspections?batchId=${batchId}&projectId=${projectId}`}>
                                   <ArrowLeft className="h-4 w-4" />
                                </Link>
                            </Button>
                            <div>
                                <h1 className="text-xl font-serif font-bold text-slate-900 tracking-tight">Technical Audit</h1>
                                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{activeBatchName}</p>
                            </div>
                        </div>
                        <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 font-bold text-[10px] uppercase tracking-widest px-4 py-1.5 rounded-xl h-10">
                            <Target className="mr-2 h-3.5 w-3.5" />
                            Live Verification
                        </Badge>
                    </div>
                </div>

                {asset ? (
                    <div className="max-w-5xl mx-auto w-full space-y-6 pb-12">
                        {/* High-Tech Asset Identity Ribbon */}
                        <div className="bg-slate-900 rounded-[2rem] p-4 text-white shadow-2xl relative overflow-hidden flex flex-col md:flex-row items-center gap-6 group">
                            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-3xl -mr-32 -mt-32" />
                            <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl -ml-24 -mb-24" />
                            
                            <div className="size-20 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md flex items-center justify-center overflow-hidden shrink-0 shadow-inner group-hover:scale-105 transition-transform duration-500">
                                <img src={asset.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover opacity-90" />
                            </div>
                            
                            <div className="flex-1 min-w-0 text-center md:text-left space-y-1.5 relative z-10">
                                <h2 className="text-2xl font-serif font-bold tracking-tight">{asset.asset_name || asset.item_name}</h2>
                                <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                                    <Badge variant="outline" className="font-mono text-[9px] bg-white/5 border-white/10 text-white/60 font-bold tracking-widest">TAG: {asset.item_code}</Badge>
                                    <span className="text-[10px] text-white/40 font-bold uppercase tracking-widest flex items-center gap-2">
                                        <Building className="h-3 w-3" /> {asset.departments?.name || 'Corporate'}
                                    </span>
                                    <span className="text-[10px] text-white/40 font-bold uppercase tracking-widest flex items-center gap-2">
                                        <MapPin className="h-3 w-3" /> {asset.locations?.name || 'Main Site'}
                                    </span>
                                </div>
                            </div>

                            <div className="shrink-0 flex items-center gap-4 bg-white/5 backdrop-blur-sm p-4 rounded-2xl border border-white/10 relative z-10">
                                <div className="text-right">
                                    <p className="text-[8px] font-bold text-white/40 uppercase tracking-[0.2em]">Audit State</p>
                                    <div className="flex items-center gap-2 justify-end mt-1">
                                        <span className={cn("size-2 rounded-full", assetFound ? "bg-success animate-pulse" : "bg-destructive")} />
                                        <span className="text-xs font-bold tracking-tight">{assetFound ? "IN-SCOPE" : "MISSING"}</span>
                                    </div>
                                </div>
                                <Separator orientation="vertical" className="h-8 bg-white/10" />
                                <Switch checked={assetFound} onCheckedChange={setAssetFound} className="data-[state=checked]:bg-success" />
                            </div>
                        </div>

                        {!assetFound ? (
                            <div className="animate-in fade-in zoom-in-95 duration-500">
                                <Alert variant="destructive" className="rounded-[2rem] border-none shadow-2xl bg-destructive/5 text-destructive p-8">
                                    <AlertTriangle className="h-6 w-6" />
                                    <AlertTitle className="text-lg font-serif font-bold mb-2">Record Audit Exception</AlertTitle>
                                    <AlertDescription className="text-sm font-medium opacity-80 leading-relaxed">
                                        You are about to flag this asset as <strong>MISSING</strong>. This action will initiate an immediate recovery protocol and notify the security desk. Please document any relevant observations in the notes below before submission.
                                    </AlertDescription>
                                </Alert>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
                                {/* Condition Audit Module */}
                                <Card className={cardStyle}>
                                    <CardHeader className="bg-slate-50/50 px-6 py-4 border-b border-slate-100/50 flex flex-row items-center justify-between">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-3">
                                            <ShieldCheck className="h-4 w-4 text-primary" />
                                            Condition Integrity
                                        </CardTitle>
                                        {conditionRating && (
                                            <Badge variant="outline" className={cn("text-[8px] font-black uppercase border-none", 
                                                conditionRating === 'Excellent' ? 'text-success bg-success/5' :
                                                conditionRating === 'Critical' ? 'text-destructive bg-destructive/5' : 'text-primary bg-primary/5'
                                            )}>
                                                {conditionRating}
                                            </Badge>
                                        )}
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-6">
                                        <div className="space-y-2">
                                            <Label className="text-[9px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2 ml-1">
                                                <LayoutGrid className="h-3 w-3" />
                                                Health Grading
                                            </Label>
                                            <RadioGroup value={conditionRating} onValueChange={setConditionRating} className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                                                {['Excellent', 'Good', 'Fair', 'Poor', 'Critical'].map(rating => (
                                                    <div key={rating}>
                                                        <RadioGroupItem value={rating} id={`rating-${rating}`} className="sr-only" />
                                                        <Label htmlFor={`rating-${rating}`} className={cn(
                                                            "cursor-pointer rounded-xl py-3 text-[9px] font-bold uppercase tracking-widest border transition-all block text-center shadow-sm",
                                                            conditionRating === rating
                                                                ? "bg-slate-900 text-white border-slate-900 ring-2 ring-slate-900 ring-offset-2 scale-105"
                                                                : "bg-slate-50/50 text-slate-400 border-slate-100 hover:border-slate-200"
                                                        )}>
                                                            {rating.substring(0, 4)}
                                                        </Label>
                                                    </div>
                                                ))}
                                            </RadioGroup>
                                        </div>
                                        
                                        <div className="space-y-2">
                                            <Label className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Lifecycle Category</Label>
                                            <Select value={condition} onValueChange={setCondition}>
                                                <SelectTrigger className="bg-slate-50 border-none h-11 rounded-2xl font-bold px-4 text-xs shadow-inner">
                                                    <SelectValue placeholder="Categorize equipment health" />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-2xl border-none shadow-2xl">
                                                    <SelectItem value="Excellent" className="text-xs py-3">Excellent — Showroom / Mint</SelectItem>
                                                    <SelectItem value="Good" className="text-xs py-3">Good — Normal operational wear</SelectItem>
                                                    <SelectItem value="Fair" className="text-xs py-3">Fair — Fully functional, aged</SelectItem>
                                                    <SelectItem value="Poor" className="text-xs py-3">Poor — Maintenance required</SelectItem>
                                                    <SelectItem value="Critical" className="text-xs py-3">Critical — Out of Service</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Location Audit Module */}
                                <Card className={cardStyle}>
                                    <CardHeader className="bg-slate-50/50 px-6 py-4 border-b border-slate-100/50 flex flex-row items-center justify-between">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-3">
                                            <MapPin className={cn("h-4 w-4", locationCorrect ? "text-primary" : "text-amber-500")} />
                                            Site Alignment
                                        </CardTitle>
                                        <Switch checked={locationCorrect} onCheckedChange={setLocationCorrect} className="data-[state=checked]:bg-primary" />
                                    </CardHeader>
                                    <CardContent className="p-6">
                                        {!locationCorrect ? (
                                            <div className="space-y-4 animate-in slide-in-from-top-2 duration-500">
                                                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 text-amber-800 text-[11px] font-medium flex items-start gap-3">
                                                    <Info className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                                                    <div className="space-y-1">
                                                        <p className="font-bold uppercase tracking-widest">Relocation Detected</p>
                                                        <p className="opacity-80">The asset was found at a different site. Please specify the current physical location below.</p>
                                                    </div>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Actual Physical Site</Label>
                                                    <Input 
                                                        className="bg-slate-50 border-none h-11 rounded-2xl font-bold px-4 text-xs shadow-inner focus:bg-white transition-all"
                                                        placeholder="e.g. Storage Bay 4, Warehouse B" 
                                                        value={actualLocation} 
                                                        onChange={(e) => setActualLocation(e.target.value)}
                                                    />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="h-[140px] flex flex-col items-center justify-center text-center gap-3 bg-success/[0.02] border-2 border-dashed border-success/10 rounded-[2rem]">
                                                <div className="size-12 rounded-full bg-success/10 flex items-center justify-center text-success">
                                                    <CheckCircle2 className="h-6 w-6" />
                                                </div>
                                                <div className="space-y-0.5">
                                                    <p className="text-[10px] font-bold text-success uppercase tracking-[0.2em]">Location Verified</p>
                                                    <p className="text-[11px] text-slate-400 font-medium">{asset.locations?.name || 'Corporate HQ'}</p>
                                                </div>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                {isVehicle && (
                                    <Card className={cn(cardStyle, "lg:col-span-2")}>
                                        <CardHeader className="bg-slate-50/50 px-6 py-4 border-b border-slate-100/50">
                                            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-3">
                                                <Car className="h-4 w-4 text-primary" />
                                                Fleet Operational Metrics
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                                            <div className="space-y-2">
                                                <Label className="text-[9px] font-bold uppercase tracking-widest text-slate-400 ml-1">Odometer Capture (km)</Label>
                                                <div className="relative">
                                                    <Input type="number" className="bg-slate-50 border-none h-12 rounded-2xl font-mono font-bold pl-12 text-sm shadow-inner" value={currentMileage} onChange={(e) => setCurrentMileage(e.target.value)} />
                                                    <Gauge className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-300" />
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-[2rem] border border-slate-100 shadow-sm">
                                                <div className="space-y-1">
                                                    <Label className="text-xs font-bold text-slate-700">Plate Authentication</Label>
                                                    <p className="text-[10px] text-slate-400 font-bold font-mono uppercase tracking-tighter">REF: {asset.license_plate || 'NOT_ON_FILE'}</p>
                                                </div>
                                                <Switch checked={plateVerified} onCheckedChange={setPlateVerified} className="data-[state=checked]:bg-primary" />
                                            </div>
                                        </CardContent>
                                    </Card>
                                )}
                                
                                {/* Optical Evidence Module */}
                                <Card className={cardStyle}>
                                    <CardHeader className="bg-slate-50/50 px-6 py-4 border-b border-slate-100/50">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-3">
                                            <Camera className="h-4 w-4 text-primary" />
                                            Optical Evidence
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-4">
                                        {photo ? (
                                            <div className="relative group rounded-[2rem] overflow-hidden border-4 border-white shadow-2xl animate-in zoom-in-95 duration-300">
                                                <img src={URL.createObjectURL(photo)} alt="Captured" className="w-full aspect-video object-cover" />
                                                <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                                                    <Button variant="destructive" size="sm" onClick={() => setPhoto(null)} className="rounded-xl h-10 font-bold text-[10px] uppercase tracking-widest px-6 shadow-xl">
                                                        <Trash2 className="h-4 w-4 mr-2" />
                                                        Discard Frame
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <button 
                                              onClick={handlePhotoClick} 
                                              className="w-full aspect-video border-2 border-dashed border-slate-200 bg-slate-50/30 rounded-[2rem] flex flex-col items-center justify-center gap-3 text-slate-400 hover:bg-white hover:border-primary/40 hover:text-primary transition-all duration-500 group shadow-inner"
                                            >
                                                <div className="size-12 rounded-2xl bg-white flex items-center justify-center shadow-md border border-slate-100 group-hover:scale-110 group-hover:rotate-12 transition-all duration-500">
                                                    <Camera className="h-6 w-6 text-primary/60" />
                                                </div>
                                                <div className="text-center space-y-1">
                                                    <p className="text-[11px] font-bold uppercase tracking-[0.2em]">Initiate Capture</p>
                                                    <p className="text-[9px] font-medium text-slate-400">High-res proof for audit trail</p>
                                                </div>
                                            </button>
                                        )}
                                        <input type="file" accept="image/*" capture="environment" ref={photoInputRef} onChange={handleFileChange} className="hidden" />
                                    </CardContent>
                                </Card>

                                {/* Observations Module */}
                                <Card className={cardStyle}>
                                    <CardHeader className="bg-slate-50/50 px-6 py-4 border-b border-slate-100/50">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-3">
                                            <MessageSquare className="h-4 w-4 text-primary" />
                                            Field Observations
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-4">
                                        <Textarea 
                                            className="bg-slate-50 border-none min-h-[145px] rounded-[1.5rem] font-medium focus:bg-white transition-all py-4 px-5 text-xs resize-none shadow-inner"
                                            placeholder="Document any technical anomalies, environmental factors, or situational context encountered during audit..." 
                                            value={notes} 
                                            onChange={(e) => setNotes(e.target.value)} 
                                        />
                                    </CardContent>
                                </Card>
                            </div>
                        )}

                        <div className="pt-6">
                            <Button size="lg" className="w-full shadow-2xl h-16 text-[11px] font-bold uppercase tracking-[0.3em] rounded-2xl bg-slate-900 hover:bg-slate-800 transition-all active:scale-[0.98]" onClick={handleSubmit} disabled={isSubmitting}>
                                {isSubmitting ? <Loader2 className="mr-4 h-5 w-5 animate-spin" /> : (assetFound ? <Save className="mr-4 h-5 w-5" /> : <AlertTriangle className="mr-4 h-5 w-5 text-destructive" />)}
                                {isSubmitting ? 'Archiving Audit Data...' : (assetFound ? 'Finalize & Archive Inspection' : 'Submit Critical Exception')}
                            </Button>
                        </div>

                        {/* High-Density Audit Log */}
                        <div className="space-y-4 pt-12 border-t border-slate-200">
                            <div className="flex items-center justify-between px-2">
                                <div className="flex items-center gap-3">
                                    <div className="size-10 rounded-2xl bg-primary/5 flex items-center justify-center text-primary shadow-inner">
                                        <History className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-serif font-bold text-slate-900">Campaign History</h2>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Inspected Items in this Batch ({batchInspections.length})</p>
                                    </div>
                                </div>
                                <Button variant="ghost" size="sm" className="text-[10px] font-black uppercase tracking-widest text-primary hover:bg-primary/5 rounded-xl px-4" asChild>
                                    <Link href={`/inspections?batchId=${batchId}&projectId=${projectId}`}>
                                        View All <ArrowRight className="ml-2 h-3 w-3" />
                                    </Link>
                                </Button>
                            </div>

                            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-slate-50/50 h-14">
                                                <TableRow className="hover:bg-transparent border-b border-slate-100">
                                                    <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Identity</TableHead>
                                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Context</TableHead>
                                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Status</TableHead>
                                                    <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Action</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {batchInspections.length > 0 ? (
                                                    batchInspections.slice(0, 5).map((ins) => {
                                                        const item = ins.asset_parts;
                                                        return (
                                                            <TableRow key={ins.id} className="group h-20 border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                                                                <TableCell className="px-8">
                                                                    <div className="flex items-center gap-4">
                                                                        <div className="size-10 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm transition-transform group-hover:scale-105">
                                                                            <img src={item?.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" />
                                                                        </div>
                                                                        <div className="flex flex-col gap-0.5">
                                                                            <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors truncate max-w-[180px]">{item?.asset_name || item?.item_name || 'N/A'}</span>
                                                                            <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {item?.item_code}</span>
                                                                        </div>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell>
                                                                    <div className="space-y-0.5">
                                                                        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
                                                                            <MapPin className="h-3 w-3 text-primary/40" />
                                                                            {item?.locations?.name || 'Unassigned Site'}
                                                                        </div>
                                                                        <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-2">
                                                                            <Layers className="h-2.5 w-2.5 opacity-50" /> {item?.groups?.name || 'Hardware'}
                                                                        </div>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell>
                                                                    <div className="flex flex-col gap-1 items-center">
                                                                        <Badge variant={ins.status === 'Found' ? 'success' : 'destructive'} className="text-[8px] uppercase font-bold tracking-tighter py-0 px-2 rounded-md">
                                                                            {ins.status}
                                                                        </Badge>
                                                                        {ins.condition_rating && (
                                                                            <span className="text-[9px] font-bold text-slate-400 uppercase italic">"{ins.condition_rating}"</span>
                                                                        )}
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="text-right pr-10">
                                                                    <div className="flex items-center justify-end gap-2">
                                                                        <Button variant="ghost" size="icon" asChild className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-sm opacity-0 group-hover:opacity-100 transition-all">
                                                                            <Link href={`/asset/${item?.id}`}>
                                                                                <ExternalLink className="h-4 w-4 text-slate-400" />
                                                                            </Link>
                                                                        </Button>
                                                                        <Button variant="ghost" size="icon" onClick={() => handleResetInspection(ins.id)} className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm opacity-0 group-hover:opacity-100 transition-all">
                                                                            <RotateCcw className="h-4 w-4" />
                                                                        </Button>
                                                                    </div>
                                                                </TableCell>
                                                            </TableRow>
                                                        )
                                                    })
                                                ) : (
                                                    <TableRow>
                                                        <TableCell colSpan={4} className="h-48 text-center text-slate-300 italic font-medium">
                                                            {isFetchingQueue ? (
                                                                <div className="flex flex-col items-center gap-2">
                                                                    <Loader2 className="h-6 w-6 animate-spin" />
                                                                    <span className="text-[10px] uppercase tracking-widest font-black">Syncing...</span>
                                                                </div>
                                                            ) : "No items documented in this batch session."}
                                                        </TableCell>
                                                    </TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                 ) : (
                    <div className="max-w-xl mx-auto w-full">
                         <Card className="p-12 text-center border-none shadow-2xl bg-white rounded-[3rem]">
                            <div className="inline-flex h-24 w-24 items-center justify-center rounded-[2.5rem] bg-slate-50 text-slate-300 mb-8 shadow-inner">
                                <Scan className="h-12 w-12" />
                            </div>
                            <h2 className="text-3xl font-serif font-bold text-slate-900 mb-3 tracking-tight">Scope Violation</h2>
                            <p className="text-slate-500 font-medium mb-10 leading-relaxed text-sm">The targeted resource could not be identified or resides outside the active project context.</p>
                            <Button asChild className="h-14 px-10 rounded-2xl font-bold text-xs uppercase tracking-[0.2em] shadow-xl bg-slate-900 hover:bg-slate-800 transition-all active:scale-95">
                                <Link href="/inspections">
                                    <ArrowLeft className="mr-3 h-4 w-4" /> Return to Register
                                </Link>
                            </Button>
                        </Card>
                    </div>
                 )}
            </div>
        </AppLayout>
    );
}

export default function AssetInspectionPage() {
    return (
        <Suspense fallback={<AppLayout session={null}><div className="p-8 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/20" /><p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">Booting audit environment...</p></div></AppLayout>}>
            <InspectionFormComponent />
        </Suspense>
    )
}
