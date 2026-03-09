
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
  ScanLine
} from 'lucide-react';
import Link from 'next/link';
import type { SparePart, PartType, Location, Department, Project, Employee } from '@/types';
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

type ScannedAsset = SparePart & { part_type: PartType };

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
    
    // Form State for Bulk Checkout
    const [checkoutTo, setCheckoutTo] = useState<'employee' | 'project'>('employee');
    const [selectedEmployee, setSelectedEmployee] = useState('');
    const [selectedProject, setSelectedProject] = useState('');
    const [checkoutDate, setCheckoutDate] = useState<Date>(new Date());
    const [expectedReturnDate, setExpectedReturnDate] = useState<Date | undefined>(undefined);
    const [condition, setCondition] = useState('Good');
    const [destinationLocation, setDestinationLocation] = useState('');
    const [destinationDepartment, setDestinationDepartment] = useState('');
    const [notes, setNotes] = useState('');
    
    const [employeeOpen, setEmployeeOpen] = useState(false);
    const [checkoutDateOpen, setCheckoutDateOpen] = useState(false);
    const [returnDateOpen, setReturnDateOpen] = useState(false);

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
                const [locRes, deptRes, projRes, empRes] = await Promise.all([
                    supabase.from('locations').select('*').order('name'),
                    supabase.from('departments').select('*').order('name'),
                    supabase.from('projects').select('*').order('name'),
                    supabase.from('employees').select('*').order('name')
                ]);

                setLocations(locRes.data || []);
                setDepartments(deptRes.data || []);
                setProjects(projRes.data || []);
                setEmployees(empRes.data || []);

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

    const handleRemoveFromList = (id: string) => {
        setScannedAssets(prev => prev.filter(a => a.id !== id));
    };

    const handleBulkCheckout = async () => {
        if (scannedAssets.length === 0) return;
        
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

            const updates = scannedAssets.map(async (asset) => {
                const updateData: any = {
                    owner: ownerName,
                    status: 'Deployed',
                    location_id: destinationLocation || asset.location_id,
                    department_id: destinationDepartment || asset.department_id,
                    condition: condition,
                    notes: notes || asset.notes,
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
                    remarks: `Bulk deployment. ${notes}`.trim(),
                    condition: condition,
                    location_id: destinationLocation || asset.location_id,
                    user_id: user.id
                });

                if (txError) throw txError;
            });

            await Promise.all(updates);
            toast({ title: 'Bulk Deployment Successful', description: `${scannedAssets.length} assets have been checked out.` });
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
                        <span className="text-primary">Bulk Scanned Actions</span>
                    </div>
                    
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" size="icon" className="bg-white rounded-xl h-10 w-10 shadow-sm border-slate-200" onClick={() => router.back()}>
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                            <div>
                                <h1 className="text-3xl font-serif font-bold text-slate-900 tracking-tight">Bulk Action Center</h1>
                                <p className="text-slate-500 text-xs font-medium">Configure and confirm batch movements for scanned inventory.</p>
                            </div>
                        </div>
                    </div>
                </div>

                 {scannedAssets.length > 0 ? (
                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
                        {/* Deployment Parameters Form */}
                        <div className="space-y-6">
                            <Card className="rounded-[2rem] border-none shadow-xl bg-white overflow-hidden border-l-4 border-l-primary">
                                <CardHeader className="bg-slate-50/50 p-6 border-b border-slate-100">
                                    <div className="flex items-center gap-3">
                                        <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                                            <ArrowUpRight className="h-5 w-5" />
                                        </div>
                                        <CardTitle className="text-lg font-serif font-bold text-slate-900">Checkout Configuration</CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6 space-y-6">
                                    {/* Destination Type */}
                                    <div className="space-y-3">
                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Target Participant</Label>
                                        <RadioGroup value={checkoutTo} onValueChange={(v: any) => setCheckoutTo(v)} className="flex items-center gap-6">
                                            <div className="flex items-center space-x-2">
                                                <RadioGroupItem value="employee" id="r1" />
                                                <Label htmlFor="r1" className="text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-2"><User className="h-3.5 w-3.5 opacity-60" /> Staff</Label>
                                            </div>
                                            <div className="flex items-center space-x-2">
                                                <RadioGroupItem value="project" id="r2" />
                                                <Label htmlFor="r2" className="text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-2"><Briefcase className="h-3.5 w-3.5 opacity-60" /> Project</Label>
                                            </div>
                                        </RadioGroup>
                                    </div>

                                    {/* Recipient Selector */}
                                    {checkoutTo === 'employee' ? (
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Assigned Employee</Label>
                                            <Popover open={employeeOpen} onOpenChange={setEmployeeOpen}>
                                                <PopoverTrigger asChild>
                                                    <Button variant="outline" role="combobox" className={cn("w-full justify-between h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs", !selectedEmployee && "text-muted-foreground")}>
                                                        {selectedEmployee || "Search employee..."}
                                                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                    </Button>
                                                </PopoverTrigger>
                                                <PopoverContent className="w-[--radix-popover-trigger-width] p-0 border-none shadow-2xl rounded-2xl overflow-hidden">
                                                    <Command>
                                                        <CommandInput placeholder="Type name..." className="h-10" />
                                                        <CommandList>
                                                            <CommandEmpty>No employees found.</CommandEmpty>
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
                                            <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Target Project</Label>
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

                                    {/* Dates */}
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Checkout Date</Label>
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

                                    {/* Condition */}
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Handover Condition</Label>
                                        <Select value={condition} onValueChange={setCondition}>
                                            <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl border-none shadow-2xl">
                                                <SelectItem value="New" className="text-xs py-3">New — Mint</SelectItem>
                                                <SelectItem value="Good" className="text-xs py-3">Good — Working</SelectItem>
                                                <SelectItem value="Fair" className="text-xs py-3">Fair — Functional</SelectItem>
                                                <SelectItem value="Damaged" className="text-xs py-3">Damaged — Warning</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {/* Logistics Updates */}
                                    <div className="space-y-4 pt-2 border-t border-slate-50">
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Site update (Optional)</Label>
                                            <Select value={destinationLocation} onValueChange={setDestinationLocation}>
                                                <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                    <SelectValue placeholder="Keep current site..." />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                    {locations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs py-3">{l.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Department update (Optional)</Label>
                                            <Select value={destinationDepartment} onValueChange={setDestinationDepartment}>
                                                <SelectTrigger className="h-11 bg-slate-50/50 border-slate-200 rounded-xl font-bold px-4 text-xs">
                                                    <SelectValue placeholder="Keep current unit..." />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl border-none shadow-2xl max-h-[200px]">
                                                    {departments.map(d => <SelectItem key={d.id} value={d.id} className="text-xs py-3">{d.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    {/* Remarks */}
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Administrative Notes </Label>
                                        <Textarea
                                            placeholder="Document reason for bulk issuance..."
                                            className="min-h-[100px] bg-slate-50/50 border-slate-200 rounded-2xl font-medium focus:bg-white transition-all text-xs resize-none p-4"
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                        />
                                    </div>

                                    {/* Action Button */}
                                    <Button
                                        onClick={handleBulkCheckout}
                                        disabled={isSubmitting || scannedAssets.length === 0}
                                        className="w-full h-14 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-[0.2em] shadow-xl active:scale-95 transition-all mt-4"
                                    >
                                        {isSubmitting ? <Loader2 className="mr-3 h-5 w-5 animate-spin" /> : <Save className="mr-3 h-5 w-5" />}
                                        Finalize Batch Deployment
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Scanned Assets Table */}
                        <div className="lg:col-span-2 space-y-6">
                            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                                <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-4 px-8">
                                    <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500 ">
                                        Captured Queue ({scannedAssets.length} Assets)
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-slate-50/50 h-12">
                                                <TableRow className="hover:bg-transparent border-b border-slate-100">
                                                    <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Identity</TableHead>
                                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Status Context</TableHead>
                                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Current Site</TableHead>
                                                    <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Remove</TableHead>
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
                                                                <div className="space-y-1">
                                                                    <Badge variant="default" className="bg-primary/10 text-primary border-none shadow-none text-[9px] font-bold uppercase tracking-widest px-2.5 py-1">
                                                                        <User className="mr-1.5 h-3 w-3" />
                                                                        {asset.owner}
                                                                    </Badge>
                                                                    <p className="text-[10px] text-slate-400 font-medium ml-1">Must return first</p>
                                                                </div>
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

                            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 bg-amber-50 rounded-[2rem] border border-amber-100 border-dashed">
                                <div className="space-y-1 text-center sm:text-left px-2">
                                    <h3 className="text-lg font-bold text-amber-900 tracking-tight">Need to Check-in?</h3>
                                    <p className="text-amber-700/60 text-xs font-medium">To return these items to storage, use the regular check-in flow.</p>
                                </div>
                                <Button
                                    className="h-12 rounded-xl bg-white text-amber-900 hover:bg-amber-100 border-amber-200 font-bold text-xs uppercase tracking-widest px-8 active:scale-95 transition-all shadow-sm"
                                    onClick={() => {
                                        const ids = scannedAssets.map(a => a.id).join(',');
                                        router.push(`/asset/bulk-checkin?ids=${ids}`);
                                    }}
                                >
                                    <ArrowDownLeft className="mr-3 h-5 w-5" />
                                    Go to Bulk Check-in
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
