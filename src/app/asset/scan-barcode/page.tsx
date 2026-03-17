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
  ChevronRight,
  Filter,
  Check,
  ChevronsUpDown,
  Layers,
  Boxes,
  Package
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from '@/components/ui/command';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

function MultiSelectFilter({ title, options, selectedValues, onChange }: { 
    title: string; 
    options: { label: string, value: string }[]; 
    selectedValues: string[]; 
    onChange: (values: string[]) => void;
}) {
    const [open, setOpen] = useState(false);

    const toggleValue = (value: string) => {
        if (selectedValues.includes(value)) {
            onChange(selectedValues.filter((v) => v !== value));
        } else {
            onChange([...selectedValues, value]);
        }
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                        "h-8 border-none bg-white shadow-sm rounded-xl font-bold text-[10px] uppercase tracking-widest text-slate-600",
                        selectedValues.length < options.length && "text-primary bg-primary/5"
                    )}
                >
                    <Filter className="mr-2 h-3 w-3 opacity-60" />
                    {title}
                    {selectedValues.length < options.length && (
                        <>
                            <Separator orientation="vertical" className="mx-2 h-4" />
                            <Badge className="rounded-full px-1.5 h-4 text-[9px] font-bold bg-primary text-white border-none">
                                {selectedValues.length}
                            </Badge>
                        </>
                    )}
                    <ChevronsUpDown className="ml-2 h-3 w-3 shrink-0 opacity-40" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[200px] p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
                <Command>
                    <CommandInput placeholder={title} className="h-10" />
                    <CommandList>
                        <CommandEmpty>No results found.</CommandEmpty>
                        <CommandGroup>
                            {options.map((option) => {
                                const isSelected = selectedValues.includes(option.value);
                                return (
                                    <CommandItem
                                        key={option.value}
                                        onSelect={() => toggleValue(option.value)}
                                        className="py-2.5 px-4 text-xs font-medium"
                                    >
                                        <div
                                            className={cn(
                                                "mr-2 flex h-4 w-4 items-center justify-center rounded-md border border-primary",
                                                isSelected
                                                    ? "bg-primary text-primary-foreground"
                                                    : "opacity-50 [&_svg]:invisible"
                                            )}
                                        >
                                            <Check className={cn("h-3 w-3")} />
                                        </div>
                                        <span>{option.label}</span>
                                    </CommandItem>
                                );
                            })}
                        </CommandGroup>
                        {selectedValues.length > 0 && (
                            <>
                                <CommandSeparator />
                                <CommandGroup>
                                    <CommandItem
                                        onSelect={() => onChange(options.map(o => o.value))}
                                        className="justify-center text-center py-3 text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/5 cursor-pointer"
                                    >
                                        Reset to all
                                    </CommandItem>
                                </CommandGroup>
                            </>
                        )}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}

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
  const [allAssets, setAllAssets] = useState<(SparePart & { module: string })[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModules, setSelectedModules] = useState<string[]>(['asset_parts', 'inventory_parts', 'spare_parts']);
  
  // Pagination State
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  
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
        const [assetsRes, inventoryRes, spareRes] = await Promise.all([
          supabase.from('asset_parts').select('*').order('created_at', { ascending: false }),
          supabase.from('inventory_parts').select('*').order('created_at', { ascending: false }),
          supabase.from('spare_parts').select('*').order('created_at', { ascending: false })
        ]);

        const combined = [
          ...(assetsRes.data || []).map(i => ({ ...i, module: 'asset_parts' })),
          ...(inventoryRes.data || []).map(i => ({ ...i, module: 'inventory_parts' })),
          ...(spareRes.data || []).map(i => ({ ...i, module: 'spare_parts' }))
        ];
        
        setAllAssets(combined as any);
      } catch (error) {
        console.error('Error fetching data:', error);
        toast({ title: "Fetch Error", description: "Failed to load items.", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };

    getSessionAndData();
  }, [router, toast]);
  
  const filteredAssets = useMemo(() => {
    return allAssets.filter(asset => {
      const query = searchQuery.toLowerCase();
      const matchesSearch = (
        (asset.asset_name || asset.item_name || '').toLowerCase().includes(query) ||
        (asset.item_code || '').toLowerCase().includes(query) ||
        (asset.serial_number || '').toLowerCase().includes(query)
      );
      const matchesModule = selectedModules.includes(asset.module);
      return matchesSearch && matchesModule;
    });
  }, [allAssets, searchQuery, selectedModules]);

  const paginatedAssets = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAssets.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAssets, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAssets.length / rowsPerPage);

  const handleDownloadPdf = () => {
    const doc = new jsPDF();
    doc.text("Organization QR Codes", 14, 15);

    const body = filteredAssets.map(asset => ({
        id: asset.id,
        name: asset.asset_name || asset.item_name,
        serial: asset.serial_number || '',
        item_code: asset.item_code || '',
        module: asset.module.replace('_parts', '').toUpperCase()
    }));

    autoTable(doc, {
        startY: 20,
        head: [['Module', 'Name', 'Tag ID', 'QR Code']],
        body: body.map(b => [b.module, b.name, b.item_code, '']),
        didDrawCell: (data: any) => {
            if (data.section === 'body' && data.column.index === 3) {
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
            3: { cellWidth: 40, minCellHeight: 40 }
        },
        rowPageBreak: 'avoid',
    });

    doc.save('inventory-qrcodes.pdf');
    toast({ title: "PDF Generated" });
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-1.5 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <Link href="/" className="hover:text-primary transition-colors">Home</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Labeling Hub (QR)</span>
          </div>
          
          <div className="no-print flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-4">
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
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">Scope Population</p>
                <h3 className="text-base font-bold text-slate-900 leading-tight">{filteredAssets.length} items</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white border-none shadow-sm rounded-2xl overflow-hidden group hover:shadow-md transition-all">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-success/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-success/10 shadow-inner">
                <CheckCircle2 className="h-4.5 w-4.5 text-success" />
              </div>
              <div className="space-y-0 flex-1 min-w-0">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">Registry Coverage</p>
                <h3 className="text-base font-bold text-success leading-tight">{selectedModules.length} Modules</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Action & Filter Bar */}
        <div className="flex flex-col md:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm no-print">
            <div className="relative flex-1 w-full flex items-center px-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input 
                  placeholder="Filter by name, serial, or code..." 
                  value={searchQuery} 
                  onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }} 
                  className="pl-10 h-8 bg-white border-none shadow-sm rounded-xl focus-visible:ring-primary/20 text-xs font-medium w-full placeholder:text-[10px]" 
                />
            </div>
            
            <div className="flex flex-wrap items-center gap-1 px-1">
                <MultiSelectFilter 
                    title="Source Module" 
                    options={[
                        { label: 'Fixed Assets', value: 'asset_parts' },
                        { label: 'Inventory', value: 'inventory_parts' },
                        { label: 'Spare Parts', value: 'spare_parts' }
                    ]} 
                    selectedValues={selectedModules} 
                    onChange={(v) => { setSelectedModules(v); setPage(1); }} 
                />
                
                <Separator orientation="vertical" className="h-6 mx-1 bg-slate-200 hidden md:block" />

                <Button 
                    variant="outline" 
                    onClick={handlePrint} 
                    className="h-8 px-3 rounded-xl bg-white border-none shadow-sm text-[9px] font-bold uppercase tracking-widest text-slate-600"
                >
                    <Printer className="mr-1.5 h-3 w-3 text-primary" />
                    Print
                </Button>
                <Button 
                    variant="outline" 
                    onClick={handleDownloadPdf} 
                    className="h-8 px-3 rounded-xl bg-white border-none shadow-sm text-[9px] font-bold uppercase tracking-widest text-slate-600"
                >
                    <FileDown className="mr-1.5 h-3 w-3 text-primary" />
                    Export PDF
                </Button>
            </div>
        </div>

        {/* QR Code Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 pt-1.5">
          {loading ? (
            <BarcodeSkeleton />
          ) : paginatedAssets.length > 0 ? (
            paginatedAssets.map(asset => (
              <Card key={`${asset.module}-${asset.id}`} className="group bg-white border-none shadow-sm rounded-2xl overflow-hidden hover:shadow-lg transition-all break-inside-avoid-page">
                  <CardHeader className="pb-1.5 border-b border-slate-50">
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <CardTitle className="text-sm font-bold truncate max-w-[180px]">{asset.asset_name || asset.item_name}</CardTitle>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] font-mono font-bold text-slate-400 leading-none">TAG: {asset.item_code}</span>
                            <CardDescription className="text-[9px] font-bold uppercase tracking-widest text-primary/60">
                                {asset.module.replace('_parts', '').replace(/s$/, '').replace('_', ' ')}
                            </CardDescription>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[8px] font-bold bg-slate-50 border-slate-100 rounded-md">ID: {asset.id.substring(0,6)}</Badge>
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
                    <Button variant="ghost" size="sm" asChild className="no-print w-full rounded-xl group-hover:bg-primary group-hover:text-white transition-all font-bold text-[9px] uppercase tracking-widest h-8 border border-slate-50">
                      <Link href={asset.module === 'asset_parts' ? `/asset/${asset.id}` : asset.module === 'inventory_parts' ? '/inventory' : '/catalog'}>
                        <ExternalLink className="mr-2 h-3 w-3" />
                        View Source Record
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
                <h3 className="font-bold text-slate-900">No items found</h3>
                <p className="text-sm text-slate-500">Adjust your module selection or search criteria.</p>
              </div>
              <Button variant="ghost" onClick={() => { setSearchQuery(''); setPage(1); }} className="text-primary font-bold text-xs uppercase">Clear search</Button>
            </div>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm no-print mt-4">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2 px-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Batch Scope</span>
              <span className="font-bold text-slate-900 text-center">{filteredAssets.length} Labels</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Page Size:</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[70px] h-8 bg-white border-none shadow-sm rounded-xl font-bold text-[10px]"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 20, 50, 100].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest">Previous</Button>
            <div className="h-8 px-4 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-[10px] tracking-tighter shadow-inner">
              Page {page} of {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest">Next</Button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
