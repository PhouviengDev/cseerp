'use client';

import { useEffect, useState, Suspense, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { 
  ArrowLeft, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Trash2, 
  Loader2, 
  ChevronRight,
  Calendar as CalendarIcon,
  User,
  AlertTriangle,
  Briefcase,
  Save,
  Building,
  Package,
  Search
} from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import Link from 'next/link';
import type { SparePart, Location, Project, Department } from '@/types';
import { TransactionType } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLanguage } from '@/contexts/LanguageContext';

type ProcessItem = SparePart & {
    newQty: number;
    newPrice?: number;
    newRemarks: string;
    newDeptId?: string;
    remaining_quantity: number;
};

function BulkProcessContent() {
    const { t } = useLanguage();
    const [session, setSession] = useState<AuthSession | null>(null);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [processMode, setProcessMode] = useState<'Receive' | 'Issue'>('Receive');
    const [items, setItems] = useState<ProcessItem[]>([]);
    
    // Global Header State
    const [globalHandler, setGlobalHandler] = useState('');
    const [globalDate, setGlobalDate] = useState<Date>(new Date());
    const [globalLocation, setGlobalLocation] = useState('');
    const [globalProject, setGlobalProject] = useState('');
    
    // Metadata
    const [locations, setLocations] = useState<Location[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [departments, setDepartments] = useState<Department[]>([]);

    const [dateOpen, setDateOpen] = useState(false);

    // Dynamic Search State
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<SparePart[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const searchTimeoutRef = useRef<NodeJS.Timeout>();

    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    
    const idsStr = searchParams.get('ids');
    const ids = useMemo(() => idsStr ? idsStr.split(',') : [], [idsStr]);

    useEffect(() => {
        const getSessionAndData = async () => {
            const { data: { session: currentSession } } = await supabase.auth.getSession();
            setSession(currentSession);
            if (!currentSession) {
                router.push('/login');
                return;
            }
            
            if (currentSession.user?.email) {
                setGlobalHandler(currentSession.user.email);
            }

            try {
                const [locRes, projRes, depRes] = await Promise.all([
                    supabase.from('locations').select('*').order('name'),
                    supabase.from('projects').select('*').order('name'),
                    supabase.from('departments').select('*').order('name')
                ]);

                if (ids.length > 0) {
                    const partsRes = await supabase.from('inventory_parts').select('*, locations(name), uom(name)').in('id', ids);
                    if (partsRes.data) {
                        const itemCodes = partsRes.data.map(p => p.item_code).filter(Boolean);
                        
                        // Fetch transactions to calculate real-time remaining quantity
                        const { data: transData } = await supabase
                            .from('transactions')
                            .select('item_code, transaction_type, received_quantity, issued_quantity')
                            .eq('part_type', 'inventory_parts')
                            .in('item_code', itemCodes);

                        const transMap = new Map<string, { received: number, issued: number }>();
                        (transData || []).forEach(t => {
                            if (!t.item_code) return;
                            const code = String(t.item_code).trim();
                            const current = transMap.get(code) || { received: 0, issued: 0 };
                            if (t.transaction_type === 'Receive') current.received += (t.received_quantity || 0);
                            else if (t.transaction_type === 'Issue') current.issued += (t.issued_quantity || 0);
                            transMap.set(code, current);
                        });

                        setItems(partsRes.data.map((p: any) => {
                            const code = String(p.item_code).trim();
                            const aggs = transMap.get(code) || { received: 0, issued: 0 };
                            const remaining = (p.opening_balance_quantity || 0) + aggs.received - aggs.issued;
                            
                            return {
                                ...p,
                                remaining_quantity: remaining,
                                newQty: 1,
                                newPrice: p.unit_price_usd || 0,
                                newRemarks: '',
                                newDeptId: p.department_id || ''
                            } as ProcessItem;
                        }));
                    }
                }

                setLocations(locRes.data || []);
                setProjects(projRes.data || []);
                setDepartments(depRes.data || []);
                
            } catch (error) {
                console.error(error);
                toast({ title: 'Error', description: 'Failed to load assets.', variant: "destructive"});
            } finally {
                setLoading(false);
            }
        };
        getSessionAndData();
    }, [router, ids, toast]);

    const handleSearchInput = (value: string) => {
        setSearchQuery(value);
        if (value.length < 2) {
            setSearchResults([]);
            setSearchOpen(false);
            return;
        }

        setIsSearching(true);
        setSearchOpen(true);

        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

        searchTimeoutRef.current = setTimeout(async () => {
            try {
                const { data, error } = await supabase
                    .from('inventory_parts')
                    .select('*, locations(name), uom(name)')
                    .or(`item_code.ilike.%${value}%,item_name.ilike.%${value}%`)
                    .limit(10);

                if (error) throw error;
                setSearchResults(data || []);
            } catch (err) {
                console.error('Search error:', err);
            } finally {
                setIsSearching(false);
            }
        }, 400);
    };

    const handleSelectPart = async (part: SparePart) => {
        if (items.some(i => i.id === part.id)) {
            toast({ title: 'Already in Queue', description: `${part.item_name} is already in the list.` });
            setSearchQuery('');
            setSearchOpen(false);
            return;
        }

        try {
            const { data: transData } = await supabase
                .from('transactions')
                .select('transaction_type, received_quantity, issued_quantity')
                .eq('part_type', 'inventory_parts')
                .eq('item_code', part.item_code);

            let received = 0;
            let issued = 0;
            (transData || []).forEach(t => {
                if (t.transaction_type === 'Receive') received += (t.received_quantity || 0);
                else if (t.transaction_type === 'Issue') issued += (t.issued_quantity || 0);
            });

            const remaining = (part.opening_balance_quantity || 0) + received - issued;

            const newItem: ProcessItem = {
                ...part,
                remaining_quantity: remaining,
                newQty: 1,
                newPrice: part.unit_price_usd || 0,
                newRemarks: '',
                newDeptId: part.department_id || ''
            } as ProcessItem;

            setItems(prev => [...prev, newItem]);
            toast({ title: 'Item Added', description: `Added ${part.item_name} to queue.`, variant: 'default' });
        } catch (error) {
            console.error(error);
            toast({ title: 'Error', variant: 'destructive', description: 'Failed to add item.' });
        } finally {
            setSearchQuery('');
            setSearchOpen(false);
        }
    };

    const handleUpdateItem = (id: string, field: 'newQty' | 'newPrice' | 'newRemarks' | 'newDeptId', value: any) => {
        setItems(prev => prev.map(item => {
            if (item.id !== id) return item;
            return { ...item, [field]: value };
        }));
    };

    const handleBulkSubmit = async () => {
        if (items.length === 0) return;
        
        if (!globalLocation) {
            toast({ title: 'Missing Location', description: 'Please select a site for this batch.', variant: 'destructive' });
            return;
        }

        setIsSubmitting(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Auth required");

            const transactions = items.map(item => {
                const deptName = departments.find(d => d.id === item.newDeptId)?.name;
                const base = {
                    user_id: user.id,
                    transaction_type: processMode,
                    part_type: 'inventory_parts',
                    item_code: item.item_code,
                    item_name: item.item_name,
                    image_url: item.image_url,
                    unit_price: item.newPrice || item.unit_price_usd,
                    currency: item.original_currency || 'USD',
                    location_id: globalLocation,
                    location_name: locations.find(l => l.id === globalLocation)?.name,
                    remarks: `Bulk ${processMode}. ${item.newRemarks}`.trim(),
                    department_name: deptName || null,
                };

                if (processMode === 'Receive') {
                    return {
                        ...base,
                        received_quantity: item.newQty,
                        total_price: (item.newPrice || 0) * item.newQty,
                        received_by: globalHandler,
                        receiving_datetime: globalDate.toISOString(),
                    };
                } else {
                    return {
                        ...base,
                        issued_quantity: item.newQty,
                        total_price_usd: (item.newPrice || 0) * item.newQty,
                        issued_by: globalHandler,
                        issue_date: globalDate.toISOString(),
                        requested_by: item.newRemarks || 'Bulk Release'
                    };
                }
            });

            const { error: txError } = await supabase.from('transactions').insert(transactions);
            if (txError) throw txError;

            toast({ title: 'Process Complete', description: `Successfully processed ${items.length} records.` });
            router.push('/inventory');
        } catch (error) {
            console.error(error);
            toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
        } finally {
            setIsSubmitting(false);
        }
    };

    if (loading) {
        return (
            <AppLayout session={session}>
                <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
                    <Skeleton className="h-4 w-48 rounded-md" />
                    <Skeleton className="h-[400px] w-full rounded-[2.5rem]" />
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout session={session}>
            <div className="p-4 sm:p-6 space-y-3 bg-[#F5F2ED] min-h-full">
                {/* Header */}
                <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-1">
                        <Link href="/inventory" className="hover:text-primary transition-colors">{t("Inventory")}</Link>
                        <ChevronRight className="h-3 w-3" />
                        <span className="text-primary">{t("Bulk Management")}</span>
                    </div>
                    
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" size="icon" className="bg-white rounded-xl h-9 w-9 shadow-sm border-slate-200" onClick={() => router.back()}>
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                            <div>
                                <h1 className="text-xl font-serif font-bold text-slate-900 tracking-tight">{t("Technical Multi-Process")}</h1>
                                <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">{t("Batched handling for {count} inventory items.").replace("{count}", String(items.length))}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    {/* Mode Selector & Global Controls */}
                    <Card className="rounded-[1.5rem] border-none shadow-xl bg-white overflow-hidden border-l-4 border-l-primary">
                        <CardHeader className="bg-slate-50/50 p-4 border-b border-slate-100 flex flex-col md:flex-row items-center gap-4">
                            <div className="flex items-center justify-between w-full h-9 gap-4">
                                <Tabs value={processMode} onValueChange={(v: any) => setProcessMode(v)} className="w-full sm:w-[240px] shrink-0">
                                    <TabsList className="bg-slate-200/50 p-1 rounded-xl h-9 w-full">
                                        <TabsTrigger value="Receive" className="h-full flex-1 gap-2 px-2 sm:px-4 rounded-lg text-[9px] font-bold uppercase tracking-widest data-[state=active]:bg-success data-[state=active]:text-white">
                                            <ArrowDownLeft className="h-3.5 w-3.5" /> {t("Stock-In")}
                                        </TabsTrigger>
                                        <TabsTrigger value="Issue" className="h-full flex-1 gap-2 px-2 sm:px-4 rounded-lg text-[9px] font-bold uppercase tracking-widest data-[state=active]:bg-destructive data-[state=active]:text-white">
                                            <ArrowUpRight className="h-3.5 w-3.5" /> {t("Stock-Out")}
                                        </TabsTrigger>
                                    </TabsList>
                                </Tabs>

                                <div className="hidden sm:flex flex-1 max-w-md ml-auto relative">
                                    <Popover open={searchOpen} onOpenChange={setSearchOpen}>
                                        <PopoverTrigger asChild>
                                            <div className="relative w-full">
                                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                                                <Input 
                                                    placeholder={t("Search to add part (Code, Name)...")} 
                                                    value={searchQuery}
                                                    onChange={(e) => handleSearchInput(e.target.value)}
                                                    onFocus={(e) => handleSearchInput(e.target.value)}
                                                    className="pl-9 h-9 border-none shadow-sm rounded-xl text-xs bg-slate-100 font-bold placeholder:text-slate-400 focus-visible:ring-primary/20 w-full"
                                                />
                                            </div>
                                        </PopoverTrigger>
                                        <PopoverContent 
                                            className="w-[var(--radix-popover-trigger-width)] p-0 border-none shadow-2xl rounded-2xl overflow-hidden z-[100]" 
                                            align="center"
                                            sideOffset={8}
                                            onOpenAutoFocus={(e) => e.preventDefault()}
                                        >
                                            <Command className="bg-white" shouldFilter={false}>
                                                <CommandList>
                                                    {isSearching ? (
                                                        <div className="p-4 flex items-center justify-center text-xs text-slate-500 font-medium whitespace-pre-wrap"><Loader2 className="h-4 w-4 animate-spin mr-2" /> {t("Searching database...")}</div>
                                                    ) : searchResults.length === 0 && searchQuery.length >= 2 ? (
                                                        <CommandEmpty className="py-6 text-center text-xs text-slate-500 font-medium">{t("No identical records found.")}</CommandEmpty>
                                                    ) : (
                                                        <CommandGroup heading={t("Matching Results")}>
                                                            {searchResults.map((result) => (
                                                                <CommandItem 
                                                                    key={result.id} 
                                                                    value={result.id} 
                                                                    onSelect={() => handleSelectPart(result)}
                                                                    className="flex items-center gap-3 p-2 cursor-pointer hover:bg-slate-50 rounded-lg group"
                                                                >
                                                                    <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 border shadow-sm">
                                                                        {result.image_url ? <img src={result.image_url} alt="" className="h-full w-full object-cover rounded-lg" /> : <Package className="h-3 w-3 text-slate-400" />}
                                                                    </div>
                                                                    <div className="flex flex-col flex-1 min-w-0">
                                                                        <span className="text-xs font-bold text-slate-900 group-hover:text-primary transition-colors line-clamp-1">{result.item_name}</span>
                                                                        <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {result.item_code} • {result.locations?.name || 'N/A'}</span>
                                                                    </div>
                                                                </CommandItem>
                                                            ))}
                                                        </CommandGroup>
                                                    )}
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                <Badge variant="outline" className="hidden lg:flex font-mono text-[9px] bg-white border-slate-200 py-1.5 px-3 rounded-lg shadow-sm shrink-0">
                                    BATCH_ID: {crypto.randomUUID().substring(0,8).toUpperCase()}
                                </Badge>
                            </div>

                            {/* Mobile Search - Rendered only on sm screens to save space usually */}
                            <div className="flex sm:hidden w-full relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                                <Input 
                                    placeholder={t("Search to add part (Code, Name)...")} 
                                    value={searchQuery}
                                    onChange={(e) => handleSearchInput(e.target.value)}
                                    className="pl-9 h-9 border-none shadow-sm rounded-xl text-xs bg-slate-100 font-bold placeholder:text-slate-400 focus-visible:ring-primary/20 w-full"
                                />
                                {searchOpen && searchResults.length > 0 && (
                                    <div className="absolute top-10 left-0 w-full bg-white shadow-xl rounded-xl z-[100] border p-2">
                                        {searchResults.map(result => (
                                            <div key={result.id} onClick={() => handleSelectPart(result)} className="p-2 hover:bg-slate-50 rounded-lg flex gap-2 items-center text-xs">
                                                <Package className="h-3 w-3" />
                                                <span className="font-bold">{result.item_name}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Responsible Handler")}</Label>
                                <div className="relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-300" />
                                    <Input value={globalHandler} onChange={e => setGlobalHandler(e.target.value)} className="h-10 pl-10 bg-slate-50 border-none rounded-xl text-xs font-bold" />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Event Date")}</Label>
                                <Popover open={dateOpen} onOpenChange={setDateOpen}>
                                    <PopoverTrigger asChild>
                                        <Button variant="outline" className="w-full h-10 bg-slate-50 border-none rounded-xl font-bold text-xs justify-start shadow-inner">
                                            <CalendarIcon className="mr-2 h-3.5 w-3.5 opacity-40 text-primary" />
                                            {format(globalDate, "MMM d, yyyy")}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
                                        <Calendar mode="single" selected={globalDate} onSelect={(d) => { if(d) setGlobalDate(d); setDateOpen(false); }} initialFocus />
                                    </PopoverContent>
                                </Popover>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Site Location *")}</Label>
                                <Select value={globalLocation} onValueChange={setGlobalLocation}>
                                    <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl font-bold px-4 text-xs shadow-inner">
                                        <SelectValue placeholder={t("Pick a location...")} />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                        {locations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs py-2.5">{l.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Associated Project")}</Label>
                                <Select value={globalProject} onValueChange={setGlobalProject}>
                                    <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl font-bold px-4 text-xs shadow-inner">
                                        <SelectValue placeholder={t("None / Internal")} />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-none shadow-2xl">
                                        <SelectItem value="none" className="text-xs">{t("None / Internal")}</SelectItem>
                                        {projects.map(p => <SelectItem key={p.id} value={p.id} className="text-xs py-2.5">{p.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Items Grid */}
                    <Card className="rounded-[2rem] border-none shadow-xl bg-white overflow-hidden">
                        <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-3 px-8">
                            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{t("Batch Queue ({count})").replace("{count}", String(items.length))}</CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader className="bg-slate-50/50 h-12">
                                        <TableRow className="hover:bg-transparent border-b border-slate-100">
                                            <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">{t("Identity")}</TableHead>
                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t("Remaining")}</TableHead>
                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t("Batch Quantity")}</TableHead>
                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t("Unit Price (USD)")}</TableHead>
                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t("Notes / Recipient")}</TableHead>
                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t("Recipient Dept.")}</TableHead>
                                            <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">{t("Remove")}</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {items.map((item) => {
                                            const isOver = processMode === 'Issue' && (item.newQty || 0) > (item.remaining_quantity || 0);
                                            return (
                                                <TableRow key={item.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-24">
                                                    <TableCell className="px-8">
                                                        <div className="flex items-center gap-4">
                                                            <div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm">
                                                                <img src={item.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" />
                                                            </div>
                                                            <div className="flex flex-col gap-0.5">
                                                                <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors">{item.item_name}</span>
                                                                <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {item.item_code}</span>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <div className="flex flex-col items-center">
                                                            <span className="text-xs font-bold text-slate-900">{item.remaining_quantity ?? 0}</span>
                                                            <span className="text-[9px] text-slate-400 font-bold uppercase">{item.uom?.name ? t(item.uom.name) : t("Units")}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-center px-4 min-w-[140px]">
                                                        <div className="relative">
                                                            <Input 
                                                                type="number" 
                                                                className={cn(
                                                                    "h-10 bg-slate-50 border-none rounded-xl text-center font-bold shadow-inner focus-visible:ring-primary/20",
                                                                    isOver && "bg-destructive/5 text-destructive ring-1 ring-destructive/20"
                                                                )} 
                                                                value={item.newQty} 
                                                                onChange={e => handleUpdateItem(item.id, 'newQty', parseInt(e.target.value, 10))} 
                                                            />
                                                            {isOver && <AlertTriangle className="absolute -top-4 left-1/2 -translate-x-1/2 h-3 w-3 text-destructive animate-bounce" />}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-center px-4 min-w-[120px]">
                                                        <Input 
                                                            type="number" 
                                                            step="0.01"
                                                            className="h-10 bg-slate-50 border-none rounded-xl text-center font-mono font-bold shadow-inner focus-visible:ring-primary/20" 
                                                            value={item.newPrice} 
                                                            onChange={e => handleUpdateItem(item.id, 'newPrice', parseFloat(e.target.value))} 
                                                        />
                                                    </TableCell>
                                                    <TableCell className="px-4">
                                                        <Input 
                                                            placeholder={processMode === 'Receive' ? t("Batch notes...") : t("Requested by / reason")} 
                                                            className="h-10 bg-slate-50 border-none rounded-xl text-xs font-medium shadow-inner focus-visible:ring-primary/20" 
                                                            value={item.newRemarks} 
                                                            onChange={e => handleUpdateItem(item.id, 'newRemarks', e.target.value)} 
                                                        />
                                                    </TableCell>
                                                    <TableCell className="px-4 min-w-[160px]">
                                                        <Select 
                                                            value={item.newDeptId || ""} 
                                                            onValueChange={val => handleUpdateItem(item.id, 'newDeptId', val)}
                                                        >
                                                            <SelectTrigger className="h-10 bg-slate-50 border-none rounded-xl text-xs font-bold shadow-inner focus:ring-primary/20">
                                                                <SelectValue placeholder={t("Assign Dept...")} />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-none shadow-2xl">
                                                                <SelectItem value="none" className="text-xs">{t("Unassigned")}</SelectItem>
                                                                {departments.map(d => (
                                                                    <SelectItem key={d.id} value={d.id} className="text-xs py-2.5">{d.name}</SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </TableCell>
                                                    <TableCell className="text-right pr-10">
                                                        <Button variant="ghost" size="icon" onClick={() => setItems(prev => prev.filter(i => i.id !== item.id))} className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/5">
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="flex justify-end pt-4">
                        <Button 
                            onClick={handleBulkSubmit} 
                            disabled={isSubmitting || items.length === 0} 
                            size="lg" 
                            className={cn(
                                "min-w-[240px] h-14 rounded-2xl font-bold text-xs uppercase tracking-[0.2em] shadow-2xl transition-all active:scale-95",
                                processMode === 'Receive' ? "bg-success hover:bg-success/90" : "bg-slate-900 hover:bg-slate-800"
                            )}
                        >
                            {isSubmitting ? <Loader2 className="mr-3 h-5 w-5 animate-spin" /> : <Save className="mr-3 h-5 w-5" />}
                            {isSubmitting ? t("Saving...") : processMode === 'Receive' ? t("Finalize {count} Receipts").replace("{count}", String(items.length)) : t("Finalize {count} Issuances").replace("{count}", String(items.length))}
                        </Button>
                    </div>
                </div>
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
