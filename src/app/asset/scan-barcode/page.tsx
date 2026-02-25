'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Barcode as BarcodeIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Barcode from 'react-barcode';
import type { SparePart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';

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
  }, [router]);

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
        <div className="flex justify-between items-center mb-4">
            <h1 className="text-2xl font-bold mb-4 flex items-center gap-2">
            <BarcodeIcon className="h-6 w-6" />
            Asset Barcodes
            </h1>
            <Button onClick={() => window.print()}>Print Barcodes</Button>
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
                    <Barcode value={asset.item_code} width={1.5} height={50} fontSize={12} />
                  )}
                </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
