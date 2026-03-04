'use client';

import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Barcode as BarcodeIcon, ScanLine, Download, Printer, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Barcode from 'react-barcode';
import type { SparePart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';


function BarcodeSkeleton() {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => (
                <Card key={i}>
                    <CardHeader>
                        <Skeleton className="h-5 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                    </CardHeader>
                    <CardContent className="flex justify-center items-center p-4">
                       <Skeleton className="h-20 w-full" />
                    </CardContent>
                </Card>
            ))}
        </div>
    )
}

export default function ScanBarcodePage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const router = useRouter();
  const { toast } = useToast();
  
  const [isScannerOpen, setScannerOpen] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const codeReader = useRef(new BrowserMultiFormatReader());
  const controlsRef = useRef<IScannerControls | null>(null);


  useEffect(() => {
    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
        setLoading(false);
        return;
      }
      
      try {
        const { data, error } = await supabase.from('asset_parts').select('*');
        if (error) throw error;
        setAssets(data || []);
      } catch (error) {
        console.error('Error fetching assets:', error);
      } finally {
        setLoading(false);
      }
    };

    getSessionAndData();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);
  
  const handleScanSuccess = (scannedCode: string) => {
    stopScan();
    const foundAsset = assets.find(asset => asset.item_code === scannedCode || asset.serial_number === scannedCode);
    if(foundAsset) {
        toast({ title: 'Asset Found!', description: `Redirecting to asset: ${foundAsset.asset_name || foundAsset.item_name}` });
        router.push(`/asset/${foundAsset.id}`);
    } else {
        toast({ title: 'Asset Not Found', description: `No asset found with barcode: ${scannedCode}`, variant: 'destructive' });
    }
  };

  const startScan = () => {
    setScannerOpen(true);
    setHasCameraPermission(null);

    setTimeout(() => {
        if (!videoRef.current) {
            console.error("Video element not available");
            setHasCameraPermission(false);
            return;
        }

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
          });
    }, 100);
  };

  const stopScan = () => {
    if (controlsRef.current && typeof controlsRef.current.stop === 'function') {
        controlsRef.current.stop();
        controlsRef.current = null;
    }
    setScannerOpen(false);
  };
  
  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    doc.text("Asset Barcodes", 14, 15);

    const body = assets.map(asset => ({
        id: asset.id,
        name: asset.asset_name || asset.item_name,
        serial: asset.serial_number || '',
        item_code: asset.item_code || ''
    }));

    autoTable(doc, {
        startY: 20,
        head: [['Name', 'Serial Number', 'Barcode']],
        body: body.map(b => [b.name, b.serial, '']),
        didDrawCell: (data: any) => {
            if (data.section === 'body' && data.column.index === 2) { // Barcode column
                const assetId = body[data.row.index].id;
                const container = document.getElementById(`barcode-container-${assetId}`);
                const canvas = container?.querySelector('canvas');
                if (canvas) {
                    const dataUrl = canvas.toDataURL('image/png');
                    doc.addImage(dataUrl, 'PNG', data.cell.x + 2, data.cell.y + 2, data.cell.width - 4, data.cell.height - 4);
                }
            }
        },
        styles: {
            cellPadding: 2,
        },
        columnStyles: {
            2: { cellWidth: 60, minCellHeight: 20 }
        },
        rowPageBreak: 'avoid',
    });

    doc.save('asset-barcodes.pdf');
    toast({ title: "PDF Generated", description: "Your asset barcodes PDF is downloading." });
  };

  const handlePrint = () => {
    window.print();
  };


  if (loading || !session) {
    return (
        <AppLayout session={session}>
            <div className="p-4 sm:p-8">
                <h1 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <BarcodeIcon className="h-6 w-6" />
                Asset Barcodes
                </h1>
                <BarcodeSkeleton />
            </div>
        </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="no-print flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
            <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarcodeIcon className="h-6 w-6" />
            Asset Barcodes
            </h1>
            <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button onClick={handlePrint} className="flex-1 sm:flex-none">
                    <Printer className="mr-2 h-4 w-4"/>
                    Print Barcode
                </Button>
                <Button onClick={handleDownloadPdf} className="flex-1 sm:flex-none">
                    <Download className="mr-2 h-4 w-4"/>
                    Download PDF
                </Button>
            </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {assets.map(asset => (
            <Card key={asset.id} className="text-center break-inside-avoid-page">
                <CardHeader>
                    <CardTitle className="text-base">{asset.asset_name || asset.item_name}</CardTitle>
                    <CardDescription>{asset.serial_number}</CardDescription>
                </CardHeader>
                <CardContent className="flex justify-center items-center p-4">
                  {asset.item_code && (
                    <div id={`barcode-container-${asset.id}`}>
                      <Barcode 
                        value={asset.item_code} 
                        width={1.5} 
                        height={50} 
                        fontSize={12}
                        renderer="canvas"
                      />
                    </div>
                  )}
                </CardContent>
            </Card>
          ))}
        </div>
      </div>
      
      <Dialog open={isScannerOpen} onOpenChange={stopScan}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Scan QR/Barcode</DialogTitle>
                <DialogDescription>Point your camera at a barcode to scan it.</DialogDescription>
            </DialogHeader>
            <div className="relative aspect-video w-full rounded-md overflow-hidden bg-muted mt-4">
                <video ref={videoRef} className="w-full h-full object-cover" />
                <div className="absolute inset-0 border-4 border-red-500/50 rounded-md pointer-events-none" style={{
                    clipPath: 'polygon(0% 0%, 0% 15%, 15% 15%, 15% 0%, 85% 0%, 85% 15%, 100% 15%, 100% 85%, 85% 85%, 85% 100%, 15% 100%, 15% 85%, 0% 85%, 0% 0%)'
                }}></div>
            </div>
             {hasCameraPermission === false && (
                <Alert variant="destructive">
                  <AlertTitle>Camera Access Required</AlertTitle>
                  <AlertDescription>
                    Please allow camera access in your browser settings to use this feature.
                  </AlertDescription>
                </Alert>
            )}
            <DialogFooter>
                <Button variant="outline" onClick={stopScan}>Cancel</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
