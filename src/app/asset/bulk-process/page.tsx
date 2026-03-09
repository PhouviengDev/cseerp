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
  Upload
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

type ScannedAsset = SparePart & { 
    part_type: PartType;
    locations?: { name: string } | null;
    departments?: { name: string } | null;
};

function BulkProcessContent() {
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
                // Fetch metadata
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
            <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
                {/* Header */}
                <div className="space-y-4">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
                        <Link href="/asset" className="hover:text-primary transition-colors">Inventory</Link>
                        <ChevronRight className="h-3 w-3" />
                        <span className="text-primary">Bulk Action Center</span>
                    </div>
                    
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" size="icon" className="bg-white rounded-xl h-10 w-10 shadow-sm border-slate-200" onClick={() => router.back()}>
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                            <div>
                                <h1 className="text-3xl font-serif font-bold text-slate-900 tracking-tight">Bulk Action Center</h1>
                                <p className="text-slate-500 text-xs font-medium">Configure batch movements for {scannedAssets.length} scanned items.</p>
                            </div>
                        </div>
                    </div>
                </div>

                 {scannedAssets.length > 0 ? (
                    <Tabs defaultValue={checkoutQueue.length > 0 ? "checkout" : "checkin"} className="w-full">
                        <TabsList className="bg-slate-200/50 p-1.5 w-full justify-start rounded-2xl h-14 mb-6">
                            <TabsTrigger value="checkout" className="h-full gap-2 px-8 rounded-xl text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">
                                <ArrowUpRight className="h-4 w-4" /> Deployment ({checkoutQueue.length})
                            </TabsTrigger>
                            <TabsTrigger value="checkin" className="h-full gap-2 px-8 rounded-xl text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all">
                                <ArrowDownLeft className="h-4 w-4" /> Recovery ({checkinQueue.length})
                            </TabsTrigger>
                        </TabsList>

                        {/* Checkout Tab */}
                        <TabsContent value="checkout" className="animate-in fade-in duration-500">
                            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
                                {/* Form */}
                                <div className="space-y-6">
                                    <Card className="rounded-[2rem] border-none shadow-xl bg-white overflow-hidden border-l-4 border-l-success">
                                        <CardHeader className="bg-slate-50/50 p-6 border-b border-slate-100">
                                            <CardTitle className="text-lg font-serif font-bold text-slate-900 flex items-center gap-3">
                                                <div className="size-10 rounded-xl bg-success/10 flex items-center justify-center text-success shadow-inner">
                                                    <ArrowUpRight className="h-5 w-5" />
                                                </div>
                                                Checkout Logic
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-6 space-y-6">
                                            <div className="space-y-3">
                                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Target Participant</Label>
                                                <RadioGroup value={checkoutTo} onValueChange={(v: any) => setCheckoutTo(v)} className="flex items-center gap-6">
                                                    <div className="flex items-center space-x-2">
                                                        <RadioGroupItem value="employee" id="c1" />
                                                        <Label htmlFor="c1" className="text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-2"><User className="h-3.5 w-3.5 opacity-60" /> Staff</Label>
                                                    </div>
                                                    <div className="flex items-center space-x-2">
                                                        <RadioGroupItem value="project" id="c2" />
                                                        <Label htmlFor="c2" className="text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-2"><Briefcase className="h-3.5 w-3.5 opacity-60" /> Project</Label>
                                                    </div>
                                                </RadioGroup>
                                            </div>

                                            {checkoutTo === 'employee' ? (
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Recipient Employee</Label>
                                                    <Popover open={employeeOpen} onOpenChange={setEmployeeOpen}>
                                                        <PopoverTrigger asChild>
                                                            <Button variant="outline" role="combobox" className={cn("w-full justify-between h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs", !selectedEmployee && "text-muted-foreground")}>
                                                                {selectedEmployee || "Search staff..."}
                                                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden">
                                                            <Command>
                                                                <CommandInput placeholder="Type name..." className="h-10" />
                                                                <CommandList>
                                                                    <CommandEmpty>No staff found.</CommandEmpty>
                                                                    <CommandGroup>
                                                                        {employees.map(emp => (
                                                                            <CommandItem key={emp.id} value={emp.name} onSelect={() => { setSelectedEmployee(emp.name); setEmployeeOpen(false); }} className="py-3 px-4 text-xs font-medium">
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
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Allocated Project</Label>
                                                    <Select value={selectedProject} onValueChange={setSelectedProject}>
                                                        <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                            <SelectValue placeholder="Select active project" />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl">
                                                            {projects.map(p => <SelectItem key={p.id} value={p.id} className="text-xs py-3">{p.name}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            )}

                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Deployment Date</Label>
                                                    <Popover open={checkoutDateOpen} onOpenChange={setCheckoutDateOpen}>
                                                        <PopoverTrigger asChild>
                                                            <Button variant="outline" className="w-full h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold text-xs justify-start shadow-sm">
                                                                <CalendarIcon className="mr-2 h-4 w-4 opacity-40 text-primary" />
                                                                {format(checkoutDate, "MMM d, yyyy")}
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
                                                            <Calendar mode="single" selected={checkoutDate} onSelect={(d) => { if(d) setCheckoutDate(d); setCheckoutDateOpen(false); }} initialFocus />
                                                        </PopoverContent>
                                                    </Popover>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Expected Return</Label>
                                                    <Popover open={returnDateOpen} onOpenChange={setReturnDateOpen}>
                                                        <PopoverTrigger asChild>
                                                            <Button variant="outline" className={cn("w-full h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold text-xs justify-start shadow-sm", !expectedReturnDate && "text-muted-foreground")}>
                                                                <Clock className="mr-2 h-4 w-4 opacity-40 text-primary" />
                                                                {expectedReturnDate ? format(expectedReturnDate, "MMM d, yyyy") : "Indefinite"}
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
                                                            <Calendar mode="single" selected={expectedReturnDate} onSelect={(d) => { setExpectedReturnDate(d); setReturnDateOpen(false); }} initialFocus />
                                                        </PopoverContent>
                                                    </Popover>
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Handover Condition</Label>
                                                <Select value={checkoutCondition} onValueChange={setCheckoutCondition}>
                                                    <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent className="rounded-xl border-none shadow-2xl">
                                                        <SelectItem value="New" className="text-xs py-3">New — Mint</SelectItem>
                                                        <SelectItem value="Good" className="text-xs py-3">Good — Normal Wear</SelectItem>
                                                        <SelectItem value="Fair" className="text-xs py-3">Fair — Functional</SelectItem>
                                                        <SelectItem value="Damaged" className="text-xs py-3">Damaged — Warning</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="space-y-4 pt-2 border-t border-slate-50">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Location *</Label>
                                                    <Select value={destLocation} onValueChange={setDestLocation}>
                                                        <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                            <SelectValue placeholder="Select destination site..." />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                            {locations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs py-3">{l.name}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Department *</Label>
                                                        <Select value={destDepartment} onValueChange={setDestDepartment}>
                                                            <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                                <SelectValue placeholder="Dept..." />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                                {departments.map(d => <SelectItem key={d.id} value={d.id} className="text-xs py-3">{d.name}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Floor *</Label>
                                                        <Select value={destFloor} onValueChange={setDestFloor}>
                                                            <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                                <SelectValue placeholder="Floor..." />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                                {floors.map(f => <SelectItem key={f.id} value={f.id} className="text-xs py-3">{f.name}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Evidence</Label>
                                                        <div className="flex items-center gap-2">
                                                            <input type="file" ref={checkoutFileRef} className="hidden" onChange={(e) => setCheckoutFile(e.target.files?.[0] || null)} accept="image/*" />
                                                            <Button variant="outline" type="button" onClick={() => checkoutFileRef.current?.click()} className="w-full h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs justify-start border-dashed hover:border-solid hover:bg-white transition-all">
                                                                <ImageIcon className="mr-2 h-4 w-4 opacity-40 text-primary" />
                                                                <span className="truncate">{checkoutFile ? checkoutFile.name : "Capture Photo"}</span>
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Administrative Notes</Label>
                                                <Textarea
                                                    placeholder="Deployment context..."
                                                    className="min-h-[100px] bg-slate-50/50 border-slate-200 rounded-2xl font-medium focus:bg-white transition-all text-xs resize-none p-4"
                                                    value={checkoutNotes}
                                                    onChange={(e) => setCheckoutNotes(e.target.value)}
                                                />
                                            </div>

                                            <Button onClick={handleBulkCheckout} disabled={isSubmitting || checkoutQueue.length === 0} className="w-full h-14 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-[0.2em] shadow-xl active:scale-95 transition-all mt-4">
                                                {isSubmitting ? <Loader2 className="mr-3 h-5 w-5 animate-spin" /> : <Save className="mr-3 h-5 w-5" />}
                                                Confirm {checkoutQueue.length} Checkouts
                                            </Button>
                                        </CardContent>
                                    </Card>
                                </div>

                                {/* Queue */}
                                <div className="lg:col-span-2 space-y-6">
                                    <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                                        <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-4 px-8 flex flex-row items-center justify-between">
                                            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Deployment Queue ({checkoutQueue.length})</CardTitle>
                                            {checkoutQueue.length === 0 && <Badge variant="outline" className="bg-amber-50 text-amber-600 border-none px-3 py-1 font-bold text-[9px] uppercase">No available items scanned</Badge>}
                                        </CardHeader>
                                        <CardContent className="p-0">
                                            <div className="overflow-x-auto">
                                                <Table>
                                                    <TableHeader className="bg-slate-50/50 h-12">
                                                        <TableRow className="hover:bg-transparent border-b border-slate-100">
                                                            <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Identity</TableHead>
                                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Current Site</TableHead>
                                                            <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Remove</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {checkoutQueue.map((asset) => (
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
                                                        {checkoutQueue.length === 0 && (
                                                            <TableRow><TableCell colSpan={3} className="h-48 text-center text-slate-300 italic font-medium">To use this tab, scan items that are currently in storage.</TableCell></TableRow>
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
                            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
                                {/* Form */}
                                <div className="space-y-6">
                                    <Card className="rounded-[2rem] border-none shadow-xl bg-white overflow-hidden border-l-4 border-l-primary">
                                        <CardHeader className="bg-slate-50/50 p-6 border-b border-slate-100">
                                            <CardTitle className="text-lg font-serif font-bold text-slate-900 flex items-center gap-3">
                                                <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                                                    <ArrowDownLeft className="h-5 w-5" />
                                                </div>
                                                Recovery Logic
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-6 space-y-6">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Receipt Date</Label>
                                                <Popover open={checkinDateOpen} onOpenChange={setCheckinDateOpen}>
                                                    <PopoverTrigger asChild>
                                                        <Button variant="outline" className="w-full h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold text-xs justify-start shadow-sm">
                                                            <CalendarIcon className="mr-2 h-4 w-4 opacity-40 text-primary" />
                                                            {format(checkinDate, "MMM d, yyyy")}
                                                        </Button>
                                                    </PopoverTrigger>
                                                    <PopoverContent className="w-auto p-0 border-none shadow-2xl rounded-2xl overflow-hidden" align="start">
                                                        <Calendar mode="single" selected={checkinDate} onSelect={(d) => { if(d) setCheckinDate(d); setCheckinDateOpen(false); }} initialFocus />
                                                    </PopoverContent>
                                                </Popover>
                                            </div>

                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Inventory State</Label>
                                                    <Select value={checkinStatus} onValueChange={setCheckinStatus}>
                                                        <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl">
                                                            <SelectItem value="Ready to Deploy" className="text-xs py-3">Ready to Deploy</SelectItem>
                                                            <SelectItem value="Being Repaired" className="text-xs py-3">Needs Repair</SelectItem>
                                                            <SelectItem value="Broken" className="text-xs py-3">Broken / OOS</SelectItem>
                                                            <SelectItem value="Missing" className="text-xs py-3">Missing</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Return Condition</Label>
                                                    <Select value={checkinCondition} onValueChange={setCheckinCondition}>
                                                        <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl">
                                                            <SelectItem value="New" className="text-xs py-3">As New</SelectItem>
                                                            <SelectItem value="Good" className="text-xs py-3">Good</SelectItem>
                                                            <SelectItem value="Fair" className="text-xs py-3">Fair</SelectItem>
                                                            <SelectItem value="Damaged" className="text-xs py-3">Damaged</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </div>

                                            <div className="space-y-4 pt-2 border-t border-slate-50">
                                                <div className="space-y-2">
                                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Location *</Label>
                                                    <Select value={returnLocation} onValueChange={setReturnLocation}>
                                                        <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                            <SelectValue placeholder="Pick storage site..." />
                                                        </SelectTrigger>
                                                        <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                            {locations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs py-3">{l.name}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Department *</Label>
                                                        <Select value={returnDepartment} onValueChange={setReturnDepartment}>
                                                            <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                                <SelectValue placeholder="Dept..." />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                                {departments.map(d => <SelectItem key={d.id} value={d.id} className="text-xs py-3">{d.name}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Floor *</Label>
                                                        <Select value={returnFloor} onValueChange={setReturnFloor}>
                                                            <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                                <SelectValue placeholder="Floor..." />
                                                            </SelectTrigger>
                                                            <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                                {floors.map(f => <SelectItem key={f.id} value={f.id} className="text-xs py-3">{f.name}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Evidence</Label>
                                                        <div className="flex items-center gap-2">
                                                            <input type="file" ref={checkinFileRef} className="hidden" onChange={(e) => setCheckinFile(e.target.files?.[0] || null)} accept="image/*" />
                                                            <Button variant="outline" type="button" onClick={() => checkinFileRef.current?.click()} className="w-full h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs justify-start border-dashed hover:border-solid hover:bg-white transition-all">
                                                                <ImageIcon className="mr-2 h-4 w-4 opacity-40 text-primary" />
                                                                <span className="truncate">{checkinFile ? checkinFile.name : "Capture Photo"}</span>
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Administrative Remarks</Label>
                                                <Textarea
                                                    placeholder="Reason for return..."
                                                    className="min-h-[100px] bg-slate-50/50 border-slate-200 rounded-2xl font-medium focus:bg-white transition-all text-xs resize-none p-4"
                                                    value={checkinNotes}
                                                    onChange={(e) => setCheckinNotes(e.target.value)}
                                                />
                                            </div>

                                            <Button onClick={handleBulkCheckin} disabled={isSubmitting || checkinQueue.length === 0} className="w-full h-14 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-[0.2em] shadow-xl active:scale-95 transition-all mt-4">
                                                {isSubmitting ? <Loader2 className="mr-3 h-5 w-5 animate-spin" /> : <Save className="mr-3 h-5 w-5" />}
                                                Confirm {checkinQueue.length} Returns
                                            </Button>
                                        </CardContent>
                                    </Card>
                                </div>

                                {/* Queue */}
                                <div className="lg:col-span-2 space-y-6">
                                    <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                                        <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-4 px-8 flex flex-row items-center justify-between">
                                            <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Recovery Queue ({checkinQueue.length})</CardTitle>
                                            {checkinQueue.length === 0 && <Badge variant="outline" className="bg-amber-50 text-amber-600 border-none px-3 py-1 font-bold text-[9px] uppercase">No deployed items scanned</Badge>}
                                        </CardHeader>
                                        <CardContent className="p-0">
                                            <div className="overflow-x-auto">
                                                <Table>
                                                    <TableHeader className="bg-slate-50/50 h-12">
                                                        <TableRow className="hover:bg-transparent border-b border-slate-100">
                                                            <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Identity</TableHead>
                                                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Custodian</TableHead>
                                                            <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Remove</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {checkinQueue.map((asset) => (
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
                                                                    <div className="flex justify-center">
                                                                        <Badge variant="default" className="bg-primary/10 text-primary border-none shadow-none text-[9px] font-bold uppercase tracking-widest px-3 py-1">
                                                                            <User className="mr-1.5 h-3 w-3" />
                                                                            {asset.owner}
                                                                        </Badge>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="text-right pr-10">
                                                                    <Button variant="ghost" size="icon" onClick={() => handleRemoveFromList(asset.id)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm">
                                                                        <Trash2 className="h-4 w-4" />
                                                                    </Button>
                                                                </TableCell>
                                                            </TableRow>
                                                        ))}
                                                        {checkinQueue.length === 0 && (
                                                            <TableRow><TableCell colSpan={3} className="h-48 text-center text-muted-foreground italic font-medium">To use this tab, scan items that are currently deployed to staff.</TableCell></TableRow>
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
                ) : (
                    <div className="max-w-xl mx-auto w-full pt-12">
                        <Card className="p-12 text-center border-none shadow-2xl bg-white rounded-[2.5rem]">
                            <div className="inline-flex h-20 w-20 items-center justify-center rounded-[2.5rem] bg-slate-50 text-slate-300 mb-6 shadow-inner">
                                <AlertTriangle className="h-10 w-10" />
                            </div>
                            <h2 className="text-2xl font-serif font-bold text-slate-900 mb-2">Queue is Empty</h2>
                            <p className="text-slate-500 font-medium mb-8 leading-relaxed">Please capture asset codes using the multi-scanner to populate this processing center.</p>
                            <Button asChild className="h-12 px-8 rounded-xl font-bold text-xs uppercase tracking-widest shadow-lg bg-slate-900">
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
