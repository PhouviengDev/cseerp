
'use client';

import { useEffect, useState, useRef, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { ScanLine } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import jsQR from 'jsqr';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';

function ScannerComponent() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameIdRef = useRef<number>();

  const batchId = searchParams.get('batchId');
  const projectId = searchParams.get('projectId');
  
  useEffect(() => {
    const getSession = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) router.push('/login');
    };
    getSession();
  }, [router]);

  useEffect(() => {
    const startScan = async () => {
      if (streamRef.current) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        streamRef.current = stream;
        setHasCameraPermission(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing camera: ", err);
        setHasCameraPermission(false);
        toast({
            title: 'Camera Access Denied',
            description: 'Please enable camera permissions in your browser settings.',
            variant: 'destructive',
        });
      }
    };
    startScan();

    // Cleanup function
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
    };
  }, [toast]);

  useEffect(() => {
    const tick = () => {
        if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;
            const context = canvas.getContext('2d', { willReadFrequently: true });
            if (context) {
                canvas.height = video.videoHeight;
                canvas.width = video.videoWidth;
                context.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imageData.data, imageData.width, imageData.height, {
                    inversionAttempts: "dontInvert",
                });
                if (code) {
                    handleScanSuccess(code.data);
                    return; // Stop scanning
                }
            }
        }
        animationFrameIdRef.current = requestAnimationFrame(tick);
    };

    if (hasCameraPermission) {
        animationFrameIdRef.current = requestAnimationFrame(tick);
    }

    return () => {
        if (animationFrameIdRef.current) {
            cancelAnimationFrame(animationFrameIdRef.current);
        }
    };
  }, [hasCameraPermission]);
  
  const handleScanSuccess = async (scannedCode: string) => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (animationFrameIdRef.current) {
      cancelAnimationFrame(animationFrameIdRef.current);
    }
    
    // The scanned code could be an item_code or a serial_number
    const { data: foundAsset, error } = await supabase
        .from('asset_parts')
        .select('id, asset_name, item_name')
        .or(`item_code.eq.${scannedCode},serial_number.eq.${scannedCode}`)
        .limit(1)
        .single();
    
    if (error || !foundAsset) {
        toast({ title: 'Asset Not Found', description: `No asset found with code: ${scannedCode}`, variant: 'destructive' });
        // Maybe restart scanner? For now, just show toast.
        return;
    }

    toast({ title: 'Asset Found!', description: `Loading inspection for: ${foundAsset.asset_name || foundAsset.item_name}` });
    router.push(`/inspections/asset/${foundAsset.id}?batchId=${batchId}&projectId=${projectId}`);
  };

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
         <h1 className="text-2xl font-bold mb-4 flex items-center gap-2">
            <ScanLine className="h-6 w-6" />
            Scan Asset
        </h1>
        <Card className="max-w-2xl mx-auto">
             <CardHeader>
                <CardTitle>Scan Asset Barcode/QR Code</CardTitle>
                <CardDescription>Point your camera at a code to begin inspection.</CardDescription>
            </CardHeader>
            <CardContent>
                 <div className="relative aspect-video w-full rounded-md overflow-hidden bg-muted mt-4">
                    <video ref={videoRef} className="w-full h-full object-cover" autoPlay muted playsInline />
                    <canvas ref={canvasRef} className="hidden"/>
                    <div className="absolute inset-0 border-4 border-primary/50 rounded-md pointer-events-none" style={{
                        clipPath: 'polygon(0% 0%, 0% 25%, 5% 25%, 5% 5%, 25% 5%, 25% 0%, 75% 0%, 75% 5%, 95% 5%, 95% 25%, 100% 25%, 100% 75%, 95% 75%, 95% 95%, 75% 95%, 75% 100%, 25% 100%, 25% 95%, 5% 95%, 5% 75%, 0% 75%)'
                    }}></div>
                </div>
                {hasCameraPermission === false && (
                    <Alert variant="destructive" className="mt-4">
                    <AlertTitle>Camera Access Required</AlertTitle>
                    <AlertDescription>
                        Please allow camera access in your browser settings to use this feature.
                    </AlertDescription>
                    </Alert>
                )}
            </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}

export default function ScanInspectionPage() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <ScannerComponent />
        </Suspense>
    )
}
