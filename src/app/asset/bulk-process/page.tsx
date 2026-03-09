
'use client';

import { useEffect, useState, Suspense, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { 
  ArrowLeft, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Package, 
  Trash2, 
  Loader2, 
  CheckCircle2, 
  ChevronRight,
  ShieldCheck,
  Tag,
  MapPin,
  Building,
  User,
  AlertTriangle
} from 'lucide-react';
import Link from 'next/link';
import type { SparePart, PartType } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type ScannedAsset = SparePart & { part_type: PartType };

function BulkProcessContent() {
    const [session, setSession] = useState<AuthSession | null>(null);
    const [loading, setLoading] = useState(true);
    const [scannedAssets, setScannedAssets] = useState<ScannedAsset[]>([]);
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    
    const codesStr = searchParams.get('codes');
    const codes = useMemo(() => codesStr ? codesStr.split(',') : [], [codesStr]);

    useEffect(() => {
        const getSession = async () => {
            const { data: { session: currentSession } } = await supabase.auth.getSession();
            setSession(currentSession);
            if (!currentSession) {
                router.push('/login');
                return;
            }
            
            if (codes.length === 0) {
                setLoading(false);
                return;
            }

            try {
                // Fetch from multiple tables to find all items
                const tables: PartType[] = ['asset_parts', 'accessories', 'components'];
                const fetchPromises = tables.map(table => 
                    supabase
                        .from(table)
                        .select('*, locations(name), departments(name)')
                        .in('item_code', codes)
                );

                const results = await Promise.all(fetchPromises);
                
                const foundItems: ScannedAsset[] = [];
                results.forEach((res, index) => {
                    if (res.data) {
                        res.data.forEach(item => {
                            foundItems.push({ ...item, part_type: tables[index] });
                        });
                    }
                });

                setScannedAssets(foundItems);
            } catch (error) {
                console.error('Error fetching scanned items:', error);
                toast({ title: 'Error', description: 'Failed to load scanned assets.', variant: 'destructive'});
            } finally {
                setLoading(false);
            }
        };
        getSession();
    }, [router, codes, toast]);

    if (loading) {
        return (
            <AppLayout session={session}>
                <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-10 w-64" />
                    <Skeleton className="h-[400px] w-full rounded-[2.5rem]" />
                </div>
            </AppLayout>
        );
    }

    const handleRemoveFromList = (id: string) => {
        setScannedAssets(prev => prev.filter(a => a.id !== id));
    };

    return (
        <AppLayout session={session}>
            <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
                {/* Header */}
                <div className="space-y-4">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
                        <Link href="/asset" className="hover:text-primary transition-colors">Inventory</Link>
                        <ChevronRight className="h-3 w-3" />
                        <span className="text-primary">Bulk Scanned Actions</span>
                    </div>
                    
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" size="icon" className="bg-white rounded-xl h-10 w-10 shadow-sm border-slate-200" onClick={() => router.back()}>
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                            <div>
                                <h1 className="text-3xl font-serif font-bold text-slate-900 tracking-tight">Scanned Registry</h1>
                                <p className="text-slate-500 text-xs font-medium">Verify captured assets before processing batch movements.</p>
                            </div>
                        </div>
                    </div>
                </div>

                {scannedAssets.length > 0 ? (
                    <div className="space-y-6">
                        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                            <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-4 px-8">
                                <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                                    Captured Queue ({scannedAssets.length} Assets)
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader className="bg-slate-50/50 h-12">
                                            <TableRow className="hover:bg-transparent border-b border-slate-100">
                                                <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Identity</TableHead>
                                                <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Current Possession</TableHead>
                                                <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Placement</TableHead>
                                                <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Management</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {scannedAssets.map((asset) => (
                                                <TableRow key={asset.id} className="group h-24 border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                                                    <TableCell className="px-8">
                                                        <div className="flex items-center gap-4">
                                                            <div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm">
                                                                <img src={asset.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" />
                                                            </div>
                                                            <div className="flex flex-col gap-0.5">
                                                                <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors">{asset.asset_name || asset.item_name}</span>
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {asset.item_code}</span>
                                                                    <Badge variant="outline" className="text-[8px] uppercase font-bold tracking-widest border-none bg-primary/5 text-primary py-0">{asset.part_type?.replace('_', ' ')}</Badge>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        {asset.owner ? (
                                                            <Badge variant="default" className="bg-primary/10 text-primary border-none shadow-none text-[9px] font-bold uppercase tracking-widest px-2.5 py-1">
                                                                <User className="mr-1.5 h-3 w-3" />
                                                                {asset.owner}
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="success" className="bg-success/10 text-success border-none shadow-none text-[9px] font-bold uppercase tracking-widest px-2.5 py-1">
                                                                <CheckCircle2 className="mr-1.5 h-3 w-3" />
                                                                In Storage
                                                            </Badge>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="space-y-1">
                                                            <div className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
                                                                <MapPin className="h-3.5 w-3.5 text-primary/40" />
                                                                {asset.locations?.name || 'Unassigned Site'}
                                                            </div>
                                                            <div className="flex items-center gap-2 text-[9px] text-slate-400 font-medium uppercase tracking-wider">
                                                                <Building className="h-3 w-3 opacity-50" />
                                                                {asset.departments?.name || 'Corporate'}
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right pr-10">
                                                        <Button variant="ghost" size="icon" onClick={() => handleRemoveFromList(asset.id)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm">
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Batch Action Footer */}
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 bg-slate-900 rounded-[2rem] shadow-2xl">
                            <div className="space-y-1 text-center sm:text-left px-2">
                                <h3 className="text-lg font-bold text-white tracking-tight">Execute Batch Operation</h3>
                                <p className="text-white/40 text-xs font-medium">Apply inventory logic to all {scannedAssets.length} verified items.</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <Button 
                                    className="h-14 rounded-2xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs uppercase tracking-[0.2em] px-8 active:scale-95 transition-all shadow-xl"
                                    onClick={() => {
                                        // Store IDs in session storage for the bulk checkin page to consume
                                        const ids = scannedAssets.map(a => a.id).join(',');
                                        router.push(`/asset/bulk-checkin?ids=${ids}`);
                                    }}
                                >
                                    <ArrowDownLeft className="mr-3 h-5 w-5" />
                                    Bulk Check-in
                                </Button>
                                <Button 
                                    className="h-14 rounded-2xl bg-primary text-white hover:bg-primary/90 font-bold text-xs uppercase tracking-[0.2em] px-8 active:scale-95 transition-all shadow-xl"
                                    onClick={() => {
                                        // Store IDs in session storage for the bulk checkout page to consume
                                        const ids = scannedAssets.map(a => a.id).join(',');
                                        router.push(`/asset/bulk-checkout?ids=${ids}`);
                                    }}
                                >
                                    <ArrowUpRight className="mr-3 h-5 w-5" />
                                    Bulk Checkout
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="max-w-xl mx-auto w-full pt-12">
                        <Card className="p-12 text-center border-none shadow-2xl bg-white rounded-[2.5rem]">
                            <div className="inline-flex h-20 w-20 items-center justify-center rounded-[2.5rem] bg-slate-50 text-slate-300 mb-6 shadow-inner">
                                <AlertTriangle className="h-10 w-10" />
                            </div>
                            <h2 className="text-2xl font-serif font-bold text-slate-900 mb-2">No Active Scans</h2>
                            <p className="text-slate-500 font-medium mb-8 leading-relaxed">Please capture asset codes using the multi-scanner to populate this processing registry.</p>
                            <Button asChild className="h-12 px-8 rounded-xl font-bold text-xs uppercase tracking-widest shadow-lg">
                                <Link href="/asset">
                                    <ScanLine className="mr-2 h-4 w-4" /> Start Scanning
                                </Link>
                            </Button>
                        </Card>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}

export default function BulkProcessPage() {
    return (
        <Suspense fallback={<AppLayout session={null}><div className="p-8 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/20" /></div></AppLayout>}>
            <BulkProcessContent />
        </Suspense>
    )
}
