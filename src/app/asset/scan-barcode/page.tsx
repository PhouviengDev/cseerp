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
  Package,
  ArrowRight,
  Scan,
  X
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

import { Badge } from '@/components/ui/badge';
import { QRCodeSVG } from 'qrcode.react';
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
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { useRef, useCallback } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { useLanguage } from '@/contexts/LanguageContext';



function MultiSelectFilter({ title, options, selectedValues, onChange }: { 
    title: string; 
    options: { label: string, value: string }[]; 
    selectedValues: string[]; 
    onChange: (values: string[]) => void;
}) {
    const [open, setOpen] = useState(false);
    const { t } = useLanguage();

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
                        "h-10 border-none bg-white shadow-sm rounded-xl font-bold text-[10px] uppercase tracking-widest text-slate-600 flex-1 lg:flex-none",
                        selectedValues.length < options.length && "text-primary bg-primary/5"
                    )}
                >
                    <Filter className="mr-2 h-3 w-3 opacity-60" />
                    {t(title)}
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
                    <CommandInput placeholder={t(title)} className="h-10" />
                    <CommandList>
                        <CommandEmpty>{t('No results found.')}</CommandEmpty>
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
                                        <span>{t(option.label)}</span>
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
                                        {t('Reset to all')}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 pt-4">
            {[...Array(10)].map((_, i) => (
                <div key={i} className="bg-white border border-slate-200 shadow-sm rounded-2xl h-[180px] p-4 flex items-center justify-between">
                    <div className="flex-1 space-y-3 pr-4">
                        <Skeleton className="h-4 w-3/4 mb-1" />
                        <Skeleton className="h-3 w-1/2" />
                        <Skeleton className="h-3 w-1/3" />
                        <Skeleton className="h-3 w-1/2" />
                        <Skeleton className="h-4 w-2/3" />
                    </div>
                    <Skeleton className="size-[100px] rounded-xl shrink-0" />
                </div>
            ))}
        </div>
    )
}

