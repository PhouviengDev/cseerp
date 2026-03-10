'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { 
  Printer, 
  Search, 
  Archive, 
  CheckCircle2, 
  ExternalLink, 
  Loader2, 
  FileDown, 
  ChevronRight
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { QRCodeCanvas } from 'qrcode.react';
import type { SparePart } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import Link from 'next/link';
import { Input } from '@/components/ui/input';

function BarcodeSkeleton() {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
            {[...Array(12)].map((_, i) => (
                <Card key={i} className="rounded-2xl border-none shadow-sm overflow-hidden">
                    <CardHeader className="pb-1.5">
                        <Skeleton className="h-4 w-3/4 mb-1" />
                        <Skeleton className="h-3 w-1/2" />
                    </CardHeader>
                    <CardContent className="flex flex-col items-center p-3 space-y-3">
                       <Skeleton className="h-16 w-full" />
                       <Skeleton className="h-7 w-full rounded-xl" />
                    </CardContent>
                </Card>
            ))}
        </div>
    )
}

export default function ScanBarcodePage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [allAssets, setAllAssets] = useState<SparePart[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();
  const { toast } = useToast();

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
        const { data, error } = await supabase.from('asset_parts').select('*').order('created_at', { ascending: false });
        if (error) throw error;
        setAllAssets(data || []);
      } catch (error) {
        console.error('Error fetching assets:', error);
        toast({ title: "Fetch Error", description: "Failed to load assets.", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };

    getSessionAndData();
  }, [router, toast]);
  
  const assets = useMemo(() => {
    return allAssets.filter(asset => {
      const query = searchQuery.toLowerCase();
      return (
        (asset.asset_name || asset.item_name || '').toLowerCase().includes(query) ||
        (asset.item_code || '').toLowerCase().includes(query) ||
        (asset.serial_number || '').toLowerCase().includes(query)
      );
    });
  }, [allAssets, searchQuery]);

  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    doc.text("Asset QR Codes", 14, 15);

    const body = assets.map(asset => ({
        id: asset.id,
        name: asset.asset_name || asset.item_name,
        serial: asset.serial_number || '',
        item_code: asset.item_code || ''
    }));

    autoTable(doc, {
        startY: 20,
        head: [['Name', 'Serial Number', 'QR Code']],
        body: body.map(b => [b.name, b.serial, '']),
        didDrawCell: (data: any) => {
            if (data.section === 'body' && data.column.index === 2) {
                const assetId = body[data.row.index].id;
                const container = document.getElementById(`qr-container-${assetId}`);
                const canvas = container?.querySelector('canvas');
                if (canvas) {
                    const dataUrl = canvas.toDataURL('image/png');
                    doc.addImage(dataUrl, 'PNG', data.cell.x + 10, data.cell.y + 2, data.cell.height - 4, data.cell.height - 4);
                }
            }
        },
        styles: {
            cellPadding: 2,
        },
        columnStyles: {
            2: { cellWidth: 40, minCellHeight: 40 }
        },
        rowPageBreak: 'avoid',
    });

    doc.save('asset-qrcodes.pdf');
    toast({ title: "PDF Generated", description: "Your asset QR codes PDF is downloading." });
  };

  const handlePrint = () => {
    window.print();
  };

  const assetsWithCodes = allAssets.filter(a => !!a.item_code).length;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-1.5 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <Link href="/asset" className="hover:text-primary transition-colors">Assets</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Labeling Hub (QR)</span>
          </div>
          
          <div className="no-print flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-4">
                Labeling Hub (QR)
              </h1>
            </div>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="no-print grid grid-cols-1 md:grid-cols-2 gap-1.5">
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-primary/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-primary/10 shadow-inner">
                <Archive className="h-4.5 w-4.5 text-primary" />
              </div>
              <div className="space-y-0 flex-1 min-w-0">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">Total Inventory</p>
                <h3 className="text-base font-bold text-slate-900 leading-tight">{allAssets.length}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-success/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-success/10 shadow-inner">
                <CheckCircle2 className="h-4.5 w-4.5 text-success" />
              </div>
              <div className="space-y-0 flex-1 min-w-0">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">Ready for Printing</p>
                <h3 className="text-base font-bold text-success leading-tight">{assetsWithCodes}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Action & Filter Bar (Glass-morphism style) */}
        <div className="flex flex-col md:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm no-print">
            <div className="relative flex-1 w-full flex items-center px-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input 
                  placeholder="Filter by name, serial, or code..." 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-10 pr-64 h-8 bg-white border-none shadow-sm rounded-xl focus-visible:ring-primary/20 text-xs font-medium w-full placeholder:text-[10px]" 
                />
                
                <div className="absolute right-2 flex items-center gap-1">
                  <Button 
                    variant="outline" 
                    onClick={handlePrint} 
                    className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[9px] font-bold uppercase tracking-widest text-slate-600"
                  >
                    <Printer className="mr-1.5 h-3 w-3 text-primary" />
                    Print
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={handleDownloadPdf} 
                    className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[9px] font-bold uppercase tracking-widest text-slate-600"
                  >
                    <FileDown className="mr-1.5 h-3 w-3 text-primary" />
                    PDF
                  </Button>
                </div>
            </div>
        </div>

        {/* QR Code Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 pt-1.5 pb-12">
          {loading ? (
            <BarcodeSkeleton />
          ) : assets.length > 0 ? (
            assets.map(asset => (
              <Card key={asset.id} className="group bg-white border-none shadow-sm rounded-2xl overflow-hidden hover:shadow-lg transition-all break-inside-avoid-page">
                  <CardHeader className="pb-1.5 border-b border-slate-50">
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <CardTitle className="text-sm font-bold truncate max-w-[180px]">{asset.asset_name || asset.item_name}</CardTitle>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] font-mono font-bold text-slate-400 leading-none">TAG: {asset.item_code}</span>
                            <CardDescription className="text-[10px] font-mono uppercase tracking-tighter">{asset.serial_number || 'No Serial'}</CardDescription>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[9px] font-bold bg-slate-50 border-slate-100 rounded-md">ID: {asset.id.substring(0,6)}</Badge>
                      </div>
                  </CardHeader>
                  <CardContent className="flex flex-col items-center p-3 space-y-3">
                    <div className="bg-white p-2 rounded-xl border border-slate-100 shadow-inner group-hover:border-primary/20 transition-colors">
                      {asset.item_code ? (
                        <div id={`qr-container-${asset.id}`}>
                          <QRCodeCanvas 
                            value={asset.item_code} 
                            size={100}
                            level="H"
                            includeMargin={false}
                          />
                        </div>
                      ) : (
                        <div className="size-[100px] flex items-center justify-center bg-slate-50 rounded-xl italic text-[10px] text-muted-foreground text-center px-4">
                          Missing item code
                        </div>
                      )}
                    </div>
                    <Button variant="ghost" size="sm" asChild className="no-print w-full rounded-xl group-hover:bg-primary group-hover:text-white transition-all font-bold text-[10px] uppercase tracking-widest h-9 border border-slate-100">
                      <Link href={`/asset/${asset.id}`}>
                        <ExternalLink className="mr-2 h-3.5 w-3.5" />
                        View Asset record
                      </Link>
                    </Button>
                  </CardContent>
              </Card>
            ))
          ) : (
            <div className="col-span-full py-20 text-center space-y-4 bg-white/40 rounded-[2rem] border border-dashed border-slate-300">
              <div className="size-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mx-auto">
                <Search className="h-8 w-8 text-slate-300" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-slate-900">No assets found</h3>
                <p className="text-sm text-slate-500">Try adjusting your search filters.</p>
              </div>
              <Button variant="ghost" onClick={() => setSearchQuery('')} className="text-primary font-bold text-xs uppercase">Clear search</Button>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
