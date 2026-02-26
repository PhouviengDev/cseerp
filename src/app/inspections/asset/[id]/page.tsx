'use client';

import { useEffect, useState, Suspense, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowLeft, Car, MapPin, User, CheckCircle, Camera, Trash2, MessageSquare, ShieldCheck, XCircle, AlertTriangle, ChevronRight, Check, Barcode, Save } from 'lucide-react';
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
    const batchName = "Annual Inspection 2026"; // Hardcoded from OCR for now

    // Form state
    const [assetFound, setAssetFound] = useState(true);
    const [condition, setCondition] = useState<string | undefined>("Good");
    const [conditionRating, setConditionRating] = useState<string | undefined>("Good");
    const [locationCorrect, setLocationCorrect] = useState(true);
    const [actualLocation, setActualLocation] = useState('');
    const [currentMileage, setCurrentMileage] = useState<string>('45200');
    const [plateVerified, setPlateVerified] = useState(true);
    const [photo, setPhoto] = useState<File | null>(null);
    const [notes, setNotes] = useState('');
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

    const isVehicle = asset?.groups?.categories?.name === 'ພາຫະນະ';

    if (loading || !session) {
        return (
            <AppLayout session={session}>
                <div className="p-8"><Skeleton className="h-screen w-full" /></div>
            </AppLayout>
        );
    }

    return (
        <div className="bg-slate-50 min-h-screen">
            <header className="bg-[#1D2344] text-white p-4 sticky top-0 z-40">
                <div className="max-w-6xl mx-auto flex items-center gap-4">
                    <Button variant="ghost" size="icon" className="hover:bg-white/10" asChild>
                        <Link href={`/inspections/scan?batchId=${batchId}&projectId=${projectId}`}>
                           <ArrowLeft />
                        </Link>
                    </Button>
                    <div>
                        <h1 className="text-xl font-bold">Inspect Asset</h1>
                        <p className="text-sm opacity-80">{batchName}</p>
                    </div>
                </div>
            </header>

            <main className="p-4 sm:p-6 max-w-6xl mx-auto space-y-4 pb-20">
                 {asset ? (
                    <>
                    <Card className="border-none shadow-sm">
                        <CardHeader className="pb-4">
                            <CardDescription className="bg-slate-100 px-2 py-0.5 rounded-sm inline-flex items-center gap-2 w-fit font-mono">
                                <Barcode className="h-3.5 w-3.5" />
                                {asset.item_code}
                            </CardDescription>
                            <CardTitle className="text-2xl mt-2">{asset.asset_name || asset.item_name}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex items-center gap-6 text-sm text-muted-foreground pt-0">
                             <div className="flex items-center gap-1.5"><MapPin className="h-4 w-4"/><span>{asset.locations?.name || 'N/A'}</span></div>
                             <div className="flex items-center gap-1.5"><User className="h-4 w-4"/><span>{asset.owner || 'N/A'}</span></div>
                             {isVehicle && <Badge variant="outline" className="font-normal bg-amber-100 border-amber-200 text-amber-800"><Car className="h-4 w-4 mr-1.5"/>Vehicle</Badge>}
                        </CardContent>
                    </Card>

                    <div className="space-y-4">
                        <Card className="border-none shadow-sm">
                            <CardHeader className="flex flex-row items-center justify-between py-3">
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
                                <CardContent className="pt-0 pb-4">
                                    <Alert variant="destructive" className="bg-red-50 border-red-100 text-red-900">
                                        <AlertTriangle className="h-4 w-4 text-red-600" />
                                        <AlertTitle className="font-bold">Asset will be flagged as MISSING</AlertTitle>
                                        <AlertDescription>
                                            This requires supervisor review and will update the system status.
                                        </AlertDescription>
                                    </Alert>
                                </CardContent>
                            )}
                        </Card>

                        {assetFound && (
                          <>
                            <Card className="border-none shadow-sm">
                                <CardHeader className="py-3">
                                    <div className="flex items-center gap-3">
                                        <ShieldCheck className="h-5 w-5 text-slate-400" />
                                        <CardTitle className="text-base font-medium">Condition</CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4 pt-0">
                                    <Select value={condition} onValueChange={setCondition}>
                                        <SelectTrigger className="bg-slate-50 border-slate-200 h-12">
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
                                    <RadioGroup value={conditionRating} onValueChange={setConditionRating} className="flex flex-wrap gap-2">
                                        {['Excellent', 'Good', 'Fair', 'Poor', 'Critical'].map(rating => (
                                            <div key={rating}>
                                                <RadioGroupItem value={rating} id={`rating-${rating}`} className="sr-only" />
                                                <Label htmlFor={`rating-${rating}`} className={cn(
                                                    "cursor-pointer rounded-full px-4 py-1.5 text-xs border transition-all",
                                                    conditionRating === rating
                                                        ? "text-white ring-2 ring-offset-1 ring-slate-300"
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
                                </CardContent>
                            </Card>

                            <Card className="border-none shadow-sm">
                                <CardHeader className="flex flex-row items-center justify-between py-3">
                                    <div className="flex items-center gap-3">
                                        <MapPin className={cn("h-5 w-5", locationCorrect ? "text-slate-400" : "text-amber-500")} />
                                        <CardTitle className="text-base font-medium">Location Correct</CardTitle>
                                    </div>
                                    <Switch checked={locationCorrect} onCheckedChange={setLocationCorrect} />
                                </CardHeader>
                                {!locationCorrect && (
                                    <CardContent className="space-y-4 pt-0">
                                        <div className="bg-amber-50 border border-amber-100 rounded-md p-3 text-amber-800 text-sm">
                                            <p className="font-bold">System Location: {asset.locations?.name || 'N/A'}</p>
                                            <p className="opacity-80">Enter actual location below</p>
                                        </div>
                                        <Input 
                                            className="bg-slate-50 border-slate-200 h-12"
                                            placeholder="Actual location (e.g., Site-B)" 
                                            value={actualLocation} 
                                            onChange={(e) => setActualLocation(e.target.value)}
                                        />
                                    </CardContent>
                                )}
                            </Card>

                            {isVehicle && (
                                <Card className="border-none shadow-sm">
                                    <CardHeader className="py-3">
                                        <div className="flex items-center gap-3">
                                            <Car className="h-5 w-5 text-slate-400" />
                                            <CardTitle className="text-base font-medium">Vehicle Details</CardTitle>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4 pt-0">
                                        <div className="space-y-2">
                                            <Label htmlFor="mileage" className="text-xs text-muted-foreground uppercase tracking-wider">Current Mileage (km)</Label>
                                            <Input id="mileage" className="bg-slate-50 border-slate-200 h-12" value={currentMileage} onChange={(e) => setCurrentMileage(e.target.value)} />
                                        </div>
                                        <div className="flex items-center justify-between p-3 bg-slate-50 rounded-md border border-slate-100">
                                            <Label htmlFor="plate-verified" className="text-sm">Plate Verified <span className="font-bold ml-1">({asset.license_plate || 'N/A'})</span></Label>
                                            <Switch id="plate-verified" checked={plateVerified} onCheckedChange={setPlateVerified} />
                                        </div>
                                    </CardContent>
                                </Card>
                            )}
                            
                            <Card className="border-none shadow-sm">
                                <CardHeader className="py-3">
                                    <div className="flex items-center gap-3">
                                        <Camera className="h-5 w-5 text-slate-400" />
                                        <CardTitle className="text-base font-medium">Photo</CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="pt-0">
                                    {photo ? (
                                        <div className="relative group">
                                            <img src={URL.createObjectURL(photo)} alt="Captured" className="w-full h-auto rounded-md border border-slate-200" />
                                            <Button variant="destructive" size="icon" className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => setPhoto(null)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    ) : (
                                        <button onClick={handlePhotoClick} className="w-full border-2 border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center p-10 text-slate-400 hover:bg-slate-100 hover:border-slate-300 transition-all group">
                                            <div className="bg-slate-50 p-3 rounded-full mb-3 group-hover:bg-white transition-colors">
                                                <Camera className="h-8 w-8" />
                                            </div>
                                            <span className="text-sm font-medium">Tap to capture photo</span>
                                        </button>
                                    )}
                                    <input type="file" accept="image/*" capture="environment" ref={photoInputRef} onChange={handleFileChange} className="hidden" />
                                </CardContent>
                            </Card>

                            <Card className="border-none shadow-sm">
                                <CardHeader className="py-3">
                                    <div className="flex items-center gap-3">
                                        <MessageSquare className="h-5 w-5 text-slate-400" />
                                        <CardTitle className="text-base font-medium">Notes</CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="pt-0">
                                    <Textarea 
                                        className="bg-slate-50 border-slate-200 min-h-[100px] resize-none"
                                        placeholder="Additional observations..." 
                                        value={notes} 
                                        onChange={(e) => setNotes(e.target.value)} 
                                    />
                                </CardContent>
                            </Card>
                          </>
                        )}
                        
                    </div>
                     <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 backdrop-blur-md border-t border-slate-200 z-50">
                        <div className="max-w-6xl mx-auto">
                        {assetFound ? (
                            <Button size="lg" className="w-full bg-yellow-500 text-black hover:bg-yellow-600 font-bold text-base h-12">
                                <Save className="mr-2 h-5 w-5" />
                                Submit Inspection
                            </Button>
                        ) : (
                            <Button size="lg" className="w-full bg-amber-500 text-black hover:bg-amber-600 font-bold text-base h-12">
                                <AlertTriangle className="mr-2 h-5 w-5" />
                                Flag as Missing
                            </Button>
                        )}
                        </div>
                    </div>
                    </>
                 ) : (
                     <div className="p-8 text-center bg-white rounded-lg shadow-sm">
                        <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400 mb-4">
                            <XCircle className="h-8 w-8" />
                        </div>
                        <h2 className="text-2xl font-bold mb-2">Asset Not Found</h2>
                        <p className="text-muted-foreground mb-6">The asset you scanned could not be found in our database.</p>
                        <Button asChild variant="outline" className="h-12 px-8">
                            <Link href="/inspections">
                                <ArrowLeft className="mr-2 h-4 w-4" /> Back to Inspections
                            </Link>
                        </Button>
                    </div>
                 )}
            </main>
        </div>
    );
}

export default function AssetInspectionPage() {
    return (
        <Suspense fallback={<AppLayout session={null}><div>Loading...</div></AppLayout>}>
            <InspectionFormComponent />
        </Suspense>
    )
}
