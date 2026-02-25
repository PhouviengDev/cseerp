'use client';

import { useEffect, useState, Suspense, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowLeft, Car, MapPin, User, CheckCircle, Camera, Trash2, MessageSquare, ShieldCheck, XCircle, AlertTriangle } from 'lucide-react';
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
        <div className="bg-background">
            <header className="bg-[#1D2344] text-white p-4 sticky top-0 z-40">
                <div className="max-w-4xl mx-auto flex items-center gap-4">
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

            <main className="p-4 sm:p-6 max-w-4xl mx-auto space-y-4 pb-20">
                 {asset ? (
                    <>
                    <Card>
                        <CardHeader>
                            <CardDescription>{asset.item_code}</CardDescription>
                            <CardTitle>{asset.asset_name || asset.item_name}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex items-center gap-4 text-sm text-muted-foreground">
                             <div className="flex items-center gap-1.5"><MapPin className="h-4 w-4"/><span>{asset.locations?.name || 'N/A'}</span></div>
                             <div className="flex items-center gap-1.5"><User className="h-4 w-4"/><span>{asset.owner || 'N/A'}</span></div>
                             {isVehicle && <Badge variant="outline" className="font-normal bg-amber-100 border-amber-200 text-amber-800"><Car className="h-4 w-4 mr-1.5"/>Vehicle</Badge>}
                        </CardContent>
                    </Card>

                    <div className="space-y-4">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between">
                                <div className="flex items-center gap-3">
                                     {assetFound ? (
                                        <CheckCircle className="h-6 w-6 text-green-500" />
                                     ) : (
                                        <XCircle className="h-6 w-6 text-destructive" />
                                     )}
                                    <CardTitle className="text-base">Asset Found</CardTitle>
                                </div>
                                <Switch checked={assetFound} onCheckedChange={setAssetFound} />
                            </CardHeader>
                            {!assetFound && (
                                <CardContent>
                                    <Alert variant="destructive" className="bg-red-50 dark:bg-red-900/20">
                                        <AlertTriangle className="h-4 w-4" />
                                        <AlertTitle>Asset will be flagged as MISSING</AlertTitle>
                                        <AlertDescription>
                                            Requires supervisor review.
                                        </AlertDescription>
                                    </Alert>
                                </CardContent>
                            )}
                        </Card>

                        {assetFound && (
                          <>
                            <Card>
                                <CardHeader>
                                <div className="flex items-center gap-3">
                                        <ShieldCheck className="h-6 w-6 text-blue-500" />
                                        <CardTitle className="text-base">Condition</CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <Select value={condition} onValueChange={setCondition}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select condition description" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Excellent">Excellent - Like new</SelectItem>
                                            <SelectItem value="Good">Good - Minor wear</SelectItem>
                                            <SelectItem value="Fair">Fair - Functional but aged</SelectItem>
                                            <SelectItem value="Poor">Poor - Needs repair</SelectItem>
                                            <SelectItem value="Critical">Critical - Not usable</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <RadioGroup value={conditionRating} onValueChange={setConditionRating} className="flex flex-wrap gap-2">
                                        {['Excellent', 'Good', 'Fair', 'Poor', 'Critical'].map(rating => (
                                            <div key={rating}>
                                                <RadioGroupItem value={rating} id={`rating-${rating}`} className="sr-only" />
                                                <Label htmlFor={`rating-${rating}`} className={cn(
                                                    "cursor-pointer rounded-full px-3 py-1 text-sm border",
                                                    conditionRating === rating
                                                        ? "text-white"
                                                        : "bg-background text-foreground",
                                                    rating === 'Excellent' && (conditionRating === rating ? 'bg-green-600 border-green-600' : 'border-green-300'),
                                                    rating === 'Good' && (conditionRating === rating ? 'bg-green-500 border-green-500' : 'border-green-300'),
                                                    rating === 'Fair' && (conditionRating === rating ? 'bg-yellow-500 border-yellow-500' : 'border-yellow-300'),
                                                    rating === 'Poor' && (conditionRating === rating ? 'bg-orange-500 border-orange-500' : 'border-orange-300'),
                                                    rating === 'Critical' && (conditionRating === rating ? 'bg-red-600 border-red-600' : 'border-red-300'),
                                                )}>
                                                    {rating}
                                                </Label>
                                            </div>
                                        ))}
                                    </RadioGroup>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <MapPin className="h-6 w-6 text-purple-500" />
                                        <CardTitle className="text-base">Location Correct</CardTitle>
                                    </div>
                                    <Switch checked={locationCorrect} onCheckedChange={setLocationCorrect} />
                                </CardHeader>
                            </Card>

                            {isVehicle && (
                                <Card>
                                    <CardHeader>
                                        <div className="flex items-center gap-3">
                                            <Car className="h-6 w-6 text-indigo-500" />
                                            <CardTitle className="text-base">Vehicle Details</CardTitle>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div>
                                            <Label htmlFor="mileage">Current Mileage (km)</Label>
                                            <Input id="mileage" value={currentMileage} onChange={(e) => setCurrentMileage(e.target.value)} />
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <Label htmlFor="plate-verified">Plate Verified ({asset.license_plate || 'N/A'})</Label>
                                            <Switch id="plate-verified" checked={plateVerified} onCheckedChange={setPlateVerified} />
                                        </div>
                                    </CardContent>
                                </Card>
                            )}
                            
                            <Card>
                            <CardHeader>
                                    <div className="flex items-center gap-3">
                                        <Camera className="h-6 w-6 text-teal-500" />
                                        <CardTitle className="text-base">Photo</CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    {photo ? (
                                        <div className="relative group">
                                            <img src={URL.createObjectURL(photo)} alt="Captured" className="w-full h-auto rounded-md" />
                                            <Button variant="destructive" size="icon" className="absolute top-2 right-2 opacity-0 group-hover:opacity-100" onClick={() => setPhoto(null)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    ) : (
                                        <button onClick={handlePhotoClick} className="w-full border-2 border-dashed rounded-lg flex flex-col items-center justify-center p-8 text-muted-foreground hover:bg-muted/50 transition-colors">
                                            <Camera className="h-8 w-8 mb-2" />
                                            <span>Tap to capture photo</span>
                                        </button>
                                    )}
                                    <input type="file" accept="image/*" capture="environment" ref={photoInputRef} onChange={handleFileChange} className="hidden" />
                                </CardContent>
                            </Card>

                            <Card>
                            <CardHeader>
                                    <div className="flex items-center gap-3">
                                        <MessageSquare className="h-6 w-6 text-pink-500" />
                                        <CardTitle className="text-base">Notes</CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <Textarea placeholder="Additional observations..." value={notes} onChange={(e) => setNotes(e.target.value)} />
                                </CardContent>
                            </Card>
                          </>
                        )}
                        
                    </div>
                     <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur-sm border-t border-border">
                        <div className="max-w-4xl mx-auto">
                        {assetFound ? (
                            <Button size="lg" className="w-full bg-yellow-500 text-black hover:bg-yellow-600 font-bold text-base">Submit Inspection</Button>
                        ) : (
                            <Button size="lg" className="w-full bg-amber-500 text-black hover:bg-amber-600 font-bold text-base">
                                <AlertTriangle className="mr-2 h-4 w-4" />
                                Flag as Missing
                            </Button>
                        )}
                        </div>
                    </div>
                    </>
                 ) : (
                     <div className="p-8 text-center">
                        <h2 className="text-2xl font-bold mb-4">Asset Not Found</h2>
                        <p>The asset you scanned could not be found.</p>
                        <Button asChild className="mt-4">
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
