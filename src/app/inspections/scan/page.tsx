'use client';

import { useEffect, useState, useRef, Suspense, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { ScanLine, ClipboardList, Search, ArrowRight, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { SparePart, AssetInspection } from '@/types';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

function ScannerComponent() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const sessionRef = useRef<AuthSession | null>(null);
  
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const codeReader = useRef(new BrowserMultiFormatReader());
  const controlsRef = useRef<IScannerControls | null>(null);

  const batchId = searchParams.get('batchId');
  const projectId = searchParams.get('projectId');

  const [projectAssets, setProjectAssets] = useState<SparePart[]>([]);
  const [inspections, setInspections] = useState<AssetInspection[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const getSession = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (currentSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = currentSession;
        setSession(currentSession);
      }
      if (!currentSession) router.push('/login');
    };
    getSession();
  }, [router]);

  useEffect(() => {
    const fetchData = async () => {
        if (!projectId || !batchId || !session) return;
        setLoading(true);
        try {
            const assetsRes = await supabase.from('asset_parts').select('*, locations(name)').eq('project_id', projectId);
            if (assetsRes.error) throw assetsRes.error;
            setProjectAssets(assetsRes.data || []);

            // Fetch inspections - handle table missing gracefully
            try {
                const { data: batchInspections, error: inspectionError } = await supabase
                    .from('asset_inspections')
                    .select('*')
                    .eq('batch_id', batchId);
                
                if (inspectionError && (inspectionError as any).code !== '42P01') throw inspectionError;
                setInspections(batchInspections || []);
            } catch (e) {
                console.warn('Inspections table error or missing:', e);
                setInspections([]);
            }
        } catch (error) {
            console.error('Error fetching tracking data:', JSON.stringify(error, null, 2));
            toast({ title: 'Error', description: 'Failed to load assets for inspection.', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };
    fetchData();
  }, [projectId, batchId, session, toast]);

  useEffect(() => {
    const startScanner = async () => {
        if (videoRef.current) {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
                setHasCameraPermission(true);
                const controls = await codeReader.current.decodeFromStream(stream, videoRef.current!, (result, err) => {
                    if (result) {
                        handleScanSuccess(result.getText());
                    }
                });
                controlsRef.current = controls;
            } catch (err) {
                console.error("Error accessing camera: ", err);
                setHasCameraPermission(false);
            }
        }
    };

    startScanner();

    return () => {
      if (controlsRef.current && typeof controlsRef.current.stop === 'function') {
        controlsRef.current.stop();
        controlsRef.current = null;
      }
    };
  }, []);
  
  const handleScanSuccess = async (scannedCode: string) => {
    const { data: foundAsset, error } = await supabase
        .from('asset_parts')
        .select('id')
        .or(`item_code.eq."${scannedCode}",serial_number.eq."${scannedCode}"`)
        .limit(1)
        .single();
    
    if (error || !foundAsset) {
        toast({ title: 'Asset Not Found', description: `No asset matches: ${scannedCode}`, variant: 'destructive' });
        return;
    }

    if (controlsRef.current) controlsRef.current.stop();
    router.push(`/inspections/asset/${foundAsset.id}?batchId=${batchId}&projectId=${projectId}`);
  };

  const inspectedIds = useMemo(() => new Set(inspections.map(i => i.asset_id)), [inspections]);
  const progressPercent = projectAssets.length > 0 ? (inspectedIds.size / projectAssets.length) * 100 : 0;

  const filteredAssets = useMemo(() => {
    return projectAssets.filter(asset => 
        (asset.asset_name || asset.item_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (asset.item_code || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (asset.serial_number || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [projectAssets, searchQuery]);

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 flex flex-col h-full space-y-6">
         <div className="flex flex-col space-y-2">
            <h1 className="text-2xl font-bold flex items-center gap-2">
                <ScanLine className="h-6 w-6 text-primary" />
                Mobile Inspection
            </h1>
            <Card className="bg-primary/5 border-primary/10">
                <CardContent className="py-4 flex flex-col space-y-3">
                    <div className="flex justify-between text-sm font-medium">
                        <span className="flex items-center gap-2">
                            <ClipboardList className="h-4 w-4" />
                            Inspection Progress
                        </span>
                        <span>{loading ? '...' : inspectedIds.size} / {loading ? '...' : projectAssets.length} Assets</span>
                    </div>
                    <Progress value={progressPercent} className="h-2" />
                </CardContent>
            </Card>
         </div>

         <Tabs defaultValue="list" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="list" className="gap-2">
                    <ClipboardList className="h-4 w-4" /> Asset List
                </TabsTrigger>
                <TabsTrigger value="scanner" className="gap-2">
                    <ScanLine className="h-4 w-4" /> Scanner
                </TabsTrigger>
            </TabsList>

            <TabsContent value="list" className="pt-4">
                <Card>
                    <CardHeader className="pb-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div><CardTitle>Project Asset List</CardTitle></div>
                            <div className="relative w-full sm:w-64">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input placeholder="Filter assets..." className="pl-8" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Asset Info</TableHead>
                                        <TableHead className="hidden md:table-cell">Location</TableHead>
                                        <TableHead className="text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {loading ? (
                                        <TableRow><TableCell colSpan={4} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto"/></TableCell></TableRow>
                                    ) : filteredAssets.length > 0 ? (
                                        filteredAssets.map(asset => {
                                            const isInspected = inspectedIds.has(asset.id);
                                            return (
                                                <TableRow key={asset.id} className={cn(isInspected && "bg-muted/30")}>
                                                    <TableCell>{isInspected ? <Badge variant="success">Done</Badge> : <Badge variant="outline">Pending</Badge>}</TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-col">
                                                            <span className="font-medium text-sm">{asset.asset_name || asset.item_name}</span>
                                                            <span className="text-xs text-muted-foreground font-mono">{asset.item_code}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="hidden md:table-cell text-sm">{asset.locations?.name || 'N/A'}</TableCell>
                                                    <TableCell className="text-right"><Button variant="ghost" size="sm" asChild><Link href={`/inspections/asset/${asset.id}?batchId=${batchId}&projectId=${projectId}`}>{isInspected ? 'Review' : 'Inspect'}<ArrowRight className="ml-2 h-3.5 w-3.5" /></Link></Button></TableCell>
                                                </TableRow>
                                            );
                                        })
                                    ) : (
                                        <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No assets found.</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </TabsContent>

            <TabsContent value="scanner" className="pt-4">
                <Card className="max-w-2xl mx-auto w-full">
                    <CardHeader>
                        <CardTitle>Scan Asset Barcode</CardTitle>
                        <CardDescription>Position the code within the frame.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="relative aspect-video w-full rounded-md overflow-hidden bg-black mt-2">
                            <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                            <div className="absolute inset-0 border-4 border-primary/40 rounded-md pointer-events-none" style={{
                                clipPath: 'polygon(0% 0%, 0% 25%, 5% 25%, 5% 5%, 25% 5%, 25% 0%, 75% 0%, 75% 5%, 95% 5%, 95% 25%, 100% 25%, 100% 75%, 95% 75%, 95% 95%, 75% 95%, 75% 100%, 25% 100%, 25% 95%, 5% 95%, 5% 75%, 0% 75%)'
                            }}></div>
                        </div>
                        {hasCameraPermission === false && (
                            <Alert variant="destructive" className="mt-4">
                                <AlertTitle>Camera Access Required</AlertTitle>
                                <AlertDescription>Please enable camera permissions.</AlertDescription>
                            </Alert>
                        )}
                    </CardContent>
                </Card>
            </TabsContent>
         </Tabs>
      </div>
    </AppLayout>
  );
}

export default function ScanInspectionPage() {
    return (<Suspense fallback={<div className="p-8 text-center">Loading scanner...</div>}><ScannerComponent /></Suspense>)
}