export default function ScanBarcodePage() {
  const { t } = useLanguage();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [allAssets, setAllAssets] = useState<(SparePart & { module: string })[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModules, setSelectedModules] = useState<string[]>(['asset_parts', 'inventory_parts', 'spare_parts']);
  
  // Selection State
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());


  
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
          supabase.from('asset_parts').select('*, locations(name), projects(name)').order('created_at', { ascending: false }),
          supabase.from('inventory_parts').select('*, locations(name), projects(name)').order('created_at', { ascending: false }),
          supabase.from('spare_parts').select('*, locations(name), projects(name)').order('created_at', { ascending: false })
        ]);

        const combined = [
          ...(assetsRes.data || []).map((i: any) => ({ ...i, module: 'asset_parts' })),
          ...(inventoryRes.data || []).map((i: any) => ({ ...i, module: 'inventory_parts' })),
          ...(spareRes.data || []).map((i: any) => ({ ...i, module: 'spare_parts' }))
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
    const rawTerms = searchQuery.toLowerCase().split(/[,\s]+/).map(t => t.trim()).filter(Boolean);
    
    return allAssets.filter(asset => {
      const matchesModule = selectedModules.includes(asset.module);
      if (!matchesModule) return false;
      
      if (rawTerms.length === 0) return true;
      
      // Multi-term logic: an asset matches if it matches ALL space-separated terms, 
      // OR if it matches any comma-separated term (though we simplified to just split by both)
      // Actually, for QR codes, if I paste 3 codes, I want to see them. 
      // Let's use ANY match for multiple terms if they look like codes, or ALL match for words.
      // Better: if there are commas, it's an OR search. If only spaces, it's an AND search.
      
      const containsComma = searchQuery.includes(',');
      
      if (containsComma) {
        // OR Search
        return rawTerms.some(term => {
          return (
            (asset.asset_name || asset.item_name || '').toLowerCase().includes(term) ||
            (asset.item_code || '').toLowerCase().includes(term) ||
            (asset.serial_number || '').toLowerCase().includes(term) ||
            (asset.owner || '').toLowerCase().includes(term) ||
            (asset.location_details || '').toLowerCase().includes(term) ||
            ((asset as any).locations?.name || '').toLowerCase().includes(term) ||
            ((asset as any).projects?.name || '').toLowerCase().includes(term)
          );
        });
      } else {
        // AND Search
        return rawTerms.every(term => {
          return (
            (asset.asset_name || asset.item_name || '').toLowerCase().includes(term) ||
            (asset.item_code || '').toLowerCase().includes(term) ||
            (asset.serial_number || '').toLowerCase().includes(term) ||
            (asset.owner || '').toLowerCase().includes(term) ||
            (asset.location_details || '').toLowerCase().includes(term) ||
            ((asset as any).locations?.name || '').toLowerCase().includes(term) ||
            ((asset as any).projects?.name || '').toLowerCase().includes(term)
          );
        });
      }
    });
  }, [allAssets, searchQuery, selectedModules]);


  const toggleItemSelection = (compositeId: string) => {
    setSelectedItemIds(prev => {
      const next = new Set(prev);
      if (next.has(compositeId)) next.delete(compositeId);
      else next.add(compositeId);
      return next;
    });
  };

  const handleSelectPage = (checked: boolean) => {
    if (checked) {
      const next = new Set(selectedItemIds);
      paginatedAssets.forEach(a => next.add(`${assetModuleId(a)}-${a.id}`));
      setSelectedItemIds(next);
    } else {
      const next = new Set(selectedItemIds);
      paginatedAssets.forEach(a => next.delete(`${assetModuleId(a)}-${a.id}`));
      setSelectedItemIds(next);
    }
  };

  const assetModuleId = (asset: any) => asset.module || '';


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
        body: body.map(b => [b.module || '', b.name || '', b.item_code || '', ''] as any),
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
    <>
    <style dangerouslySetInnerHTML={{__html: `
       @media print {
        @page { size: 70mm 24mm; margin: 0; }
        html, body, #__next, main { background:white!important; margin:0!important; padding:0!important; height:auto!important; overflow:visible!important; position:static!important; }
        div[class*="h-screen"]:not(.label-card), div[class*="max-h-"]:not(.label-card), div[class*="overflow-hidden"]:not(.label-card), div[class*="overflow-auto"]:not(.label-card), div[class*="overflow-y"]:not(.label-card) { height:auto!important; min-height:auto!important; max-height:none!important; overflow:visible!important; position:static!important; transform:none!important; }
        nav, aside, header, .no-print, .hover-overlay { display:none!important; }
        .label-card { width:70mm!important; height:24mm!important; page-break-after:always; page-break-inside:avoid; display:flex!important; flex-direction:row!important; align-items:center!important; justify-content:flex-start!important; box-sizing:border-box!important; padding:1mm 2mm!important; margin:0!important; border:none!important; border-radius:0!important; box-shadow:none!important; overflow:hidden!important; background:white!important; gap:1mm!important; position:static!important; }
        .label-card .label-text { flex:1 1 auto!important; display:flex!important; flex-direction:column!important; justify-content:center!important; gap:0.2mm!important; padding-right:1mm!important; overflow:hidden!important; min-width:0!important; width:auto!important; max-width:none!important; height:auto!important; space-y:0!important; }
        .label-card .label-text * { color:black!important; overflow:hidden!important; text-overflow:ellipsis!important; white-space:nowrap!important; font-size:9.5pt!important; line-height:1.25!important; padding:0!important; margin:0!important; }
        .label-card .label-qr { flex:0 0 20mm!important; width:20mm!important; height:20mm!important; max-width:20mm!important; max-height:20mm!important; overflow:hidden!important; border-radius:0!important; }
        .label-card .label-qr svg { width:20mm!important; height:20mm!important; max-width:20mm!important; max-height:20mm!important; }
      }
    `}} />
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4 bg-[#F5F2ED] min-h-full print:bg-white print:p-0 print:m-0 print:space-y-0">
        {/* Header Section */}
        <div className="space-y-4 no-print">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <Link href="/" className="hover:text-primary transition-colors">{t('Dashboard')}</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Labeling Hub (QR)')}</span>
          </div>
          
          <div className="no-print flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <h1 className="text-2xl font-serif font-bold text-slate-900 tracking-tight">{t('Labeling Hub (QR)')}</h1>
          </div>
        </div>

        {/* Action & Filter Bar */}
        <div className="flex flex-col md:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm no-print">
            <div className="flex items-center px-3">
                <Checkbox 
                  id="select-all" 
                  checked={paginatedAssets.length > 0 && paginatedAssets.every(a => selectedItemIds.has(`${assetModuleId(a)}-${a.id}`))}
                  onCheckedChange={handleSelectPage}
                  className="rounded-md border-slate-300 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
            </div>
            <Separator orientation="vertical" className="h-6 bg-slate-200 hidden md:block" />
            <div className="relative flex-1 w-full flex items-center px-1 gap-2">

                <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <Input 
                      placeholder={t('Search name, serial, code, owner, location... (Use comma for multiple targets)')} 
                      value={searchQuery} 
                      onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }} 
                      className="pl-10 pr-10 h-11 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-xs font-medium w-full placeholder:text-[10px] transition-all" 
                    />
                    {searchQuery && (
                        <button 
                            onClick={() => setSearchQuery('')} 
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-600 transition-colors p-1"
                        >
                            <X className="h-3 w-3" />
                        </button>
                    )}
                </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-1.5 px-1 w-full md:w-auto">

                <MultiSelectFilter 
                    title="Source Registry" 
                    options={[
                        { label: 'Assets', value: 'asset_parts' },
                        { label: 'Bulk Inventory', value: 'inventory_parts' },
                        { label: 'Spare Parts', value: 'spare_parts' }
                    ]} 
                    selectedValues={selectedModules} 
                    onChange={(v) => { setSelectedModules(v); setPage(1); }} 
                />
                
                <Separator orientation="vertical" className="h-6 mx-1 bg-slate-200 hidden lg:block" />

                 <div className="flex items-center gap-1 flex-1 sm:flex-none">
                    <Button 
                        variant="outline" 
                        onClick={handlePrint} 
                        className="h-10 px-4 rounded-xl bg-white border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 flex-1 sm:flex-none"
                    >
                        <Printer className="mr-2 h-4 w-4 text-primary" />
                        {t('Print')}
                    </Button>
                </div>
            </div>
        </div>

        {/* Selection Bar */}
        {selectedItemIds.size > 0 && (
          <div className="bg-slate-900 text-white p-4 py-3 rounded-[1.5rem] flex flex-col sm:flex-row items-center justify-between gap-3 no-print animate-in slide-in-from-top-4 duration-300 shadow-2xl">
             <div className="flex items-center gap-4">
                <div className="px-3 py-1 bg-white/10 rounded-lg">
                  <span className="text-xs font-bold text-white tracking-widest">{selectedItemIds.size} {t('Selected').toUpperCase()}</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSelectedItemIds(new Set())} className="text-white/60 hover:text-white hover:bg-white/5 text-[10px] font-bold uppercase tracking-widest h-8 px-3 rounded-lg">{t('Clear Selection')}</Button>
             </div>
             <div className="flex items-center gap-2 w-full sm:w-auto">
               <Button onClick={handlePrint} className="flex-1 sm:flex-none h-11 px-8 bg-primary hover:bg-primary/90 text-white font-bold text-[10px] uppercase tracking-widest rounded-xl shadow-lg shadow-primary/20">
                  <Printer className="mr-2 h-4 w-4" /> {t('Print {count} Labels').replace('{count}', String(selectedItemIds.size))}
               </Button>
             </div>
          </div>
        )}


        {/* QR Code Grid */}
        <div className="pt-2 print:pt-0 print:p-0 print:m-0">
          {loading ? (
            <BarcodeSkeleton />
          ) : paginatedAssets.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 print:block print:!gap-0">
              {paginatedAssets.map((asset: any) => {
                const compositeId = `${assetModuleId(asset)}-${asset.id}`;
                const isSelected = selectedItemIds.has(compositeId);
                
                return (
                  <div 
                    key={compositeId}
                    className={cn(
                      "label-card group relative bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden hover:border-primary/50 transition-all duration-300 px-4 py-3 h-[180px] flex items-center justify-between",
                      selectedItemIds.size > 0 && !isSelected && "no-print opacity-60 grayscale-[0.5]"
                    )}
                  >
                    {/* Selection Overlay (No Print) */}
                    <div className="absolute top-4 left-4 z-30 no-print">
                      <Checkbox 
                        checked={isSelected} 
                        onCheckedChange={() => toggleItemSelection(compositeId)}
                        className="size-5 rounded-md border-slate-300 bg-white data-[state=checked]:bg-primary data-[state=checked]:border-primary shadow-sm"
                      />
                    </div>

                    {/* Text Column */}
                    <div className="label-text flex-1 flex flex-col justify-center space-y-1.5 pr-2 z-10 w-[70%] pl-8 no-print:pl-8 print:pl-0">
                      <div className="font-bold text-[13px] text-slate-900 truncate">
                        {t('Project')}: {asset.project?.name || asset.projects?.name || asset.project || 'N/A'}
                      </div>
                      <div className="text-[13px] text-slate-700 truncate font-medium">
                        {t('Owner')}: {asset.owner || asset.asset_name || asset.item_name || 'N/A'}
                      </div>
                      <div className="text-[13px] text-slate-700 truncate font-medium">
                        {t('Location')}: {asset.location_details || asset.locations?.name || 'F2'}
                      </div>
                      <div className="text-[13px] text-slate-700 font-medium">
                        {t('Received')}: {asset.receive_date ? new Date(asset.receive_date).toLocaleDateString('en-GB') : (asset.created_at ? new Date(asset.created_at).toLocaleDateString('en-GB') : '')}
                      </div>
                      <div className="text-[13px] font-bold text-slate-900 truncate pt-0.5">
                        {t('Tag')}: {asset.item_code}
                      </div>
                    </div>
                    
                    {/* QR Code */}
                    <div className="label-qr w-[100px] h-[100px] shrink-0 flex items-center justify-center bg-transparent z-10 rounded-xl overflow-hidden group-hover:scale-105 transition-transform duration-500">
                      {asset.item_code ? (
                        <QRCodeSVG 
                          value={asset.item_code} 
                          size={100}
                          level="H"
                          includeMargin={false}
                        />
                      ) : (
                        <div className="w-full h-full bg-slate-50 flex items-center justify-center text-[9px] text-slate-400 italic text-center p-2">
                          {t('No Tag')}
                        </div>
                      )}
                    </div>

                    {/* Hover Overlay - hidden in print via CSS */}
                    <div className="hover-overlay absolute inset-0 bg-white/80 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all duration-300 z-20">
                      <Button variant="default" size="sm" asChild className="rounded-full shadow-lg font-bold text-[10px] uppercase tracking-wider h-10 px-6 bg-primary text-white hover:bg-primary/90 hover:scale-105 transition-transform">
                        <Link href={asset.module === 'asset_parts' ? `/asset/${asset.id}` : asset.module === 'inventory_parts' ? '/inventory' : '/catalog'}>
                          <ExternalLink className="mr-2 h-4 w-4" /> {t('Source Record')}
                        </Link>
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="py-32 text-center space-y-4 bg-white/40 rounded-[2.5rem] border border-dashed border-slate-300">
              <div className="size-20 bg-white rounded-3xl shadow-sm flex items-center justify-center mx-auto transition-transform duration-500 hover:scale-110">
                <Search className="h-10 w-10 text-slate-200" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-serif font-bold text-slate-900">{t('No registry matches')}</h3>
                <p className="text-sm text-slate-500 font-medium">{t('Try adjusting your filters or search criteria.')}</p>
              </div>
              <Button variant="ghost" onClick={() => { setSearchQuery(''); setSelectedModules(['asset_parts', 'inventory_parts', 'spare_parts']); setPage(1); }} className="text-primary font-bold text-[10px] uppercase tracking-widest hover:bg-primary/5 px-6 rounded-xl">{t('Clear global filters')}</Button>
            </div>
          )}
        </div>

        {/* Unified Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm no-print mt-4">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2 px-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Registry Scope')}</span>
              <span className="font-bold text-slate-900">{filteredAssets.length} {t('Total Labels')}</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Batch Size:')}</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[70px] h-9 bg-white border-none shadow-sm rounded-xl font-bold text-[10px] focus:ring-0">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 20, 50, 100].map(v => <SelectItem key={v} value={String(v)} className="text-xs font-bold">{v}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-30" suppressHydrationWarning>{t('Previous')}</Button>
            <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-widest shadow-inner min-w-[100px]">
              {t('Page')} {page} {t('of')} {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-30" suppressHydrationWarning>{t('Next')}</Button>
          </div>
        </div>
      </div>
    </AppLayout>

    </>
  );
}