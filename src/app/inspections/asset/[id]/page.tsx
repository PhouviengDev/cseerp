
'use client';

import { useEffect, useState, Suspense, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowLeft, Car, MapPin, User, CheckCircle, Camera, Trash2, MessageSquare, ShieldCheck, XCircle, AlertTriangle, Barcode, Save, Loader2 } from 'lucide-react';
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

function InspectionFormComponent() {
    const [session, setSession] = useState<AuthSession | null>(null);
    const [loading, setLoading] = useState(true);
    const [asset, setAsset] = useState<SparePart | null>(null);
    const router = useRouter();
    const params = useParams();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const assetId = params.id as string;
    
    const batchId = searchParams.get('batchId');
    const projectId = searchParams.get('projectId');
    const batchName = "Annual Inspection 2026";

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

    useEffect(() => {
        const getSessionAndData = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            setSession(session);
            if (!session) {
                router.push('/login');
                return;
            }

            if (assetId) {
                const { data, error } = await supabase
                    .from('asset_parts')
                    .select('*, locations(name), groups(*, categories(*))')
                    .eq('id', assetId)
                    .single();
                
                if (error || !data) {
                    console.error('Error fetching asset:', error);
                    setAsset(null);
                } else {
                    setAsset(data as SparePart);
                    setCurrentMileage(data.mileage?.toString() || '');
                }
            }
            setLoading(false);
        };
        getSessionAndData();
    }, [router, assetId]);

    const handlePhotoClick = () => {
        photoInputRef.current?.click();
    }

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files && event.target.files[0]) {
            setPhoto(event.target.files[0]);
        }
    };

    const handleSubmit = async () => {
        if (!session) {
            toast({ title: "Error", description: "You must be logged in to submit an inspection.", variant: "destructive" });
            return;
        }

        if (!batchId || !projectId) {
            toast({ title: "Error", description: "Missing Inspection Batch or Project ID. Please restart the inspection from the menu.", variant: "destructive" });
            return;
        }

        setIsSubmitting(true);
        
        try {
            console.log('Starting inspection submission lifecycle...');
            let photoUrl = '';
            if (photo) {
                console.log('Uploading inspection photo...');
                const fileExt = photo.name.split('.').pop();
                const fileName = `${session.user.id}-${Date.now()}.${fileExt}`;
                const filePath = `inspections/${fileName}`;

                const { error: uploadError } = await supabase.storage
                    .from('images')
                    .upload(filePath, photo);

                if (uploadError) {
                    console.error('Photo upload failed:', uploadError);
                    throw new Error(`Photo upload failed: ${uploadError.message}`);
                }

                const { data: publicUrlData } = supabase.storage
                    .from('images')
                    .getPublicUrl(filePath);
                
                photoUrl = publicUrlData.publicUrl;
                console.log('Photo uploaded successfully:', photoUrl);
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

            console.log('Submitting payload to Supabase:', payload);

            const { error: insertError } = await supabase
                .from('asset_inspections')
                .insert(payload);

            if (insertError) {
                // Verbose diagnostic logging for the "Submission Failed" issue
                console.group('Supabase Insert Failure Diagnostics');
                console.error('Error Object (JSON):', JSON.stringify(insertError, null, 2));
                console.error('Error Message:', insertError.message);
                console.error('Error Code:', insertError.code);
                console.error('Error Details:', insertError.details);
                console.error('Error Hint:', insertError.hint);
                console.groupEnd();
                
                const detailedErrorMessage = insertError.message 
                    ? `${insertError.message} (${insertError.code || 'No Code'})`
                    : `Database error ${insertError.code || 'unknown'}. Please check the table structure or RLS policies.`;
                
                throw new Error(detailedErrorMessage);
            }

            console.log('Inspection saved successfully!');
            toast({ title: "Success", description: "Inspection record saved successfully." });
            router.push(`/inspections/scan?batchId=${batchId}&projectId=${projectId}`);
        } catch (error: any) {
            console.error('Submission catch block error:', error);
            toast({ 
                title: "Submission Failed", 
                description: error.message || "An unexpected error occurred during submission.",
                variant: "destructive" 
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const isVehicle = asset?.groups?.categories?.name === 'ພາຫະນະ' || asset?.groups?.categories?.name?.toLowerCase().includes('vehicle');

    if (loading) {
        return (
            <AppLayout session={session}>
                <div className="p-4 sm:p-8 space-y-4">
                    <Skeleton className="h-8 w-48" />
                    <Skeleton className="h-32 w-full" />
                    <Skeleton className="h-64 w-full" />
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout session={session}>
            <div className="flex flex-col h-full w-full overflow-y-auto">
                <div className="max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-6">
                    <div className="flex items-center gap-4">
                        <Button variant="outline" size="icon" asChild>
                            <Link href={`/inspections/scan?batchId=${batchId}&projectId=${projectId}`}>
                               <ArrowLeft className="h-4 w-4" />
                            </Link>
                        </Button>
                        <div>
                            <h1 className="text-2xl font-bold">Inspect Asset</h1>
                            <p className="text-sm text-muted-foreground">{batchName}</p>
                        </div>
                    </div>

                    {asset ? (
                        <>
                        <Card className="border shadow-sm">
                            <CardHeader className="pb-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <CardDescription className="bg-muted px-2 py-0.5 rounded-sm inline-flex items-center gap-2 w-fit font-mono">
                                        <Barcode className="h-3.5 w-3.5" />
                                        {asset.item_code}
                                    </CardDescription>
                                    <Badge variant="outline" className="font-mono">{asset.id.substring(0,8)}</Badge>
                                </div>
                                <CardTitle className="text-2xl mt-2">{asset.asset_name || asset.item_name}</CardTitle>
                            </CardHeader>
                            <CardContent className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground pt-0">
                                 <div className="flex items-center gap-1.5"><MapPin className="h-4 w-4"/><span>{asset.locations?.name || 'N/A'}</span></div>
                                 <div className="flex items-center gap-1.5"><User className="h-4 w-4"/><span>{asset.owner || 'N/A'}</span></div>
                                 {isVehicle && <Badge variant="outline" className="font-normal bg-amber-100 border-amber-200 text-amber-800"><Car className="h-4 w-4 mr-1.5"/>Vehicle</Badge>}
                            </CardContent>
                        </Card>

                        <div className="space-y-4">
                            <Card className="border shadow-sm overflow-hidden">
                                <CardHeader className="flex flex-row items-center justify-between py-4 bg-muted/30">
                                    <div className="flex items-center gap-3">
                                         <div className={cn(
                                             "flex h-8 w-8 items-center justify-center rounded-full border",
                                             assetFound ? "border-green-200 bg-green-50 text-green-600" : "border-destructive/20 bg-destructive/10 text-destructive"
                                         )}>
                                             {assetFound ? <CheckCircle className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
                                         </div>
                                        <CardTitle className="text-base font-medium">Asset Found</CardTitle>
                                    </div>
                                    <Switch checked={assetFound} onCheckedChange={setAssetFound} />
                                </CardHeader>
                                {!assetFound && (
                                    <CardContent className="p-4">
                                        <Alert variant="destructive">
                                            <AlertTriangle className="h-4 w-4" />
                                            <AlertTitle className="font-bold">Missing Asset Warning</AlertTitle>
                                            <AlertDescription>
                                                This asset will be flagged as MISSING. This status update will be logged for review.
                                            </AlertDescription>
                                        </Alert>
                                    </CardContent>
                                )}
                            </Card>

                            {assetFound && (
                              <>
                                <Card className="border shadow-sm">
                                    <CardHeader className="py-4">
                                        <div className="flex items-center gap-3">
                                            <ShieldCheck className="h-5 w-5 text-slate-400" />
                                            <CardTitle className="text-base font-medium">Condition Assessment</CardTitle>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-6 pt-0">
                                        <div className="space-y-2">
                                            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Detailed Status</Label>
                                            <Select value={condition} onValueChange={setCondition}>
                                                <SelectTrigger className="bg-muted/50 h-12">
                                                    <SelectValue placeholder="Select condition description" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="Excellent">Excellent — Like new</SelectItem>
                                                    <SelectItem value="Good">Good — Minor wear</SelectItem>
                                                    <SelectItem value="Fair">Fair — Functional but aged</SelectItem>
                                                    <SelectItem value="Poor">Poor — Needs repair</SelectItem>
                                                    <SelectItem value="Critical">Critical — Not usable</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        
                                        <div className="space-y-2">
                                            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Condition Rating</Label>
                                            <RadioGroup value={conditionRating} onValueChange={setConditionRating} className="flex flex-wrap gap-2">
                                                {['Excellent', 'Good', 'Fair', 'Poor', 'Critical'].map(rating => (
                                                    <div key={rating}>
                                                        <RadioGroupItem value={rating} id={`rating-${rating}`} className="sr-only" />
                                                        <Label htmlFor={`rating-${rating}`} className={cn(
                                                            "cursor-pointer rounded-full px-4 py-2 text-xs border transition-all block text-center",
                                                            conditionRating === rating
                                                                ? "text-white ring-2 ring-offset-1 ring-primary"
                                                                : "bg-background text-foreground",
                                                            rating === 'Excellent' && (conditionRating === rating ? 'bg-green-600 border-green-600' : 'bg-green-50 text-green-700 border-green-200'),
                                                            rating === 'Good' && (conditionRating === rating ? 'bg-green-500 border-green-500' : 'bg-green-50 text-green-700 border-green-200'),
                                                            rating === 'Fair' && (conditionRating === rating ? 'bg-yellow-500 border-yellow-500' : 'bg-yellow-50 text-yellow-700 border-yellow-200'),
                                                            rating === 'Poor' && (conditionRating === rating ? 'bg-orange-500 border-orange-500' : 'bg-orange-50 text-orange-700 border-orange-200'),
                                                            rating === 'Critical' && (conditionRating === rating ? 'bg-red-600 border-red-600' : 'bg-red-50 text-red-700 border-red-200'),
                                                        )}>
                                                            {rating}
                                                        </Label>
                                                    </div>
                                                ))}
                                            </RadioGroup>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="border shadow-sm">
                                    <CardHeader className="flex flex-row items-center justify-between py-4">
                                        <div className="flex items-center gap-3">
                                            <MapPin className={cn("h-5 w-5", locationCorrect ? "text-slate-400" : "text-amber-500")} />
                                            <CardTitle className="text-base font-medium">Location Verification</CardTitle>
                                        </div>
                                        <Switch checked={locationCorrect} onCheckedChange={setLocationCorrect} />
                                    </CardHeader>
                                    {!locationCorrect && (
                                        <CardContent className="space-y-4 pt-0">
                                            <div className="bg-amber-50 border border-amber-100 rounded-md p-3 text-amber-800 text-sm">
                                                <p className="font-bold">System Location: {asset.locations?.name || 'N/A'}</p>
                                                <p className="opacity-80">Please enter the current physical location.</p>
                                            </div>
                                            <Input 
                                                className="bg-muted/50 h-12"
                                                placeholder="Enter current location (e.g., Office 201)" 
                                                value={actualLocation} 
                                                onChange={(e) => setActualLocation(e.target.value)}
                                            />
                                        </CardContent>
                                    )}
                                </Card>

                                {isVehicle && (
                                    <Card className="border shadow-sm">
                                        <CardHeader className="py-4">
                                            <div className="flex items-center gap-3">
                                                <Car className="h-5 w-5 text-slate-400" />
                                                <CardTitle className="text-base font-medium">Vehicle Specifics</CardTitle>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="space-y-4 pt-0">
                                            <div className="space-y-2">
                                                <Label htmlFor="mileage" className="text-xs text-muted-foreground uppercase tracking-wider">Current Mileage (km)</Label>
                                                <Input id="mileage" className="bg-muted/50 h-12" value={currentMileage} onChange={(e) => setCurrentMileage(e.target.value)} />
                                            </div>
                                            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-md border">
                                                <Label htmlFor="plate-verified" className="text-sm">Plate Verified <span className="font-bold ml-1">({asset.license_plate || 'N/A'})</span></Label>
                                                <Switch id="plate-verified" checked={plateVerified} onCheckedChange={setPlateVerified} />
                                            </div>
                                        </CardContent>
                                    </Card>
                                )}
                                
                                <Card className="border shadow-sm">
                                    <CardHeader className="py-4">
                                        <div className="flex items-center gap-3">
                                            <Camera className="h-5 w-5 text-slate-400" />
                                            <CardTitle className="text-base font-medium">Inspection Photo</CardTitle>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="pt-0">
                                        {photo ? (
                                            <div className="relative group rounded-md overflow-hidden border">
                                                <img src={URL.createObjectURL(photo)} alt="Captured" className="w-full h-auto" />
                                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                    <Button variant="destructive" size="sm" onClick={() => setPhoto(null)}>
                                                        <Trash2 className="h-4 w-4 mr-2" />
                                                        Remove Photo
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <button onClick={handlePhotoClick} className="w-full border-2 border-dashed border-muted-foreground/20 rounded-lg flex flex-col items-center justify-center p-10 text-muted-foreground hover:bg-muted/50 hover:border-muted-foreground/40 transition-all group">
                                                <div className="bg-muted p-3 rounded-full mb-3 group-hover:bg-background transition-colors">
                                                    <Camera className="h-8 w-8" />
                                                </div>
                                                <span className="text-sm font-medium">Tap to capture photo</span>
                                            </button>
                                        )}
                                        <input type="file" accept="image/*" capture="environment" ref={photoInputRef} onChange={handleFileChange} className="hidden" />
                                    </CardContent>
                                </Card>

                                <Card className="border shadow-sm">
                                    <CardHeader className="py-4">
                                        <div className="flex items-center gap-3">
                                            <MessageSquare className="h-5 w-5 text-slate-400" />
                                            <CardTitle className="text-base font-medium">Inspector Notes</CardTitle>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="pt-0">
                                        <Textarea 
                                            className="bg-muted/50 min-h-[120px] resize-none"
                                            placeholder="Enter any additional observations or comments here..." 
                                            value={notes} 
                                            onChange={(e) => setNotes(e.target.value)} 
                                        />
                                    </CardContent>
                                </Card>
                              </>
                            )}
                        </div>

                        <div className="pt-6 pb-12">
                            {assetFound ? (
                                <Button size="lg" className="w-full shadow-lg h-14 text-base font-bold" onClick={handleSubmit} disabled={isSubmitting}>
                                    {isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
                                    {isSubmitting ? 'Saving...' : 'Submit Inspection'}
                                </Button>
                            ) : (
                                <Button size="lg" variant="destructive" className="w-full shadow-lg h-14 text-base font-bold" onClick={handleSubmit} disabled={isSubmitting}>
                                    {isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <AlertTriangle className="mr-2 h-5 w-5" />}
                                    {isSubmitting ? 'Flagging...' : 'Flag as Missing'}
                                </Button>
                            )}
                        </div>
                        </>
                     ) : (
                         <Card className="p-8 text-center border-dashed">
                            <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground mb-4">
                                <XCircle className="h-8 w-8" />
                            </div>
                            <h2 className="text-2xl font-bold mb-2">Asset Not Found</h2>
                            <p className="text-muted-foreground mb-6">The scanned ID did not match any assets in the database.</p>
                            <Button asChild variant="outline" className="h-12 px-8">
                                <Link href="/inspections">
                                    <ArrowLeft className="mr-2 h-4 w-4" /> Back to Selection
                                </Link>
                            </Button>
                        </Card>
                     )}
                </div>
            </div>
        </AppLayout>
    );
}

export default function AssetInspectionPage() {
    return (
        <Suspense fallback={<AppLayout session={null}><div className="p-8 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto" /><p className="mt-2 text-muted-foreground">Loading inspection form...</p></div></AppLayout>}>
            <InspectionFormComponent />
        </Suspense>
    )
}
