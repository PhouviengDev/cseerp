'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, startOfDay, endOfDay, isToday } from 'date-fns';
import { 
  Filter, 
  Download, 
  User, 
  MapPin, 
  Package, 
  Cpu, 
  Ticket, 
  HelpCircle, 
  Calendar as CalendarIcon, 
  X, 
  Search, 
  ChevronRight, 
  History, 
  Clock, 
  ArrowDownLeft, 
  ShieldCheck, 
  Activity,
  Layers,
  FilterX,
  Hash,
  Banknote
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Transaction, Location, PartType } from '@/types';
import Link from 'next/link';
import Papa from 'papaparse';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { DateRange } from 'react-day-picker';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

interface ReceivedStockItem {
  id: string;
  date: string;
  handler: string;
  type: string;
  typeIcon: LucideIcon;
  item: string;
  itemCode: string;
  quantity: number;
  location: string;
  source: string;
  notes: string;
  part_type?: PartType;
  image_url?: string;
}

function ReceivedStockSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-5 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-[1.25rem]" />)}
      </div>
      <Skeleton className="h-[500px] w-full rounded-[2.5rem]" />
    </div>
  );
}

export default function ReceivedStockReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const sessionRef = useRef<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [receivedLog, setReceivedLog] = useState<ReceivedStockItem[]>([]);
  const router = useRouter();
  const { toast } = useToast();

  // Filter states
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // High-density filter states
  const [handlerFilter, setHandlerFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');

  // Pagination states
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  useEffect(() => {
    setMounted(true);
    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (currentSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = currentSession;
        setSession(currentSession);
      }
      if (!currentSession) {
        router.push('/login');
        return;
      }
      
      setLoading(true);
      try {
        const { data: transactions, error } = await supabase
          .from('transactions')
          .select('*')
          .eq('transaction_type', 'Receive')
          .order('created_at', { ascending: false });
        
        if (error) throw error;

        const processedLog = (transactions || []).map((log: Transaction): ReceivedStockItem => {
          let typeIcon: LucideIcon = HelpCircle;
          const type = log.part_type?.replace('_parts', '').replace(/s$/, '').replace('_', ' ') || 'N/A';
          
          switch(log.part_type) {
              case 'asset_parts': typeIcon = Cpu; break;
              case 'licenses': typeIcon = Ticket; break;
              case 'inventory_parts': typeIcon = Package; break;
              case 'spare_parts': typeIcon = Boxes; break;
              default: typeIcon = HelpCircle; break;
          }
          
          return {
              id: log.id,
              date: format(new Date(log.created_at), 'MMMM d, yyyy p'),
              handler: log.received_by || 'System',
              type,
              typeIcon,
              item: log.item_name || 'N/A',
              itemCode: log.item_code || 'N/A',
              quantity: log.received_quantity || 0,
              location: log.location_name || 'Unassigned',
              source: log.requested_by || 'Procurement',
              notes: log.remarks || '-',
              part_type: log.part_type,
              image_url: log.image_url
          };
        });
        
        setReceivedLog(processedLog);
        
      } catch (error) {
        toast({ title: "Error fetching received stock", description: (error as Error).message, variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    
    getSessionAndData();
  }, [router, toast]);

  const filteredReceivedLog = useMemo(() => {
    return receivedLog.filter(log => {
      const logDate = new Date(log.date);

      if (dateRange?.from && logDate < startOfDay(dateRange.from)) return false;
      if (dateRange?.to && logDate > endOfDay(dateRange.to)) return false;

      if (typeFilter !== 'all' && log.part_type !== typeFilter) return false;
      
      const mainSearch = searchQuery.toLowerCase();
      if (mainSearch && !(
        log.handler.toLowerCase().includes(mainSearch) ||
        log.item.toLowerCase().includes(mainSearch) ||
        log.itemCode.toLowerCase().includes(mainSearch) ||
        log.source.toLowerCase().includes(mainSearch) ||
        log.notes.toLowerCase().includes(mainSearch)
      )) return false;

      if (handlerFilter && !log.handler.toLowerCase().includes(handlerFilter.toLowerCase())) return false;
      if (sourceFilter && !log.source.toLowerCase().includes(sourceFilter.toLowerCase())) return false;

      return true;
    });
  }, [receivedLog, dateRange, typeFilter, searchQuery, handlerFilter, sourceFilter]);
  
  const paginatedLog = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredReceivedLog.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredReceivedLog, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredReceivedLog.length / rowsPerPage);

  const stats = useMemo(() => {
    const total = filteredReceivedLog.length;
    const totalQty = filteredReceivedLog.reduce((acc, l) => acc + l.quantity, 0);
    const todayCount = receivedLog.filter(l => isToday(new Date(l.date))).length;
    return { total, totalQty, todayCount };
  }, [filteredReceivedLog, receivedLog]);

  const handleResetFilters = () => {
    setDateRange(undefined);
    setTypeFilter('all');
    setHandlerFilter('');
    setSourceFilter('');
    setSearchQuery('');
    setPage(1);
  };

  const handleExport = () => {
    if (filteredReceivedLog.length === 0) {
      toast({ title: 'No data to export' });
      return;
    }

    const dataToExport = filteredReceivedLog.map(log => ({
      Date: log.date,
      Handler: log.handler,
      Type: log.type,
      Item: log.item,
      'Item Code': log.itemCode,
      Quantity: log.quantity,
      Location: log.location,
      Source: log.source,
      Notes: log.notes,
    }));

    const csv = Papa.unparse(dataToExport);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `received_stock_report_${format(new Date(), 'yyyyMMdd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful' });
  };

  if (!mounted || loading) return <ReceivedStockSkeleton />;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-1.5 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href="/" className="hover:text-primary transition-colors">Dashboard</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Reports</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary opacity-60">Received Stock</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
                <div className="size-10 bg-success/10 rounded-xl flex items-center justify-center">
                  <ArrowDownLeft className="h-6 w-6 text-success" />
                </div>
                Received Stock Register
              </h1>
            </div>
          </div>
        </div>

        {/* Analytical Hub */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-primary/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-primary/10 shadow-inner">
                <Package className="h-4 w-4 text-primary" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Receipts</p>
                <h3 className="text-base font-bold text-slate-900 leading-tight">{stats.total}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-success/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-success/10 shadow-inner">
                <Activity className="h-4 w-4 text-success" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Inbound Volume</p>
                <h3 className="text-base font-bold text-success leading-tight">{stats.totalQty.toLocaleString()}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-1 px-3 flex items-center gap-2.5">
              <div className="size-7 bg-amber-50 rounded-xl flex items-center justify-center transition-colors group-hover:bg-amber-100 shadow-inner">
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Arrivals Today</p>
                <h3 className="text-base font-bold text-amber-600 leading-tight">{stats.todayCount}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Unified Search & Utility Bar */}
        <div className="flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
            <div className="relative flex-1 w-full lg:w-auto px-1 flex items-center">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input 
                  placeholder="Search item, code, handler, or remarks..." 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-10 pr-48 h-8 bg-white border-none shadow-sm rounded-xl focus-visible:ring-primary/20 text-xs font-medium w-full placeholder:text-[10px]" 
                />
                
                <div className="absolute right-2 flex items-center gap-1">
                  <Button 
                    variant="outline" 
                    onClick={handleExport} 
                    className="h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[9px] font-bold uppercase tracking-widest text-slate-600"
                  >
                    <Download className="mr-1.5 h-3 w-3 text-primary" />
                    Export
                  </Button>
                  
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn(
                        "h-6 px-2 rounded-lg bg-white/50 border-none shadow-sm text-[9px] font-bold uppercase tracking-widest text-slate-600",
                        (dateRange || typeFilter !== 'all' || handlerFilter || sourceFilter) && "text-primary bg-primary/5"
                      )}>
                        <Filter className="mr-1 h-3 w-3 text-primary" />
                        Refine Log
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80 p-0 border-none shadow-2xl rounded-[2rem] overflow-hidden" align="end" sideOffset={8}>
                      <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h3 className="font-bold text-sm text-slate-900">Advanced Logic</h3>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={handleResetFilters}
                          className="h-7 px-2 text-[10px] font-bold text-primary hover:bg-primary/5 rounded-lg"
                        >
                          <FilterX className="h-3 w-3 mr-1.5" />
                          Reset
                        </Button>
                      </div>
                      
                      <ScrollArea className="h-[400px]">
                        <div className="p-6 space-y-6">
                          <div className="space-y-2">
                            <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Receipt Window</Label>
                            <div className="grid grid-cols-2 gap-2">
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" className="h-10 text-[11px] font-bold border-slate-100 rounded-xl justify-start">
                                            <CalendarIcon className="mr-2 h-3.5 w-3.5 opacity-40" />
                                            {dateRange?.from ? format(dateRange.from, 'dd MMM') : 'From'}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                        <Calendar mode="single" selected={dateRange?.from} onSelect={(d) => setDateRange(prev => ({ ...prev, from: d }))} />
                                    </PopoverContent>
                                </Popover>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" className="h-10 text-[11px] font-bold border-slate-100 rounded-xl justify-start">
                                            <CalendarIcon className="mr-2 h-3.5 w-3.5 opacity-40" />
                                            {dateRange?.to ? format(dateRange.to, 'dd MMM') : 'To'}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                        <Calendar mode="single" selected={dateRange?.to} onSelect={(d) => setDateRange(prev => ({ ...prev, to: d }))} />
                                    </PopoverContent>
                                </Popover>
                            </div>
                          </div>

                          <div className="space-y-4">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Entity Source</Label>
                                <Select value={typeFilter} onValueChange={setTypeFilter}>
                                    <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl text-xs font-bold">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-none shadow-2xl">
                                        <SelectItem value="all" className="text-xs">All Registries</SelectItem>
                                        <SelectItem value="spare_parts" className="text-xs">Spare Parts</SelectItem>
                                        <SelectItem value="inventory_parts" className="text-xs">Bulk Inventory</SelectItem>
                                        <SelectItem value="asset_parts" className="text-xs">Hardware Assets</SelectItem>
                                        <SelectItem value="licenses" className="text-xs">Software Licenses</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                          </div>

                          <div className="space-y-4 pt-4 border-t border-slate-50">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Handling User</Label>
                                <Input 
                                    placeholder="Log Processor..." 
                                    value={handlerFilter} 
                                    onChange={(e) => setHandlerFilter(e.target.value)} 
                                    className="h-10 bg-slate-50 border-none rounded-xl text-xs font-medium shadow-inner"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Origin Source</Label>
                                <Input 
                                    placeholder="Supplier or Returnee..." 
                                    value={sourceFilter} 
                                    onChange={(e) => setSourceFilter(e.target.value)} 
                                    className="h-10 bg-slate-50 border-none rounded-xl text-xs font-medium shadow-inner"
                                />
                            </div>
                          </div>
                        </div>
                      </ScrollArea>
                    </PopoverContent>
                  </Popover>
                </div>
            </div>
        </div>

        {/* Main Table Card */}
        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50 h-12">
                  <TableRow className="hover:bg-transparent border-b border-slate-100">
                    <TableHead className="px-8 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase text-center">Arrival Date</TableHead>
                    <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase text-center">Category</TableHead>
                    <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase text-center">Resource Identity</TableHead>
                    <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase text-center">Quantity</TableHead>
                    <TableHead className="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase text-center">Site & Source</TableHead>
                    <TableHead className="px-8 text-right text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase text-center">Audit Trace</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedLog.length > 0 ? (
                    paginatedLog.map((log) => (
                      <TableRow key={log.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                        <TableCell className="px-8">
                          <div className="flex flex-col gap-0.5 items-center">
                            <span className="text-[11px] font-bold text-slate-900 whitespace-nowrap">{format(new Date(log.date), 'MMM dd, yyyy')}</span>
                            <span className="text-[9px] text-slate-400 font-medium">{format(new Date(log.date), 'p')}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center gap-2">
                            <div className="size-8 rounded-xl bg-slate-50 flex items-center justify-center shadow-inner group-hover:bg-white transition-colors">
                              <log.typeIcon className="h-4 w-4 text-slate-400 group-hover:text-primary transition-colors" />
                            </div>
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{log.type}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-4 justify-center">
                            <div className="size-10 rounded-xl border bg-white flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                                {log.image_url ? (
                                    <img src={log.image_url} alt="" className="h-full w-full object-cover" />
                                ) : (
                                    <Package className="h-4 w-4 text-slate-200" />
                                )}
                            </div>
                            <div className="flex flex-col min-w-0">
                                <span className="text-sm font-bold text-slate-900 truncate max-w-[180px]">{log.item}</span>
                                <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">SKU: {log.itemCode}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-center">
                            <Badge variant="success" className="bg-success/5 text-success border-none text-[11px] font-bold px-3 py-1 shadow-sm">
                                +{log.quantity}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-center gap-1.5">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-50 border border-slate-100 shadow-sm">
                                <MapPin className="h-3 w-3 text-primary/40" />
                                <span className="text-[10px] font-bold text-slate-700">{log.location}</span>
                            </div>
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">Source: {log.source}</span>
                          </div>
                        </TableCell>
                        <TableCell className="px-8 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-slate-900">{log.handler.split('@')[0]}</span>
                                <div className="size-6 rounded-full bg-success text-white flex items-center justify-center text-[9px] font-bold shadow-lg">
                                    {log.handler.substring(0, 1).toUpperCase()}
                                </div>
                            </div>
                            <p className="text-[9px] text-slate-400 italic truncate max-w-[180px] leading-tight" title={log.notes}>
                                "{log.notes}"
                            </p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow><TableCell colSpan={6} className="h-64 text-center text-muted-foreground italic">No received stock records matching current criteria.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Clean Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2 px-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Audit Range</span>
              <span className="font-bold text-slate-900 text-center">{filteredReceivedLog.length} Records</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Rows:</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[70px] h-9 bg-white border-none shadow-sm rounded-xl font-bold text-xs focus:ring-primary/20"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 25, 50, 100].map(v => <SelectItem key={v} value={String(v)} className="rounded-lg">{v}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-30">Previous</Button>
            <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner min-w-[80px]">
              Page {page} of {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-30">Next</Button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
