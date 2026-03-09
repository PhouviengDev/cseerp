
'use client';

import { useEffect, useState, Suspense, useRef, useMemo, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { 
  ArrowLeft, 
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
  Package,
  Layers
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

function BulkInspectionContent() {
    const [session, setSession] = useState<AuthSession | null>(null);
    const [loading, setLoading] = useState(true);
    const [matchedAssets, setMatchedAssets] = useState<SparePart[]>([]);
    const [batchInspections, setBatchInspections] = useState<any[]>([]);
    const [isFetchingQueue, setIsFetchingQueue] = useState(false);
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    
    const codesStr = searchParams.get('codes');
    const batchId = searchParams.get('batchId');
    const projectId = searchParams.get('projectId');

    const codes = useMemo(() => codesStr ? codesStr.split(',') : [], [codesStr]);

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

            if (codes.length > 0 && projectId) {
                const { data: assetsData, error: assetsError } = await supabase
                    .from('asset_parts')
                    .select('*, locations(name), groups(*, categories(*))')
                    .eq('project_id', projectId)
                    .or(`item_code.in.(${codes.join(',')}),serial_number.in.(${codes.join(',')})`);
                
                if (assetsError) {
                    console.error('Error fetching assets:', assetsError);
                    setMatchedAssets([]);
                } else {
                    setMatchedAssets(assetsData as any[] || []);
                }
            }
            
            if (batchId) {
                fetchBatchQueue();
            }
            
            setLoading(false);
        };
        getSessionAndData();
    }, [router, codes, batchId, projectId, fetchBatchQueue]);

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

        if (!batchId || !projectId || matchedAssets.length === 0) {
            toast({ title: "Error", description: "Incomplete selection or batch scope.", variant: "destructive" });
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
                    .from('images')
                    .getPublicUrl(filePath);
                
                photoUrl = publicUrlData.publicUrl;
            }

            const inspectionRecords = matchedAssets.map(asset => ({
                asset_id: asset.id,
                batch_id: batchId,
                project_id: projectId,
                status: assetFound ? 'Found' : 'Missing',
                condition: assetFound ? (condition || null) : null,
                condition_rating: assetFound ? (conditionRating || null) : null,
                location_correct: locationCorrect,
                actual_location: locationCorrect ? (asset.locations?.name || null) : (actualLocation || null),
                notes: notes?.trim() || null,
                photo_url: photoUrl || null,
                user_id: session.user.id,
                inspector_email: session.user.email || null
            }));

            const { error: insertError } = await supabase
                .from('asset_inspections')
                .insert(inspectionRecords);

            if (insertError) {
                toast({ title: "Submission Failed", description: insertError.message, variant: "destructive" });
                setIsSubmitting(false);
                return;
            }

            toast({ title: "Batch Finalized", description: `Successfully recorded ${matchedAssets.length} inspections.` });
            router.push(`/inspections?batchId=${batchId}&projectId=${projectId}`);
        } catch (error: any) {
            toast({ title: "Error", description: error.message || "Unexpected submission error.", variant: "destructive" });
            setIsSubmitting(false);
        }
    };

    const cardStyle = "transition-all duration-200 border-l-4 border-l-slate-200 focus-within:border-l-primary focus-within:shadow-md rounded-2xl overflow-hidden";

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

    return (
        <AppLayout session={session}>
            <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
                <div className="space-y-4">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
                        <Link href="/inspections" className="hover:text-primary transition-colors">Inspections</Link>
                        <ChevronRight className="h-3 w-3" />
                        <Link href={`/inspections?batchId=${batchId}&projectId=${projectId}`} className="hover:text-primary transition-colors">Audit Register</Link>
                        <ChevronRight className="h-3 w-3" />
                        <span className="text-primary">Bulk Inspection</span>
                    </div>
                    
                    <div className="flex items-center gap-4">
                        <Button variant="outline" size="icon" className="bg-white rounded-xl h-10 w-10 shadow-sm border-slate-200" asChild>
                            <Link href={`/inspections?batchId=${batchId}&projectId=${projectId}`}>
                               <ArrowLeft className="h-4 w-4" />
                            </Link>
                        </Button>
                        <div>
                            <h1 className="text-2xl font-serif font-bold text-slate-900 tracking-tight">Inspect Scanned Batch</h1>
                            <p className="text-slate-500 text-xs font-medium">{activeBatchName}</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start pb-12">
                    {/* Left: Bulk Form */}
                    <div className="xl:col-span-1 space-y-5">
                        <Card className={cn("border shadow-sm", cardStyle)}>
                            <CardHeader className="bg-slate-50/50 px-5 py-3 border-b border-slate-100/50 flex flex-row items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className={cn(
                                        "flex h-7 w-7 items-center justify-center rounded-lg border shadow-sm",
                                        assetFound ? "border-success/20 bg-success/5 text-success" : "border-destructive/20 bg-destructive/10 text-destructive"
                                    )}>
                                        {assetFound ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                                    </div>
                                    <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Batch Verification</CardTitle>
                                </div>
                                <Switch checked={assetFound} onCheckedChange={setAssetFound} />
                            </CardHeader>
                            {!assetFound && (
                                <CardContent className="p-3">
                                    <Alert variant="destructive" className="rounded-xl border-none shadow-lg bg-destructive/5 text-destructive">
                                        <AlertTriangle className="h-3 w-3" />
                                        <AlertTitle className="font-bold uppercase text-[10px]">Critical Exception</AlertTitle>
                                        <AlertDescription className="text-[10px] font-medium opacity-80 mt-1">
                                            Applying MISSING to the entire batch will flag all matched items for administrative review.
                                        </AlertDescription>
                                    </Alert>
                                </CardContent>
                            )}
                        </Card>

                        {assetFound && (
                            <div className="space-y-5 animate-in fade-in duration-500">
                                <Card className={cn("border shadow-sm", cardStyle)}>
                                    <CardHeader className="bg-slate-50/50 px-5 py-2 border-b border-slate-100/50">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                                            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                                            Condition Assessment (All)
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-3 space-y-4">
                                        <div className="space-y-1">
                                            <Label className="text-[8px] font-bold uppercase tracking-widest text-slate-400 ml-1">Condition Class</Label>
                                            <Select value={condition} onValueChange={setCondition}>
                                                <SelectTrigger className="h-9 rounded-xl font-bold px-4 text-xs">
                                                    <SelectValue placeholder="Categorize equipment health" />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl border-none shadow-2xl">
                                                    <SelectItem value="Excellent" className="text-xs">Excellent — Mint</SelectItem>
                                                    <SelectItem value="Good" className="text-xs">Good — Normal wear</SelectItem>
                                                    <SelectItem value="Fair" className="text-xs">Fair — Aged functional</SelectItem>
                                                    <SelectItem value="Poor" className="text-xs">Poor — Needs service</SelectItem>
                                                    <SelectItem value="Critical" className="text-xs">Critical — Malfunctioning</SelectItem>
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
                                                            "cursor-pointer rounded-xl px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest border transition-all block text-center",
                                                            conditionRating === rating ? "bg-primary text-white border-primary shadow-lg scale-105" : "bg-white text-slate-500 border-slate-100 hover:border-slate-300"
                                                        )}>
                                                            {rating}
                                                        </Label>
                                                    </div>
                                                ))}
                                            </RadioGroup>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className={cn("border shadow-sm", cardStyle)}>
                                    <CardHeader className="bg-slate-50/50 px-5 py-2 border-b border-slate-100/50 flex flex-row items-center justify-between">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                                            <MapPin className="h-3.5 w-3.5 text-primary" />
                                            Location Correct
                                        </CardTitle>
                                        <Switch checked={locationCorrect} onCheckedChange={setLocationCorrect} />
                                    </CardHeader>
                                    <CardContent className="p-3">
                                        {!locationCorrect && (
                                            <div className="space-y-2 animate-in slide-in-from-top-2">
                                                <Label className="text-[8px] font-bold uppercase tracking-widest text-slate-400 ml-1">Actual Shared Site</Label>
                                                <Input 
                                                    className="h-9 rounded-xl font-bold px-4 text-xs shadow-inner"
                                                    placeholder="Specify new physical site..." 
                                                    value={actualLocation} 
                                                    onChange={(e) => setActualLocation(e.target.value)}
                                                />
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                <Card className={cn("border shadow-sm", cardStyle)}>
                                    <CardHeader className="bg-slate-50/50 px-5 py-2 border-b border-slate-100/50">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                                            <Camera className="h-3.5 w-3.5 text-primary" />
                                            Visual Batch Proof
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-2.5">
                                        {photo ? (
                                            <div className="relative group rounded-2xl overflow-hidden border-2 border-white shadow-xl">
                                                <img src={URL.createObjectURL(photo)} alt="Captured" className="w-full h-auto" />
                                                <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                    <Button variant="destructive" size="sm" onClick={() => setPhoto(null)} className="rounded-xl h-8 font-bold text-[10px] uppercase">Discard</Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <button onClick={handlePhotoClick} className="w-full h-20 border-2 border-dashed border-slate-200 bg-slate-50/30 rounded-2xl flex flex-col items-center justify-center gap-1 text-slate-400 hover:bg-white hover:text-primary transition-all">
                                                <Camera className="h-4 w-4" />
                                                <p className="text-[9px] font-bold uppercase">Attach Photo</p>
                                            </button>
                                        )}
                                        <input type="file" accept="image/*" ref={photoInputRef} onChange={handleFileChange} className="hidden" />
                                    </CardContent>
                                </Card>

                                <Card className={cn("border shadow-sm", cardStyle)}>
                                    <CardHeader className="bg-slate-50/50 px-5 py-2 border-b border-slate-100/50">
                                        <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                                            <MessageSquare className="h-3.5 w-3.5 text-primary" />
                                            Common Observations
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-3">
                                        <Textarea 
                                            className="min-h-[80px] rounded-xl font-medium focus:bg-white transition-all py-3 text-xs resize-none shadow-inner"
                                            placeholder="Document any shared technical notes..." 
                                            value={notes} 
                                            onChange={(e) => setNotes(e.target.value)} 
                                        />
                                    </CardContent>
                                </Card>
                            </div>
                        )}

                        <Button size="lg" className="w-full shadow-2xl h-14 text-xs font-bold uppercase tracking-[0.2em] rounded-2xl bg-slate-900 hover:bg-slate-800" onClick={handleSubmit} disabled={isSubmitting}>
                            {isSubmitting ? <Loader2 className="mr-3 h-4 w-4 animate-spin" /> : <Save className="mr-3 h-4 w-4" />}
                            {isSubmitting ? 'Archiving...' : `Submit ${matchedAssets.length} Inspections`}
                        </Button>
                    </div>

                    {/* Right: Asset Queues */}
                    <div className="xl:col-span-2 space-y-8">
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shadow-inner"><Package className="h-4 w-4" /></div>
                                <div><h2 className="text-lg font-serif font-bold text-slate-900">Matched Assets</h2><p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Items captured in the current scan</p></div>
                            </div>
                            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                                <CardContent className="p-0">
                                    <Table>
                                        <TableHeader className="bg-slate-50/50 h-12">
                                            <TableRow className="hover:bg-transparent border-b">
                                                <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Identity</TableHead>
                                                <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Current Site</TableHead>
                                                <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Remove</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {matchedAssets.length > 0 ? matchedAssets.map((asset) => (
                                                <TableRow key={asset.id} className="group h-24 border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                                                    <TableCell className="px-8">
                                                        <div className="flex items-center gap-4">
                                                            <div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm transition-transform group-hover:scale-105">
                                                                <img src={asset.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" />
                                                            </div>
                                                            <div className="flex flex-col gap-0.5">
                                                                <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors">{asset.asset_name || asset.item_name}</span>
                                                                <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {asset.item_code}</span>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="space-y-1">
                                                            <div className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
                                                                <MapPin className="h-3.5 w-3.5 text-primary/40" /> {asset.locations?.name || 'Unassigned'}
                                                            </div>
                                                            <div className="flex items-center gap-2 text-[9px] text-slate-400 font-medium uppercase tracking-wider">
                                                                <Building className="h-3 w-3 opacity-50" /> {asset.departments?.name || 'N/A'}
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right pr-10">
                                                        <Button variant="ghost" size="icon" onClick={() => setMatchedAssets(prev => prev.filter(a => a.id !== asset.id))} className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/5"><Trash2 className="h-4 w-4" /></Button>
                                                    </TableCell>
                                                </TableRow>
                                            )) : (
                                                <TableRow><TableCell colSpan={3} className="h-48 text-center text-slate-300 italic font-medium">No matched assets in queue.</TableCell></TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="size-8 rounded-lg bg-success/10 text-success flex items-center justify-center shadow-inner"><History className="h-4 w-4" /></div>
                                <div><h2 className="text-lg font-serif font-bold text-slate-900">Campaign History</h2><p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Recently audited assets</p></div>
                            </div>
                            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                                <CardContent className="p-0">
                                    <Table>
                                        <TableHeader className="bg-slate-50/50 h-12">
                                            <TableRow className="hover:bg-transparent border-b">
                                                <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Identity</TableHead>
                                                <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Audit Status</TableHead>
                                                <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Action</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {batchInspections.length > 0 ? batchInspections.map((ins) => (
                                                <TableRow key={ins.id} className="group h-20 border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                                                    <TableCell className="px-8 font-bold text-slate-900 text-sm">{ins.asset_parts?.asset_name || ins.asset_parts?.item_name}</TableCell>
                                                    <TableCell>
                                                        <Badge variant={ins.status === 'Found' ? 'success' : 'destructive'} className="text-[8px] uppercase font-bold py-0">{ins.status}</Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right pr-10">
                                                        <Button variant="ghost" size="icon" onClick={() => handleResetInspection(ins.id)} className="h-8 w-8 text-destructive hover:bg-destructive/5"><RotateCcw className="h-3.5 w-3.5" /></Button>
                                                    </TableCell>
                                                </TableRow>
                                            )) : (
                                                <TableRow><TableCell colSpan={3} className="h-32 text-center text-slate-300 italic font-medium">No history in this session.</TableCell></TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}

export default function BulkInspectionPage() {
    return (
        <Suspense fallback={<AppLayout session={null}><div className="p-8 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/20" /></div></AppLayout>}>
            <BulkInspectionContent />
        </Suspense>
    )
}
