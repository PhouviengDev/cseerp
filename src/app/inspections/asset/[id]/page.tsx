
'use client';

import { useEffect, useState, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { SparePart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';

function InspectionFormComponent() {
    const [session, setSession] = useState<AuthSession | null>(null);
    const [loading, setLoading] = useState(true);
    const [asset, setAsset] = useState<SparePart | null>(null);
    const router = useRouter();
    const params = useParams();
    const searchParams = useSearchParams();
    const assetId = params.id as string;
    
    const batchId = searchParams.get('batchId');
    const projectId = searchParams.get('projectId');
    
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
                    .select('*, locations(name)')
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

    if (loading || !session) {
        return (
            <AppLayout session={session}>
                <div className="p-8"><Skeleton className="h-96 w-full max-w-3xl mx-auto" /></div>
            </AppLayout>
        );
    }
    
    if (!asset) {
        return (
            <AppLayout session={session}>
                <div className="p-8 text-center">
                    <h2 className="text-2xl font-bold mb-4">Asset Not Found</h2>
                    <p>The asset you scanned could not be found.</p>
                    <Button asChild className="mt-4">
                        <Link href="/inspections">
                            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Inspections
                        </Link>
                    </Button>
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout session={session}>
            <div className="p-4 sm:p-8">
                 <div className="text-sm text-muted-foreground mb-4">
                  <Link href="/inspections" className="hover:underline">Inspections</Link>
                  <span className="mx-2">/</span>
                  <Link href={`/inspections/scan?batchId=${batchId}&projectId=${projectId}`} className="hover:underline">Scan</Link>
                  <span className="mx-2">/</span>
                  <span>Inspect Asset</span>
                </div>
                
                <h1 className="text-2xl font-bold mb-6">Inspect: {asset.asset_name || asset.item_name}</h1>

                <Card className="max-w-3xl mx-auto">
                    <CardHeader>
                        <CardTitle>{asset.asset_name || asset.item_name}</CardTitle>
                        <CardDescription>
                            Asset Code: {asset.item_code} <br/>
                            Serial: {asset.serial_number || 'N/A'} <br/>
                            Location: {asset.locations?.name || 'N/A'} <br/>
                            Assigned To: {asset.owner || 'N/A'}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-center text-muted-foreground py-8">
                            Inspection form will be built here.
                        </p>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

export default function AssetInspectionPage() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <InspectionFormComponent />
        </Suspense>
    )
}
