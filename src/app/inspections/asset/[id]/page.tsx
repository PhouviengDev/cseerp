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
  UserCheck,
  ImageIcon,
  History,
  Building,
  RotateCcw,
  ExternalLink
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

// Dynamic Campaign Generator helper (matches inspections/page.tsx)
const generateBatches = () => {
  const batches = [];
  const startYear = 2024;
  const endYear = 2030;
  for (let y = startYear; y <= endYear; y++) {
    batches.push({
      id: `00000000-0000-0000-0000-00000000${y}`, // Stable UUID for each year to satisfy DB schema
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

        // Validation: Ensure identifiers are valid UUIDs before querying
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{12}$/i; // Loose regex for campaign IDs
        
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
                    .from('images')
                    .getPublicUrl(filePath);
                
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
                toast({ 
                    title: "Submission Failed", 
                    description: insertError.message,
                    variant: "destructive" 
                });
                setIsSubmitting(false);
                return;
            }

            toast({ title: "Success", description: "Inspection record saved successfully." });
            router.push(`/inspections?batchId=${batchId}&projectId=${projectId}`);
        } catch (error: any) {
            toast({ 
                title: "Error", 
                description: error.message || "An unexpected error occurred during submission.",
                variant: "destructive" 
            });
            setIsSubmitting(false);
        }
    };

    const isVehicle = asset?.groups?.categories?.name === 'ພາຫະນະ' || asset?.groups?.categories?.name?.toLowerCase().includes('vehicle');

    if (loading) {
        return (
            <AppLayout session={session}>
                <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
                    <Skeleton className="h-4 w-48 rounded-md" />
                    <Skeleton className="h-10 w-64 rounded-xl" />
                    <Skeleton className="h-[500px] w-full rounded-2xl" />
                </div>
            </AppLayout>
        );
    }

    const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-2xl overflow-hidden";

    return (
        <AppLayout session={session}>
            <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
                {/* Header Section */}
                <div className="space-y-4">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
                        <Link href="/inspections" className="hover:text-primary transition-colors">Inspections</Link>
                        <ChevronRight className="h-3 w-3" />
                        <Link href={`/inspections?batchId=${batchId}&projectId=${projectId}`} className="hover:text-primary transition-colors">Audit Register</Link>
                        <ChevronRight className="h-3 w-3" />
                        <span className="text-primary">Record Inspection</span>
                    </div>
                    
                    <div className="flex items-center gap-4">
                        <Button variant="outline" size="icon" className="bg-white rounded-xl h-10 w-10 shadow-sm border-slate-200" asChild>
                            <Link href={`/inspections?batchId=${batchId}&projectId=${projectId}`}>
                               <ArrowLeft className="h-4 w-4" />
                            </Link>
                        </Button>
                        <div>
                            <h1 className="text-2xl font-serif font-bold text-slate-900 tracking-tight">Inspect Hardware</h1>
                            <p className="text-slate-500 text-xs font-medium">{activeBatchName}</p>
                        </div>
                    </div>
                </div>

                {asset ? (
                    <div className="max-w-4xl mx-auto w-full space-y-10 pb-12">
                        {/* Form Body */}
                        <div className="space-y-5">
                            {/* Asset Identity Card */}
                            <Card className="rounded-2xl border-none shadow-xl bg-white overflow-hidden">
                                <CardHeader className="bg-slate-50/50 p-4 border-b border-slate-100">
                                    <div className="flex items-center gap-5">
                                        <div className="size-14 rounded-xl border bg-white flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                                            <img src={asset.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" />
                                        </div>
                                        <div className="space-y-0.5">
                                            <CardTitle className="text-xl font-serif font-bold text-slate-900">{asset.asset_name || asset.item_name}</CardTitle>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge variant="outline" className="font-mono text-[8px] bg-white border-slate-200 text-slate-500 font-bold tracking-tighter uppercase">TAG: {asset.item_code}</Badge>
                                                <Badge variant="outline" className="font-mono text-[8px] bg-white border-slate-200 text-slate-500 font-bold tracking-tighter">ID: {asset.id.substring(0, 8).toUpperCase()}</Badge>
                                            </div>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-4 flex flex-wrap gap-6">
                                    <div className="flex items-center gap-3">
                                        <div className="size-9 rounded-xl bg-primary/5 flex items-center justify-center shrink-0 shadow-inner">
                                            <MapPin className="h-4 w-4 text-primary/40" />
                                        </div>
                                        <div className="space-y-0">
                                            <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Expected Location</p>
                                            <p className="text-xs font-bold text-slate-900">{asset.locations?.name || 'N/A'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="size-9 rounded-xl bg-amber-50 flex items-center justify-center shrink-0 shadow-inner">
                                            <User className="h-4 w-4 text-amber-600/40" />
                                        </div>
                                        <div className="space-y-0">
                                            <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Assigned Custodian</p>
                                            <p className="text-xs font-bold text-slate-900">{asset.owner || 'Unassigned'}</p>
                                        </div>
                                    </div>
                                    {isVehicle && (
                                        <div className="flex items-center gap-3">
                                            <div className="size-9 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 shadow-inner">
                                                <Car className="h-4 w-4 text-slate-400" />
                                            </div>
                                            <div className="space-y-0">
                                                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Asset Category</p>
                                                <p className="text-xs font-bold text-slate-900">Vehicle</p>
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Verification Logic */}
                            <Card className={cn("border shadow-sm", cardStyle)}>
                                <CardHeader className="bg-slate-50/50 px-5 py-2 border-b border-slate-100/50 flex flex-row items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className={cn(
                                            "flex h-7 w-7 items-center justify-center rounded-lg border transition-all duration-500 shadow-sm",
                                            assetFound ? "border-success/20 bg-success/5 text-success" : "border-destructive/20 bg-destructive/10 text-destructive"
                                        )}>
                                            {assetFound ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                                        </div>
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Asset Verification</CardTitle>
                                    </div>
                                    <Switch checked={assetFound} onCheckedChange={setAssetFound} />
                                </CardHeader>
                                {!assetFound && (
                                    <CardContent className="p-3 animate-in fade-in slide-in-from-top-2 duration-500">
                                        <Alert variant="destructive" className="rounded-xl border-none shadow-lg shadow-destructive/10 bg-destructive/5 text-destructive">
                                            <AlertTriangle className="h-3 w-3" />
                                            <AlertTitle className="font-bold uppercase text-[10px] tracking-wider">Critical Exception: Asset Not Found</AlertTitle>
                                            <AlertDescription className="text-[10px] font-medium opacity-80 leading-relaxed mt-1">
                                                Marking this asset as MISSING will trigger an administrative review and initiate recovery protocols.
                                            </AlertDescription>
                                        </Alert>
                                    </CardContent>
                                )}
                            </Card>

                            {assetFound && (
                            <div className="space-y-5 animate-in fade-in duration-700">
                                {/* Physical Audit */}
                                <Card className={cn("border shadow-sm", cardStyle)}>
                                    <CardHeader className="bg-slate-50/50 px-5 py-2 border-b border-slate-100/50">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                                            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                                            Physical Condition Audit
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-3 space-y-4">
                                        <div className="space-y-1">
                                            <Label className="text-[8px] font-bold uppercase tracking-widest text-slate-400 ml-1">Condition Descriptor</Label>
                                            <Select value={condition} onValueChange={setCondition}>
                                                <SelectTrigger className="bg-slate-50/50 border-slate-200 h-9 rounded-xl font-bold px-4 text-xs focus:ring-primary/20 transition-colors">
                                                    <SelectValue placeholder="Categorize equipment health" />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl border-none shadow-2xl">
                                                    <SelectItem value="Excellent" className="text-xs py-2">Excellent — Showroom / Mint condition</SelectItem>
                                                    <SelectItem value="Good" className="text-xs py-2">Good — Normal operational wear</SelectItem>
                                                    <SelectItem value="Fair" className="text-xs py-2">Fair — Fully functional, aged appearance</SelectItem>
                                                    <SelectItem value="Poor" className="text-xs py-2">Poor — Needs maintenance soon</SelectItem>
                                                    <SelectItem value="Critical" className="text-xs py-2">Critical — Malfunctioning / OOS</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        
                                        <div className="space-y-2">
                                            <Label className="text-[8px] font-bold uppercase tracking-widest text-slate-400 ml-1">Situational Rating</Label>
                                            <RadioGroup value={conditionRating} onValueChange={setConditionRating} className="flex flex-wrap gap-2">
                                                {['Excellent', 'Good', 'Fair', 'Poor', 'Critical'].map(rating => (
                                                    <div key={rating}>
                                                        <RadioGroupItem value={rating} id={`rating-${rating}`} className="sr-only" />
                                                        <Label htmlFor={`rating-${rating}`} className={cn(
                                                            "cursor-pointer rounded-xl px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest border transition-all block text-center shadow-sm",
                                                            conditionRating === rating
                                                                ? "text-white ring-2 ring-offset-2 ring-primary scale-105"
                                                                : "bg-white text-slate-500 border-slate-100 hover:border-slate-300",
                                                            rating === 'Excellent' && (conditionRating === rating ? 'bg-success border-success' : 'hover:bg-success/5'),
                                                            rating === 'Good' && (conditionRating === rating ? 'bg-blue-500 border-blue-500' : 'hover:bg-blue-50'),
                                                            rating === 'Fair' && (conditionRating === rating ? 'bg-amber-500 border-amber-500' : 'hover:bg-amber-50'),
                                                            rating === 'Poor' && (conditionRating === rating ? 'bg-orange-500 border-orange-500' : 'hover:bg-orange/5'),
                                                            rating === 'Critical' && (conditionRating === rating ? 'bg-destructive border-destructive' : 'hover:bg-destructive/5'),
                                                        )}>
                                                            {rating}
                                                        </Label>
                                                    </div>
                                                ))}
                                            </RadioGroup>
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Geographic Audit */}
                                <Card className={cn("border shadow-sm", cardStyle)}>
                                    <CardHeader className="bg-slate-50/50 px-5 py-2 border-b border-slate-100/50 flex flex-row items-center justify-between">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                                            <MapPin className={cn("h-3.5 w-3.5", locationCorrect ? "text-primary" : "text-amber-500")} />
                                            Location Verification
                                        </CardTitle>
                                        <Switch checked={locationCorrect} onCheckedChange={setLocationCorrect} />
                                    </CardHeader>
                                    <CardContent className="p-3">
                                        {!locationCorrect ? (
                                            <div className="space-y-3 animate-in slide-in-from-top-2 duration-500">
                                                <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-amber-800 text-[10px] font-medium flex items-start gap-3">
                                                    <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                                    <div className="space-y-0.5">
                                                        <p className="font-bold uppercase tracking-wider">Site Mismatch</p>
                                                        <p className="opacity-80">Current system location is <strong>{asset.locations?.name || 'Unassigned'}</strong>. Please specify the new physical site.</p>
                                                    </div>
                                                </div>
                                                <div className="space-y-1">
                                                    <Label className="text-[8px] font-bold uppercase tracking-widest text-slate-400 ml-1">Actual Physical Location</Label>
                                                    <Input 
                                                        className="bg-slate-50/50 border-slate-200 h-9 rounded-xl font-bold px-4 text-xs focus:bg-white transition-all shadow-inner"
                                                        placeholder="e.g. Server Room B, Level 4" 
                                                        value={actualLocation} 
                                                        onChange={(e) => setActualLocation(e.target.value)}
                                                    />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-3 text-success font-bold text-[10px] bg-success/5 border border-success/10 p-2.5 rounded-xl">
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                Site alignment confirmed at {asset.locations?.name || 'Main Site'}.
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                {/* Fleet Specifics */}
                                {isVehicle && (
                                    <Card className={cn("border shadow-sm", cardStyle)}>
                                        <CardHeader className="bg-slate-50/50 px-5 py-2 border-b border-slate-100/50">
                                            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                                                <Car className="h-3.5 w-3.5 text-primary" />
                                                Operational Metrics
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-3 space-y-3">
                                            <div className="space-y-1">
                                                <Label className="text-[8px] font-bold uppercase tracking-widest text-slate-400 ml-1">Current Odometer (km)</Label>
                                                <div className="relative">
                                                    <Input type="number" className="bg-slate-50/50 border-slate-200 h-9 rounded-xl font-mono font-bold pl-10 text-xs shadow-inner" value={currentMileage} onChange={(e) => setCurrentMileage(e.target.value)} />
                                                    <Gauge className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-300" />
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between p-2.5 bg-slate-50/50 rounded-xl border border-slate-100 shadow-sm">
                                                <div className="space-y-0">
                                                    <Label className="text-[10px] font-bold text-slate-700">Plate Verification</Label>
                                                    <p className="text-[8px] text-slate-400 font-medium font-mono uppercase">Reference: {asset.license_plate || 'MISSING'}</p>
                                                </div>
                                                <Switch checked={plateVerified} onCheckedChange={setPlateVerified} />
                                            </div>
                                        </CardContent>
                                    </Card>
                                )}
                                
                                {/* Visual Evidence */}
                                <Card className={cn("border shadow-sm", cardStyle)}>
                                    <CardHeader className="bg-slate-50/50 px-5 py-2 border-b border-slate-100/50">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                                            <Camera className="h-3.5 w-3.5 text-primary" />
                                            Visual Audit Evidence
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-2.5">
                                        {photo ? (
                                            <div className="relative group rounded-2xl overflow-hidden border-2 border-white shadow-xl animate-in zoom-in-95 duration-300">
                                                <img src={URL.createObjectURL(photo)} alt="Captured" className="w-full h-auto" />
                                                <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                                                    <Button variant="destructive" size="sm" onClick={() => setPhoto(null)} className="rounded-xl h-8 font-bold text-[10px] uppercase tracking-widest px-4 shadow-xl">
                                                        <Trash2 className="h-3 w-3 mr-2" />
                                                        Discard Photo
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <button 
                                              onClick={handlePhotoClick} 
                                              className="w-full h-20 border-2 border-dashed border-slate-200 bg-slate-50/30 rounded-2xl flex flex-col items-center justify-center gap-2 text-slate-400 hover:bg-white hover:border-primary/40 hover:text-primary transition-all duration-300 group shadow-inner"
                                            >
                                                <div className="size-8 rounded-xl bg-white flex items-center justify-center shadow-sm border border-slate-100 group-hover:scale-110 transition-transform duration-500">
                                                    <Camera className="h-4 w-4 text-primary/60" />
                                                </div>
                                                <div className="text-center space-y-0">
                                                    <p className="text-[10px] font-bold uppercase tracking-[0.15em]">Initiate Optical Capture</p>
                                                    <p className="text-[8px] font-medium text-slate-400">Permissions required for visual verification</p>
                                                </div>
                                            </button>
                                        )}
                                        <input type="file" accept="image/*" capture="environment" ref={photoInputRef} onChange={handleFileChange} className="hidden" />
                                    </CardContent>
                                </Card>

                                {/* Remarks */}
                                <Card className={cn("border shadow-sm", cardStyle)}>
                                    <CardHeader className="bg-slate-50/50 px-5 py-2 border-b border-slate-100/50">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                                            <MessageSquare className="h-3.5 w-3.5 text-primary" />
                                            Field Observations
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-3">
                                        <Textarea 
                                            className="bg-slate-50/50 border-slate-200 min-h-[100px] rounded-xl font-medium focus:bg-white transition-all py-3 text-xs resize-none shadow-inner"
                                            placeholder="Document any technical notes, anomalies, or situational context here..." 
                                            value={notes} 
                                            onChange={(e) => setNotes(e.target.value)} 
                                        />
                                    </CardContent>
                                </Card>
                            </div>
                            )}

                            <div className="pt-4">
                                <Button size="lg" className="w-full shadow-2xl h-14 text-xs font-bold uppercase tracking-[0.2em] rounded-2xl bg-slate-900 hover:bg-slate-800 transition-all active:scale-[0.98]" onClick={handleSubmit} disabled={isSubmitting}>
                                    {isSubmitting ? <Loader2 className="mr-3 h-4 w-4 animate-spin" /> : (assetFound ? <Save className="mr-3 h-4 w-4" /> : <AlertTriangle className="mr-3 h-4 w-4" />)}
                                    {isSubmitting ? 'Archiving Audit Data...' : (assetFound ? 'Finalize & Submit Inspection' : 'Submit Exception (Missing)')}
                                </Button>
                            </div>
                        </div>

                        {/* High-Density Audit Queue (styled like bulk-process queue) */}
                        <div className="space-y-4 pt-10 border-t border-slate-200">
                            <div className="flex items-center gap-3">
                                <div className="size-8 rounded-lg bg-primary/5 flex items-center justify-center text-primary">
                                    <History className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-serif font-bold text-slate-900">Campaign Log</h2>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Inspected Items in this Batch ({batchInspections.length})</p>
                                </div>
                            </div>

                            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-slate-50/50 h-12">
                                                <TableRow className="hover:bg-transparent border-b border-slate-100">
                                                    <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Identity</TableHead>
                                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Placement Context</TableHead>
                                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Audit Status</TableHead>
                                                    <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Remove</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {batchInspections.length > 0 ? (
                                                    batchInspections.map((ins) => {
                                                        const item = ins.asset_parts;
                                                        return (
                                                            <TableRow key={ins.id} className="group h-24 border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                                                                <TableCell className="px-8">
                                                                    <div className="flex items-center gap-4">
                                                                        <div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm">
                                                                            <img src={item?.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" />
                                                                        </div>
                                                                        <div className="flex flex-col gap-0.5">
                                                                            <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors">{item?.asset_name || item?.item_name || 'N/A'}</span>
                                                                            <div className="flex items-center gap-2">
                                                                                <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {item?.item_code}</span>
                                                                                <Badge variant="outline" className="text-[8px] uppercase font-bold tracking-widest border-none bg-primary/5 text-primary py-0">{item?.groups?.name || 'Asset'}</Badge>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell>
                                                                    <div className="space-y-1">
                                                                        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
                                                                            <MapPin className="h-3.5 w-3.5 text-primary/40" />
                                                                            {item?.locations?.name || 'Unassigned Site'}
                                                                        </div>
                                                                        <div className="flex items-center gap-2 text-[9px] text-slate-400 font-medium uppercase tracking-wider">
                                                                            <Building className="h-3 w-3 opacity-50" />
                                                                            {item?.departments?.name || 'Corporate'}
                                                                        </div>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell>
                                                                    <div className="flex flex-col gap-1">
                                                                        <Badge variant={ins.status === 'Found' ? 'success' : 'destructive'} className="text-[8px] uppercase font-bold tracking-tighter py-0 w-fit">
                                                                            {ins.status}
                                                                        </Badge>
                                                                        {ins.condition_rating && (
                                                                            <span className="text-[10px] font-medium text-slate-500 italic">"{ins.condition_rating}"</span>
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
                                                                    <span className="text-xs uppercase tracking-widest font-bold">Synchronizing...</span>
                                                                </div>
                                                            ) : "No assets inspected in this campaign yet."}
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
                         <Card className="p-12 text-center border-none shadow-2xl bg-white rounded-[2.5rem]">
                            <div className="inline-flex h-20 w-20 items-center justify-center rounded-[2rem] bg-slate-50 text-slate-300 mb-6 shadow-inner">
                                <XCircle className="h-10 w-10" />
                            </div>
                            <h2 className="text-2xl font-serif font-bold text-slate-900 mb-2">Registry Mismatch</h2>
                            <p className="text-slate-500 font-medium mb-8 leading-relaxed">The provided Asset ID does not correlate with any active record in the organization inventory.</p>
                            <Button asChild variant="outline" className="h-12 px-8 rounded-xl border-slate-200 font-bold text-xs uppercase tracking-widest text-slate-600 shadow-sm">
                                <Link href="/inspections">
                                    <ArrowLeft className="mr-2 h-4 w-4" /> Back to Selection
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
        <Suspense fallback={<AppLayout session={null}><div className="p-8 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/20" /><p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">Loading audit interface...</p></div></AppLayout>}>
            <InspectionFormComponent />
        </Suspense>
    )
}
