'use client';

import { useEffect, useState, useRef, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { ScanLine } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';

function ScannerComponent() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const codeReader = useRef(new BrowserMultiFormatReader());
  const controlsRef = useRef<IScannerControls | null>(null);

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
    if (videoRef.current) {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        .then(stream => {
          setHasCameraPermission(true);
          return codeReader.current.decodeFromStream(stream, videoRef.current!, (result, err) => {
            if (result) {
              handleScanSuccess(result.getText());
            }
            if (err && err.name !== 'NotFoundException') {
              console.error('Decode error:', err);
            }
          });
        })
        .then(controls => {
          controlsRef.current = controls;
        })
        .catch(err => {
          console.error("Error accessing camera: ", err);
          setHasCameraPermission(false);
          toast({
              title: 'Camera Access Denied',
              description: 'Please enable camera permissions in your browser settings.',
              variant: 'destructive',
          });
        });
    }

    return () => {
      if (controlsRef.current && typeof controlsRef.current.stop === 'function') {
        controlsRef.current.stop();
        controlsRef.current = null;
      }
    };
  }, [toast]);
  
  const handleScanSuccess = async (scannedCode: string) => {
    if (controlsRef.current && typeof controlsRef.current.stop === 'function') {
        controlsRef.current.stop();
        controlsRef.current = null;
    }
    
    const { data: foundAsset, error } = await supabase
        .from('asset_parts')
        .select('id, asset_name, item_name')
        .or(`item_code.eq.${scannedCode},serial_number.eq.${scannedCode}`)
        .limit(1)
        .single();
    
    if (error || !foundAsset) {
        toast({ title: 'Asset Not Found', description: `No asset found with code: ${scannedCode}`, variant: 'destructive' });
        // After showing error, we might want to restart the scanner if it was stopped.
        // But since we navigate on success, keeping it simple for now.
        return;
    }

    // Navigating directly to the form provides smoother feedback on mobile.
    router.push(`/inspections/asset/${foundAsset.id}?batchId=${batchId}&projectId=${projectId}`);
  };

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 flex flex-col h-full overflow-hidden">
         <h1 className="text-2xl font-bold mb-4 flex items-center gap-2">
            <ScanLine className="h-6 w-6" />
            Scan Asset
        </h1>
        <Card className="max-w-2xl mx-auto w-full">
             <CardHeader>
                <CardTitle>Scan Asset Barcode/QR Code</CardTitle>
                <CardDescription>Point your camera at a code to begin inspection.</CardDescription>
            </CardHeader>
            <CardContent>
                 <div className="relative aspect-video w-full rounded-md overflow-hidden bg-muted mt-4">
                    <video ref={videoRef} className="w-full h-full object-cover" />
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
        <Suspense fallback={<div className="p-8 text-center">Loading scanner...</div>}>
            <ScannerComponent />
        </Suspense>
    )
}