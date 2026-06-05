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
  AlertTriangle,
  Calendar as CalendarIcon,
  MessageSquare,
  Clock,
  Briefcase,
  Save,
  Check,
  ChevronsUpDown,
  ExternalLink,
  ScanLine,
  Layers,
  History,
  ImageIcon,
  Upload,
  Search
} from 'lucide-react';
import Link from 'next/link';
import type { SparePart, PartType, Location, Department, Project, Employee, Floor, Status } from '@/types';
import { TransactionType } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLanguage } from '@/contexts/LanguageContext';

type ScannedAsset = SparePart & { 
    part_type: PartType;
    locations?: { name: string } | null;
    departments?: { name: string } | null;
};

function BulkProcessContent() {
    const { t } = useLanguage();
    const [session, setSession] = useState<AuthSession | null>(null);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [scannedAssets, setScannedAssets] = useState<ScannedAsset[]>([]);
    
    // Metadata for dropdowns
    const [locations, setLocations] = useState<Location[]>([]);
    const [departments, setDepartments] = useState<Department[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [floors, setFloors] = useState<Floor[]>([]);
    const [statuses, setStatuses] = useState<Status[]>([]);
    
    // Form State for Bulk Checkout
    const [checkoutTo, setCheckoutTo] = useState<'employee' | 'project'>('employee');
    const [selectedEmployee, setSelectedEmployee] = useState('');
    const [selectedProject, setSelectedProject] = useState('');
    const [checkoutDate, setCheckoutDate] = useState<Date>(new Date());
    const [expectedReturnDate, setExpectedReturnDate] = useState<Date | undefined>(undefined);
    const [checkoutCondition, setCheckoutCondition] = useState('Good');
    const [destLocation, setDestLocation] = useState('');
    const [destDepartment, setDestDepartment] = useState('');
    const [destFloor, setDestFloor] = useState('');
    const [checkoutNotes, setCheckoutNotes] = useState('');
    const [checkoutFile, setCheckoutFile] = useState<File | null>(null);
    const checkoutFileRef = useRef<HTMLInputElement>(null);
    
    // Form State for Bulk Check-in
    const [checkinDate, setCheckinDate] = useState<Date>(new Date());
    const [checkinStatus, setCheckinStatus] = useState('Ready to Deploy');
    const [checkinCondition, setCheckinCondition] = useState('Good');
    const [returnLocation, setReturnLocation] = useState('');
    const [returnDepartment, setReturnDepartment] = useState('');
    const [returnFloor, setReturnFloor] = useState('');
    const [checkinNotes, setCheckinNotes] = useState('');
    const [checkinFile, setCheckinFile] = useState<File | null>(null);
    const checkinFileRef = useRef<HTMLInputElement>(null);

    const [employeeOpen, setEmployeeOpen] = useState(false);
    const [checkoutDateOpen, setCheckoutDateOpen] = useState(false);
    const [returnDateOpen, setReturnDateOpen] = useState(false);
    const [checkinDateOpen, setCheckinDateOpen] = useState(false);

    // Manual Asset Addition State
    const [manualCode, setManualCode] = useState('');
    const [isAdding, setIsAdding] = useState(false);
    
    // Autocomplete State
    const [searchResults, setSearchResults] = useState<ScannedAsset[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const handleSearchInput = (value: string) => {
        setManualCode(value);
        if (!value.trim()) {
            setSearchResults([]);
            setSearchOpen(false);
            return;
        }
        setSearchOpen(true);
        setIsSearching(true);

        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        searchTimeoutRef.current = setTimeout(async () => {
            try {
                const tables: PartType[] = ['asset_parts', 'accessories', 'components'];
                const searchTerm = value.trim();
                const fetchPromises = tables.map(table => 
                    supabase
                        .from(table)
                        .select('*, locations(name), departments(name)')
                        .or(`item_code.ilike.%${searchTerm}%,item_name.ilike.%${searchTerm}%,asset_name.ilike.%${searchTerm}%,serial_number.ilike.%${searchTerm}%,location_details.ilike.%${searchTerm}%`)
                        .limit(8)
                );

                const results = await Promise.allSettled(fetchPromises);
                const combinedResults: ScannedAsset[] = [];
                results.forEach((res, i) => {
                    if (res.status === 'fulfilled' && res.value.data) {
                        res.value.data.forEach((item: any) => {
                            combinedResults.push({...item, part_type: tables[i]} as ScannedAsset);
                        });
                    }
                });
                setSearchResults(combinedResults);
            } catch (err) {
                console.error(err);
            } finally {
                setIsSearching(false);
            }
        }, 400); // 400ms debounce
    };

    const handleSelectAsset = (asset: ScannedAsset) => {
        if (scannedAssets.some(a => a.id === asset.id)) {
            toast({ title: 'Already added', description: 'This asset is already in the queue.'});
        } else {
            setScannedAssets(prev => [...prev, asset]);
            toast({ title: 'Asset Added', description: `Added ${asset.item_code} to queue.`});
        }
        setManualCode('');
        setSearchOpen(false);
        setSearchResults([]);
    };

    const handleAddManualCode = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!manualCode.trim() || isAdding) return;
        setIsAdding(true);
        try {
            const tables: PartType[] = ['asset_parts', 'accessories', 'components'];
            const searchTerm = manualCode.trim();
            const fetchPromises = tables.map(table => 
                supabase
                    .from(table)
                    .select('*, locations(name), departments(name)')
                    .or(`item_code.ilike.%${searchTerm}%,item_name.ilike.%${searchTerm}%,asset_name.ilike.%${searchTerm}%,serial_number.ilike.%${searchTerm}%,location_details.ilike.%${searchTerm}%`)
                    .limit(1)
            );

            const results = await Promise.allSettled(fetchPromises);
            
            let foundAsset = null;
            let foundTable: PartType | null = null;
            
            for (let i = 0; i < results.length; i++) {
                const res = results[i] as any;
                if (res.status === 'fulfilled' && res.value.data && res.value.data.length > 0) {
                    foundAsset = res.value.data[0];
                    foundTable = tables[i];
                    break;
                }
            }

            if (foundAsset && foundTable) {
                if (scannedAssets.some(a => a.id === foundAsset.id)) {
                    toast({ title: 'Already added', description: 'This asset is already in the queue.'});
                } else {
                    setScannedAssets(prev => [...prev, { ...foundAsset, part_type: foundTable as PartType } as ScannedAsset]);
                    setManualCode('');
                    toast({ title: 'Asset Added', description: `Added ${foundAsset.item_code} to queue.`});
                }
            } else {
                toast({ title: 'Not Found', description: 'Could not find an asset with that tag.', variant: 'destructive'});
            }
        } catch (err) {
            console.error(err);
            toast({ title: 'Error processing add', description: (err as Error).message, variant: 'destructive'});
        } finally {
            setIsAdding(false);
        }
    };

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

            try {
                // Fetch metadata ALWAYS
                const [locRes, deptRes, projRes, empRes, floorRes, statRes] = await Promise.all([
                    supabase.from('locations').select('*').order('name'),
                    supabase.from('departments').select('*').order('name'),
                    supabase.from('projects').select('*').order('name'),
                    supabase.from('employees').select('*').order('name'),
                    supabase.from('floors').select('*').order('name'),
                    supabase.from('statuses').select('*').order('name')
                ]);

                setLocations(locRes.data || []);
                setDepartments(deptRes.data || []);
                setProjects(projRes.data || []);
                setEmployees(empRes.data || []);
                setFloors(floorRes.data || []);
                setStatuses(statRes.data || []);

                // If we have initial codes, fetch them
                if (codes.length > 0) {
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
                }
            } catch (error) {
                console.error('Error in initialization:', error);
                toast({ title: 'Error', description: 'Failed to initialize page data.', variant: 'destructive'});
            } finally {
                setLoading(false);
            }
        };
        getSession();
    }, [router, codes, toast]);

    const checkoutQueue = useMemo(() => scannedAssets.filter(a => !a.owner), [scannedAssets]);
    const checkinQueue = useMemo(() => scannedAssets.filter(a => !!a.owner), [scannedAssets]);

    const handleRemoveFromList = (id: string) => {
        setScannedAssets(prev => prev.filter(a => a.id !== id));
    };

    const handleBulkCheckout = async () => {
        if (checkoutQueue.length === 0) return;
        
        if (!destLocation) {
            toast({ title: 'Validation Error', description: 'Please select a destination location.', variant: 'destructive' });
            return;
        }

        if (!destDepartment) {
            toast({ title: 'Validation Error', description: 'Please select a target department.', variant: 'destructive' });
            return;
        }

        if (!destFloor) {
            toast({ title: 'Validation Error', description: 'Please select a target floor.', variant: 'destructive' });
            return;
        }

        let ownerName = '';
        if (checkoutTo === 'employee') {
            if (!selectedEmployee) {
                toast({ title: 'Validation Error', description: 'Please select a recipient employee.', variant: 'destructive' });
                return;
            }
            ownerName = selectedEmployee;
        } else {
            if (!selectedProject) {
                toast({ title: 'Validation Error', description: 'Please select a target project.', variant: 'destructive' });
                return;
            }
            const proj = projects.find(p => p.id === selectedProject);
            ownerName = proj?.name || 'Project Assignment';
        }

        setIsSubmitting(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Authentication required.");

            let photoUrl = '';
            if (checkoutFile) {
                const fileName = `${user.id}-${Date.now()}-${checkoutFile.name.replace(/[^\w.-]/g, '_')}`;
                const filePath = `transaction-attachments/${fileName}`;
                await supabase.storage.from('images').upload(filePath, checkoutFile);
                const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
                photoUrl = publicUrl;
            }

            const updates = checkoutQueue.map(async (asset) => {
                // Update Asset Record
                const updateData: any = {
                    owner: ownerName,
                    status: null,
                    location_id: destLocation,
                    department_id: destDepartment,
                    floor_id: destFloor,
                    condition: checkoutCondition,
                    notes: checkoutNotes || asset.notes,
                };

                if (asset.part_type === 'asset_parts' && expectedReturnDate) {
                    updateData.expected_return_date = expectedReturnDate.toISOString();
                }

                const { error: updateError } = await supabase
                    .from(asset.part_type)
                    .update(updateData)
                    .eq('id', asset.id);

                if (updateError) throw updateError;

                // Log Transaction
                const { error: txError } = await supabase.from('transactions').insert({
                    transaction_type: TransactionType.Issue,
                    part_type: asset.part_type,
                    item_code: asset.item_code,
                    item_name: asset.asset_name || asset.item_name,
                    image_url: asset.image_url,
                    issued_quantity: 1,
                    issued_by: user.email,
                    requested_by: ownerName,
                    issue_date: checkoutDate.toISOString(),
                    remarks: `Bulk deployment. ${checkoutNotes}`.trim(),
                    condition: checkoutCondition,
                    location_id: destLocation,
                    user_id: user.id,
                    location_name: locations.find(l => l.id === destLocation)?.name,
                    department_name: departments.find(d => d.id === destDepartment)?.name,
                    floor_name: floors.find(f => f.id === destFloor)?.name,
                    photo_url: photoUrl || null,
                });

                if (txError) throw txError;
            });

            await Promise.all(updates);
            toast({ title: 'Bulk Deployment Successful', description: `${checkoutQueue.length} assets have been checked out.` });
            router.push('/asset');
        } catch (error) {
            console.error(error);
            toast({ title: 'Operation Failed', description: (error as Error).message, variant: 'destructive' });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleBulkCheckin = async () => {
        if (checkinQueue.length === 0) return;

        if (!returnLocation) {
            toast({ title: 'Validation Error', description: 'Please select a storage location.', variant: 'destructive' });
            return;
        }

        if (!returnDepartment) {
            toast({ title: 'Validation Error', description: 'Please select a target department.', variant: 'destructive' });
            return;
        }

        if (!returnFloor) {
            toast({ title: 'Validation Error', description: 'Please select a target floor.', variant: 'destructive' });
            return;
        }

        setIsSubmitting(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Authentication required.");

            let photoUrl = '';
            if (checkinFile) {
                const fileName = `${user.id}-${Date.now()}-${checkinFile.name.replace(/[^\w.-]/g, '_')}`;
                const filePath = `transaction-attachments/${fileName}`;
                await supabase.storage.from('images').upload(filePath, checkinFile);
                const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
                photoUrl = publicUrl;
            }

            const updates = checkinQueue.map(async (asset) => {
                // Update Asset Record with Form Values
                const updateData: any = {
                    owner: null,
                    status: checkinStatus,
                    location_id: returnLocation,
                    department_id: returnDepartment,
                    floor_id: returnFloor,
                    condition: checkinCondition,
                    notes: checkinNotes || asset.notes,
                    expected_return_date: null,
                };

                const { error: updateError } = await supabase
                    .from(asset.part_type)
                    .update(updateData)
                    .eq('id', asset.id);

                if (updateError) throw updateError;

                // Log Transaction
                const { error: txError } = await supabase.from('transactions').insert({
                    transaction_type: TransactionType.Receive,
                    part_type: asset.part_type,
                    item_code: asset.item_code,
                    item_name: asset.asset_name || asset.item_name,
                    image_url: asset.image_url,
                    received_quantity: 1,
                    received_by: user.email,
                    requested_by: asset.owner, // Return FROM the previous owner
                    receiving_datetime: checkinDate.toISOString(),
                    remarks: `Bulk return. ${checkinNotes}`.trim(),
                    condition: checkinCondition,
                    location_id: returnLocation,
                    user_id: user.id,
                    location_name: locations.find(l => l.id === returnLocation)?.name,
                    department_name: departments.find(d => d.id === returnDepartment)?.name,
                    floor_name: floors.find(f => f.id === returnFloor)?.name,
                    photo_url: photoUrl || null,
                });

                if (txError) throw txError;
            });

            await Promise.all(updates);
            toast({ title: 'Bulk Return Successful', description: `${checkinQueue.length} assets have been restored to inventory.` });
            router.push('/asset');
        } catch (error) {
            console.error(error);
            toast({ title: 'Operation Failed', description: (error as Error).message, variant: 'destructive' });
        } finally {
            setIsSubmitting(false);
        }
    };

    if (loading) {
        return (
            <AppLayout session={session}>
                <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-10 w-64"  />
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
                        <Link href="/asset" className="hover:text-primary transition-colors">{t("Inventory")}</Link>
                        <ChevronRight className="h-3 w-3" />
                        <span className="text-primary">{t("Bulk Action Center")}</span>
                    </div>
                    
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" size="icon" className="bg-white rounded-xl h-9 w-9 shadow-sm border-slate-200" onClick={() => router.back()}>
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                            <div>
                                <h1 className="text-xl font-serif font-bold text-slate-900 tracking-tight">{t("Bulk Action Center")}</h1>
                                <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">{t("Processing {count} captured assets.").replace("{count}", String(scannedAssets.length))}</p>
                            </div>
                        </div>

                        <div className="flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm w-full lg:w-auto z-[60]">
                            <Popover open={searchOpen} onOpenChange={setSearchOpen}>
                                <PopoverTrigger asChild>
                                    <div className="relative flex-1 w-full flex items-center px-1 lg:w-80">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                                        <Input 
                                            placeholder={t("Search by tag, name, serial or locations...")} 
                                            value={manualCode} 
                                            onChange={(e) => handleSearchInput(e.target.value)}
                                            onFocus={() => { if (manualCode.trim() && searchResults.length > 0) setSearchOpen(true); }}
                                            className="pl-10 pr-4 h-8 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-[10px] w-full" 
                                            disabled={isAdding}
                                        />
                                    </div>
                                </PopoverTrigger>
                                <PopoverContent 
                                    className="w-[calc(100vw-2rem)] lg:w-[400px] p-0 border-none shadow-2xl rounded-3xl overflow-hidden mt-3 z-[150]" 
                                    onOpenAutoFocus={(e) => e.preventDefault()}
                                    align="end"
                                >
                                    <Command shouldFilter={false} className="bg-white/80 backdrop-blur-md">
                                        <CommandList className="max-h-[350px] overflow-y-auto w-full custom-scrollbar">
                                            {isSearching ? (
                                                <div className="p-4 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2 h-28">
                                                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                                                    {t("Searching assets...")}
                                                </div>
                                            ) : searchResults.length === 0 && manualCode.trim() !== '' ? (
                                                <CommandEmpty className="py-6 text-center text-xs text-slate-500 font-medium h-28 flex items-center justify-center">{t("No matching assets found.")}</CommandEmpty>
                                            ) : (
                                                <CommandGroup heading={<span className="text-[9px] font-bold uppercase tracking-widest text-slate-400 px-2.5 py-1 block">{t("Top Suggestions")}</span>} className="py-1">
                                                    {searchResults.map(asset => (
                                                        <CommandItem 
                                                            key={asset.id} 
                                                            value={asset.item_code} 
                                                            onSelect={() => handleSelectAsset(asset)}
                                                            className="flex flex-col items-start px-4 py-3 cursor-pointer hover:bg-slate-50 transition-colors border-b border-slate-50/50 last:border-0 rounded-none w-full data-[selected=true]:bg-slate-50"
                                                        >
                                                            <div className="flex justify-between items-center w-full mb-1">
                                                                <span className="font-bold text-slate-900 text-xs truncate mr-2">{asset.asset_name || asset.item_name}</span>
                                                                <Badge variant="outline" className="text-[9px] px-2 py-0 h-4 min-w-16 bg-white border-slate-200 shadow-sm shrink-0 flex items-center justify-center font-mono font-bold tracking-widest text-primary">
                                                                    {asset.item_code}
                                                                </Badge>
                                                            </div>
                                                            <div className="flex items-center gap-3 text-[10px] text-slate-500 font-medium w-full truncate mt-1">
                                                                {asset.serial_number && (
                                                                    <div className="flex items-center gap-1">
                                                                        <Tag className="h-3 w-3 text-slate-300" />
                                                                        {asset.serial_number}
                                                                    </div>
                                                                )}
                                                                <div className="flex items-center gap-1">
                                                                    <MapPin className="h-3 w-3 text-primary/40" />
                                                                    {asset.locations?.name || asset.location_details || t("Unassigned Location")}
                                                                </div>
                                                            </div>
                                                        </CommandItem>
                                                    ))}
                                                </CommandGroup>
                                            )}
                                        </CommandList>
                                    </Command>
                                </PopoverContent>
                            </Popover>
                            <Button onClick={(e) => handleAddManualCode(e as any)} disabled={isAdding || !manualCode.trim()} className="h-8 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] shadow-sm tracking-widest uppercase transition-all w-full lg:w-auto">
                                {isAdding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t("Add Asset")}
                            </Button>
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <Tabs defaultValue={checkoutQueue.length > 0 ? "checkout" : "checkin"} className="w-full">
                        <TabsList className="bg-slate-200/50 p-1 w-full justify-start rounded-xl h-9 mb-2">
                            <TabsTrigger value="checkout" className="h-full gap-2 px-6 rounded-lg text-[10px] font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">
                                <ArrowUpRight className="h-3.5 w-3.5" /> {t("Deployment ({count})").replace("{count}", String(checkoutQueue.length))}
                            </TabsTrigger>
                            <TabsTrigger value="checkin" className="h-full gap-2 px-6 rounded-lg text-[10px] font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">
                                <ArrowDownLeft className="h-3.5 w-3.5" /> {t("Recovery ({count})").replace("{count}", String(checkinQueue.length))}
                            </TabsTrigger>
                        </TabsList>

                        {/* Checkout Tab */}
                        <TabsContent value="checkout" className="animate-in fade-in duration-500">
                            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
                                {/* Form */}
                                <div className="space-y-5">
                                    <Card className="rounded-[2rem] border-none shadow-xl bg-white overflow-hidden border-l-4 border-l-success">
                                        <CardHeader className="bg-slate-50/50 p-3 border-b border-slate-100">
                                            <CardTitle className="text-sm font-serif font-bold text-slate-900 flex items-center gap-3">
                                                <div className="size-8 rounded-xl bg-success/10 flex items-center justify-center text-success">
                                                    <ArrowUpRight className="h-4 w-4" />
                                                </div>
                                                {t("Checkout Logic")}
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-4 space-y-1">
                                            <div className="space-y-0.5">
                                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Target Participant")}</Label>
                                                <RadioGroup value={checkoutTo} onValueChange={(v: any) => setCheckoutTo(v)} className="flex items-center gap-4">
                                                    <div className="flex items-center space-x-2">
                                                        <RadioGroupItem value="employee" id="c1" />
                                                        <Label htmlFor="c1" className="text-[11px] font-bold text-slate-700 cursor-pointer flex items-center gap-2"><User className="h-3.5 w-3.5 opacity-60" /> {t("Staff")}</Label>
                                                    </div>
                                                    <div className="flex items-center space-x-2">
                                                        <RadioGroupItem value="project" id="c2" />
                                                        <Label htmlFor="c2" className="text-[11px] font-bold text-slate-700 cursor-pointer flex items-center gap-2"><Briefcase className="h-3.5 w-3.5 opacity-60" /> {t("Project")}</Label>
                                                    </div>
                                                </RadioGroup>
                                            </div>

                                            {checkoutTo === 'employee' ? (
                                                <div className="space-y-0.5">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Recipient Employee")}</Label>
                                                    <Popover open={employeeOpen} onOpenChange={setEmployeeOpen}>
                                                        <PopoverTrigger asChild>
                                                            <Button variant="outline" role="combobox" className={cn("w-full justify-between h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs shadow-sm", !selectedEmployee && "text-muted-foreground")}>
                                                                {selectedEmployee || t("Search staff...")}
                                                                <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden">
                                                            <Command>
                                                                <CommandInput placeholder={t("Search staff...")} className="h-10" />
                                                                <CommandList>
                                                                    <CommandEmpty>{t("No staff found.")}</CommandEmpty>
                                                                    <CommandGroup>
                                                                        {employees.map(emp => (
                                                                            <CommandItem key={emp.id} value={emp.name} onSelect={() => { setSelectedEmployee(emp.name); setEmployeeOpen(false); }} className="py-2.5 px-4 text-xs font-medium">
                                                                                <Check className={cn("mr-2 h-4 w-4 text-primary", selectedEmployee === emp.name ? "opacity-100" : "opacity-0")} />
                                                                                {emp.name}
                                                                            </CommandItem>
                                                                        ))}
                                                                    </CommandGroup>
                                                                </CommandList>
                                                            </Command>
                                                        </PopoverContent>
                                                    </Popover>
                                                </div>
                                            ) : (
                                                <div className="space-y-0.5">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Allocated Project")}</Label>
                                                    <Select value={selectedProject} onValueChange={setSelectedProject}>
                                                        <SelectTrigger className="h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs shadow-sm">
                                                            <SelectValue placeholder={t("Select active project")} />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl">
                                                            {projects.map(p => <SelectItem key={p.id} value={p.id} className="text-xs py-2.5">{p.name}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            )}

                                            <div className="grid grid-cols-2 gap-2">
                                                <div className="space-y-0.5">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Deployment Date")}</Label>
                                                    <Popover open={checkoutDateOpen} onOpenChange={setCheckoutDateOpen}>
                                                        <PopoverTrigger asChild>
                                                            <Button variant="outline" className="w-full h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold text-[11px] justify-start shadow-sm">
                                                                <CalendarIcon className="mr-2 h-3.5 w-3.5 opacity-40 text-primary" />
                                                                {format(checkoutDate, "MMM d, yyyy")}
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
                                                            <Calendar mode="single" selected={checkoutDate} onSelect={(d) => { if(d) setCheckoutDate(d); setCheckoutDateOpen(false); }} initialFocus />
                                                        </PopoverContent>
                                                    </Popover>
                                                </div>
                                                <div className="space-y-0.5">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Expected Return")}</Label>
                                                    <Popover open={returnDateOpen} onOpenChange={setReturnDateOpen}>
                                                        <PopoverTrigger asChild>
                                                            <Button variant="outline" className={cn("w-full h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold text-[11px] justify-start shadow-sm", !expectedReturnDate && "text-muted-foreground")}>
                                                                <Clock className="mr-2 h-3.5 w-3.5 opacity-40 text-primary" />
                                                                {expectedReturnDate ? format(expectedReturnDate, "MMM d, yyyy") : t("Indefinite")}
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
                                                            <Calendar mode="single" selected={expectedReturnDate} onSelect={(d) => { setExpectedReturnDate(d); setReturnDateOpen(false); }} initialFocus />
                                                        </PopoverContent>
                                                    </Popover>
                                                </div>
                                            </div>

                                            <div className="space-y-0.5">
                                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Handover Condition")}</Label>
                                                <Select value={checkoutCondition} onValueChange={setCheckoutCondition}>
                                                    <SelectTrigger className="h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs shadow-sm">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent className="rounded-xl border-none shadow-2xl">
                                                        <SelectItem value="New" className="text-xs py-2">{t("New — Mint")}</SelectItem>
                                                        <SelectItem value="Good" className="text-xs py-2">{t("Good — Normal Wear")}</SelectItem>
                                                        <SelectItem value="Fair" className="text-xs py-2">{t("Fair — Functional")}</SelectItem>
                                                        <SelectItem value="Damaged" className="text-xs py-2">{t("Damaged — Warning")}</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="space-y-1.5 pt-1.5 border-t border-slate-50">
                                                <div className="space-y-0.5">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Site Location *")}</Label>
                                                    <Select value={destLocation} onValueChange={setDestLocation}>
                                                        <SelectTrigger className="h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs shadow-sm">
                                                            <SelectValue placeholder={t("Pick destination...")} />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                            {locations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs py-2">{l.name}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <div className="space-y-0.5">
                                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Dept. *")}</Label>
                                                        <Select value={destDepartment} onValueChange={setDestDepartment}>
                                                            <SelectTrigger className="h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                                                                <SelectValue placeholder={t("Assign Dept...")} />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                                {departments.map(d => <SelectItem key={d.id} value={d.id} className="text-xs py-2">{d.name}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-0.5">
                                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Floor *")}</Label>
                                                        <Select value={destFloor} onValueChange={setDestFloor}>
                                                            <SelectTrigger className="h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                                                                <SelectValue placeholder={t("Floor *")} />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                                {floors.map(f => <SelectItem key={f.id} value={f.id} className="text-xs py-2">{f.name}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                </div>
                                                <div className="space-y-0.5">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Visual Proof")}</Label>
                                                    <input type="file" ref={checkoutFileRef} className="hidden" onChange={(e) => setCheckoutFile(e.target.files?.[0] || null)} accept="image/*" />
                                                    <Button variant="outline" type="button" onClick={() => checkoutFileRef.current?.click()} className="w-full h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] justify-start border-dashed hover:border-solid hover:bg-white transition-all shadow-sm">
                                                        <ImageIcon className="mr-2 h-3.5 w-3.5 opacity-40 text-primary" />
                                                        <span className="truncate">{checkoutFile ? checkoutFile.name : t("Capture Photo")}</span>
                                                    </Button>
                                                </div>
                                            </div>

                                            <div className="space-y-0.5">
                                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Administrative Notes")}</Label>
                                                <Textarea
                                                    placeholder={t("Reason for deployment...")}
                                                    className="min-h-[40px] bg-slate-50/50 border-slate-200 rounded-xl font-medium focus:bg-white transition-all text-xs resize-none p-3 shadow-inner"
                                                    value={checkoutNotes}
                                                    onChange={(e) => setCheckoutNotes(e.target.value)}
                                                />
                                            </div>

                                            <Button onClick={handleBulkCheckout} disabled={isSubmitting || checkoutQueue.length === 0} className="w-full h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-[0.2em] shadow-xl active:scale-95 transition-all mt-1">
                                                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                                {t("Confirm {count} Checkouts").replace("{count}", String(checkoutQueue.length))}
                                            </Button>
                                        </CardContent>
                                    </Card>
                                </div>

                                {/* Queue */}
                                <div className="lg:col-span-2 space-y-5">
                                    <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                                        <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-3 px-8 flex flex-row items-center justify-between">
                                            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{t("Deployment Queue ({count})").replace("{count}", String(checkoutQueue.length))}</CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-0">
                                            <div className="overflow-x-auto">
                                                <Table>
                                                    <TableHeader className="bg-slate-50/50 h-10">
                                                        <TableRow className="hover:bg-transparent border-b border-slate-100">
                                                            <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t("Identity")}</TableHead>
                                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t("Source site")}</TableHead>
                                                            <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase text-center">{t("Execution")}</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {checkoutQueue.map((asset) => (
                                                            <TableRow key={asset.id} className="group h-16 border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                                                                <TableCell className="px-8">
                                                                    <div className="flex items-center gap-4">
                                                                        <div className="size-10 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm">
                                                                            <img src={asset.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" />
                                                                        </div>
                                                                        <div className="flex flex-col gap-0.5 min-w-0">
                                                                            <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors truncate max-w-[240px]">{asset.asset_name || asset.item_name}</span>
                                                                            <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {asset.item_code}</span>
                                                                        </div>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="text-center">
                                                                    <div className="flex flex-col items-center">
                                                                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                                                                            <MapPin className="h-3 w-3 text-primary/40" />
                                                                            {asset.locations?.name || t("Unassigned")}
                                                                        </div>
                                                                        <span className="text-[9px] text-slate-400 font-medium uppercase tracking-wider">{asset.departments?.name || t("Inventory")}</span>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="text-right pr-10">
                                                                    <Button variant="ghost" size="icon" onClick={() => handleRemoveFromList(asset.id)} className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/5">
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                </TableCell>
                                                            </TableRow>
                                                        ))}
                                                        {checkoutQueue.length === 0 && (
                                                            <TableRow><TableCell colSpan={3} className="h-48 text-center text-slate-300 italic font-medium">{t("To use this tab, scan items that are currently in storage.")}</TableCell></TableRow>
                                                        )}
                                                    </TableBody>
                                                </Table>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </div>
                            </div>
                        </TabsContent>

                        {/* Check-in Tab */}
                        <TabsContent value="checkin" className="animate-in fade-in duration-500">
                            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
                                {/* Form */}
                                <div className="space-y-5">
                                    <Card className="rounded-[2rem] border-none shadow-xl bg-white overflow-hidden border-l-4 border-l-primary">
                                        <CardHeader className="bg-slate-50/50 p-3 border-b border-slate-100">
                                            <CardTitle className="text-sm font-serif font-bold text-slate-900 flex items-center gap-3">
                                                <div className="size-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                                                    <ArrowDownLeft className="h-4 w-4" />
                                                </div>
                                                {t("Recovery Logic")}
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-4 space-y-1">
                                            <div className="space-y-0.5">
                                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Receipt Date")}</Label>
                                                <Popover open={checkinDateOpen} onOpenChange={setCheckinDateOpen}>
                                                    <PopoverTrigger asChild>
                                                        <Button variant="outline" className="w-full h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold text-[11px] justify-start shadow-sm">
                                                            <CalendarIcon className="mr-2 h-3.5 w-3.5 opacity-40 text-primary" />
                                                            {format(checkinDate, "MMM d, yyyy")}
                                                        </Button>
                                                    </PopoverTrigger>
                                                    <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
                                                        <Calendar mode="single" selected={checkinDate} onSelect={(d) => { if(d) setCheckinDate(d); setCheckinDateOpen(false); }} initialFocus />
                                                    </PopoverContent>
                                                </Popover>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2">
                                                <div className="space-y-0.5">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Target Status")}</Label>
                                                    <Select value={checkinStatus} onValueChange={setCheckinStatus}>
                                                        <SelectTrigger className="h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl">
                                                            <SelectItem value="Ready to Deploy" className="text-xs py-2">{t("Ready to Deploy")}</SelectItem>
                                                            <SelectItem value="Being Repaired" className="text-xs py-2">{t("Needs Repair")}</SelectItem>
                                                            <SelectItem value="Broken" className="text-xs py-2">{t("Broken / OOS")}</SelectItem>
                                                            <SelectItem value="Missing" className="text-xs py-2">{t("Missing")}</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="space-y-0.5">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Return State")}</Label>
                                                    <Select value={checkinCondition} onValueChange={setCheckinCondition}>
                                                        <SelectTrigger className="h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl">
                                                            <SelectItem value="New" className="text-xs py-2">{t("As New")}</SelectItem>
                                                            <SelectItem value="Good" className="text-xs py-2">{t("Good")}</SelectItem>
                                                            <SelectItem value="Fair" className="text-xs py-2">{t("Fair")}</SelectItem>
                                                            <SelectItem value="Damaged" className="text-xs py-2">{t("Damaged")}</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </div>

                                            <div className="space-y-1.5 pt-1.5 border-t border-slate-50">
                                                <div className="space-y-0.5">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Storage Site *")}</Label>
                                                    <Select value={returnLocation} onValueChange={setReturnLocation}>
                                                        <SelectTrigger className="h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs shadow-sm">
                                                            <SelectValue placeholder={t("Pick vault/site...")} />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                            {locations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs py-2">{l.name}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <div className="space-y-0.5">
                                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Dept. *")}</Label>
                                                        <Select value={returnDepartment} onValueChange={setReturnDepartment}>
                                                            <SelectTrigger className="h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                                                                <SelectValue placeholder={t("Assign Dept...")} />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                                {departments.map(d => <SelectItem key={d.id} value={d.id} className="text-xs py-2">{d.name}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-0.5">
                                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Floor *")}</Label>
                                                        <Select value={returnFloor} onValueChange={setReturnFloor}>
                                                            <SelectTrigger className="h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] shadow-sm">
                                                                <SelectValue placeholder={t("Floor *")} />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                                {floors.map(f => <SelectItem key={f.id} value={f.id} className="text-xs py-2">{f.name}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                </div>
                                                <div className="space-y-0.5">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Evidence Capture")}</Label>
                                                    <input type="file" ref={checkinFileRef} className="hidden" onChange={(e) => setCheckinFile(e.target.files?.[0] || null)} accept="image/*" />
                                                    <Button variant="outline" type="button" onClick={() => checkinFileRef.current?.click()} className="w-full h-8 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-[11px] justify-start border-dashed hover:border-solid hover:bg-white transition-all shadow-sm">
                                                        <ImageIcon className="mr-2 h-3.5 w-3.5 opacity-40 text-primary" />
                                                        <span className="truncate">{checkinFile ? checkinFile.name : t("Log Condition Photo")}</span>
                                                    </Button>
                                                </div>
                                            </div>

                                            <div className="space-y-0.5">
                                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">{t("Recovery Remarks")}</Label>
                                                <Textarea
                                                    placeholder={t("Context for return...")}
                                                    className="min-h-[40px] bg-slate-50/50 border-slate-200 rounded-xl font-medium focus:bg-white transition-all text-xs resize-none p-3 shadow-inner"
                                                    value={checkinNotes}
                                                    onChange={(e) => setCheckinNotes(e.target.value)}
                                                />
                                            </div>

                                            <Button onClick={handleBulkCheckin} disabled={isSubmitting || checkinQueue.length === 0} className="w-full h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-[0.2em] shadow-xl active:scale-95 transition-all mt-1">
                                                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                                {t("Confirm {count} Returns").replace("{count}", String(checkinQueue.length))}
                                            </Button>
                                        </CardContent>
                                    </Card>
                                </div>

                                {/* Queue */}
                                <div className="lg:col-span-2 space-y-5">
                                    <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                                        <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-3 px-8 flex flex-row items-center justify-between">
                                            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{t("Recovery Queue ({count})").replace("{count}", String(checkinQueue.length))}</CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-0">
                                            <div className="overflow-x-auto">
                                                <Table>
                                                    <TableHeader className="bg-slate-50/50 h-10">
                                                        <TableRow className="hover:bg-transparent border-b border-slate-100">
                                                            <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t("Identity")}</TableHead>
                                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t("Current Custodian")}</TableHead>
                                                            <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase text-center">{t("Execution")}</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {checkinQueue.map((asset) => (
                                                            <TableRow key={asset.id} className="group h-16 border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                                                                <TableCell className="px-8">
                                                                    <div className="flex items-center gap-4">
                                                                        <div className="size-10 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm">
                                                                            <img src={asset.image_url || 'https://placehold.co/100'} alt="" className="h-full w-full object-cover" />
                                                                        </div>
                                                                        <div className="flex flex-col gap-0.5 min-w-0">
                                                                            <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors truncate max-w-[240px]">{asset.asset_name || asset.item_name}</span>
                                                                            <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter">TAG: {asset.item_code}</span>
                                                                        </div>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="text-center">
                                                                    <div className="flex justify-center">
                                                                        <Badge variant="default" className="bg-primary/5 text-primary border-none shadow-none text-[9px] font-bold uppercase tracking-widest px-3 py-1">
                                                                            <User className="mr-1.5 h-3 w-3" />
                                                                            {asset.owner}
                                                                        </Badge>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="text-right pr-10">
                                                                    <Button variant="ghost" size="icon" onClick={() => handleRemoveFromList(asset.id)} className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/5">
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                </TableCell>
                                                            </TableRow>
                                                        ))}
                                                        {checkinQueue.length === 0 && (
                                                            <TableRow><TableCell colSpan={3} className="h-48 text-center text-muted-foreground italic font-medium">{t("To use this tab, scan items that are currently deployed to staff.")}</TableCell></TableRow>
                                                        )}
                                                    </TableBody>
                                                </Table>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </div>
                            </div>
                        </TabsContent>
                    </Tabs>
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
