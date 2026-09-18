'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { Employee, Location, Department, SparePart, License, Transaction, PartType, LicenseAssignment, Project } from '@/types';
import { TransactionType } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  ArrowLeft, Edit, Trash2, Search, Columns, Filter, Download, PlusCircle, User, MapPin, 
  ArrowUpRight, ArrowDownLeft, MessageSquare, Clock, Layers, Briefcase, History, 
  Image as ImageIcon, ChevronRight, Info, ShieldCheck, Mail, Hash, UserCheck, Ticket, Package,
  Building, ExternalLink
} from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format, formatDistanceToNowStrict } from 'date-fns';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { CheckinForm } from '@/components/CheckinForm';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

type EmployeeDetails = Employee & {
  locations: Location | null;
  departments: Department | null;
  projects: Project | null;
  manager: Employee | null;
};

interface AssignedLicense {
    license: License;
    assignment: LicenseAssignment;
}

const formatCurrency = (amount: number | null | undefined, currency?: string | null) => {
    if (amount == null) amount = 0;
    if (currency === 'LAK') {
        return `${amount.toLocaleString('en-US')} ₭`;
    }
    if (currency === 'THB') {
        return `${amount.toLocaleString('en-US')} ฿`;
    }
    return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function EmployeeDetailSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-6">
          <Skeleton className="size-20 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-24 rounded-xl" />
          <Skeleton className="h-10 w-24 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:order-2"><Skeleton className="h-64 w-full rounded-[2rem]" /></div>
        <div className="lg:col-span-2 lg:order-1"><Skeleton className="h-96 w-full rounded-[2rem]" /></div>
      </div>
    </div>
  );
}

export default function EmployeeDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [employee, setEmployee] = useState<EmployeeDetails | null>(null);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [assignedLicenses, setAssignedLicenses] = useState<AssignedLicense[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [assignmentToUnassign, setAssignmentToUnassign] = useState<LicenseAssignment | null>(null);

  const [isCheckinOpen, setCheckinOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<SparePart | null>(null);
  const [checkinTableName, setCheckinTableName] = useState<PartType>('asset_parts');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const employeeId = params?.id as string;
  const sessionRef = useRef<AuthSession | null>(null);

  const fetchEmployeeData = async () => {
    if (!employeeId) return;
    setLoading(true);
      try {
        const { data, error } = await supabase
          .from('employees')
          .select('*, locations(*), departments(*), manager:manager_id(*)')
          .eq('id', employeeId)
          .single();

        if (error) throw error;
        
        let projectData: Project | null = null;
        if (data.project_id) {
            const { data: proj } = await supabase.from('projects').select('*').eq('id', data.project_id).single();
            projectData = proj;
        }

        setEmployee({ ...data, projects: projectData } as any);
        
        const employeeName = data?.name;
        if (!employeeName) {
            setAssets([]);
            setAssignedLicenses([]);
            setTransactions([]);
            setLoading(false);
            return;
        }

        const [
            {data: assetsData},
            {data: licenseAssignmentsData},
            {data: transactionsData}
        ] = await Promise.all([
            supabase.from('asset_parts').select('*, groups(*, categories(*)), types(*), departments(*), locations(*)').eq('owner', employeeName),
            supabase.from('license_assignments').select('*, licenses(*)').eq('employee_name', employeeName),
            supabase.from('transactions').select('*').eq('requested_by', employeeName).order('created_at', { ascending: false })
        ]);

        setAssets(assetsData || []);
        const detailedAssignments = licenseAssignmentsData
            ?.map((la: any) => ({ license: la.licenses, assignment: la }))
            .filter(item => item.license) as AssignedLicense[] || [];
        setAssignedLicenses(detailedAssignments);
        setTransactions(transactionsData || []);

      } catch (error) {
        toast({ title: 'Error fetching employee data', description: (error as Error).message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
  };

  useEffect(() => {
    const getSession = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (currentSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = currentSession;
        setSession(currentSession);
      }
      if (!currentSession) {
        router.push('/login');
      }
    };
    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (newSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = newSession;
        setSession(newSession);
      }
    });

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (session && employeeId) {
      fetchEmployeeData();
    }
  }, [session, employeeId]);
  
  const handleCheckin = () => {
    fetchEmployeeData();
    setCheckinOpen(false);
    setSelectedAsset(null);
  };
  
  const openCheckinDialog = (item: SparePart, tableName: PartType) => {
    setSelectedAsset(item);
    setCheckinTableName(tableName);
    setCheckinOpen(true);
  };

  const handleUnassignConfirm = async () => {
    if (!assignmentToUnassign || !employee) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email) {
        toast({ title: 'Not authenticated', variant: 'destructive' });
        return;
    }
    try {
        const { error } = await supabase.from('license_assignments').delete().eq('id', assignmentToUnassign.id);
        if (error) throw error;

        const licenseDetails = assignedLicenses.find(l => l.assignment.id === assignmentToUnassign.id)?.license;

        await supabase.from('transactions').insert({
            transaction_type: TransactionType.Receive,
            part_type: 'licenses',
            item_code: assignmentToUnassign.license_id,
            item_name: licenseDetails?.name,
            image_url: licenseDetails?.image_url,
            received_quantity: 1,
            received_by: user.email,
            requested_by: employee.name,
            receiving_datetime: new Date().toISOString(),
            remarks: `License seat returned from ${employee.name}`,
            location_id: licenseDetails?.location_id
        });

        toast({ title: 'Success', description: 'License has been checked in.' });
        fetchEmployeeData();
    } catch (error) {
        toast({ title: 'Error unassigning license', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setAssignmentToUnassign(null);
    }
  };

  const filteredAssets = useMemo(() => {
    return assets.filter(asset =>
      asset.asset_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      asset.serial_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      asset.item_code?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [assets, searchQuery]);

  const paginatedAssets = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredAssets.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredAssets, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredAssets.length / rowsPerPage);

  const DetailRow = ({ label, value, icon: Icon, isMono }: { label: string, value: string | number | null | undefined, icon?: any, isMono?: boolean }) => {
    if (value === null || value === undefined || value === '') return null;
    return (
      <div className="flex justify-between py-3 border-b border-slate-100 last:border-0 items-center">
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
          {Icon && <Icon className="h-3.5 w-3.5 opacity-50" />}
          {label}
        </span>
        <span className={cn("text-sm font-medium text-slate-900", isMono && "font-mono text-xs")}>{value}</span>
      </div>
    );
  };

  if (loading || !session) {
    return <AppLayout session={session}><EmployeeDetailSkeleton /></AppLayout>;
  }

  if (!employee) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center bg-[#F5F2ED] min-h-full">
          <h2 className="text-2xl font-bold mb-4">Employee Not Found</h2>
          <Button asChild className="rounded-xl shadow-sm"><Link href="/data-manage/employees"><ArrowLeft className="mr-2 h-4 w-4" />Back to Employees</Link></Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
        {/* Breadcrumb & Title Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href="/data-manage/employees" className="hover:text-primary transition-colors">Employees</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Show Employee</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="flex items-center gap-6">
              <div className="size-20 rounded-full border bg-white shadow-xl flex items-center justify-center overflow-hidden shrink-0 border-white">
                <div className="size-full bg-primary/5 flex items-center justify-center text-primary font-serif text-3xl font-bold">
                    {employee.name.substring(0, 1)}
                </div>
              </div>
              <div className="space-y-1">
                <h1 className="text-3xl font-serif font-bold text-slate-900 tracking-tight">{employee.name}</h1>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[9px] bg-white border-slate-200 shadow-sm text-slate-500 font-bold tracking-tighter uppercase">ID: {employee.id.substring(0, 8).toUpperCase()}</Badge>
                  {employee.title && <span className="text-sm text-slate-400 font-medium italic">| {employee.title}</span>}
                </div>
              </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <Button variant="outline" className="bg-white rounded-xl shadow-sm h-11 px-5 border-slate-200 font-bold text-xs uppercase tracking-widest text-slate-600">
                <Edit className="mr-2 h-4 w-4" /> Edit Profile
              </Button>
              <Button variant="destructive" className="rounded-xl shadow-lg h-11 px-5 font-bold text-xs uppercase tracking-widest active:scale-95 transition-all">
                <Trash2 className="mr-2 h-4 w-4" /> Delete
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start pb-12">
          {/* Stats Column */}
          <div className="lg:order-2 space-y-6">
             <Card className="rounded-[2rem] border-none shadow-xl bg-white overflow-hidden">
                <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                  <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Inventory Assigned</CardTitle>
                </CardHeader>
                <CardContent className="pt-8 space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-1 group hover:border-primary/20 transition-colors">
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Physical Assets</p>
                            <p className="text-2xl font-bold text-slate-900">{assets.length}</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-1 group hover:border-primary/20 transition-colors">
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Software Licenses</p>
                            <p className="text-2xl font-bold text-slate-900">{assignedLicenses.length}</p>
                        </div>
                    </div>
                    
                    <div className="space-y-4 pt-2 border-t border-slate-50">
                        <div className="flex items-center gap-3">
                            <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center shrink-0">
                                <MapPin className="h-5 w-5 text-primary/60" />
                            </div>
                            <div className="space-y-0.5">
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Primary Location</p>
                                <p className="text-sm font-bold text-slate-900">{employee.locations?.name || 'Unassigned'}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="size-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                                <User className="h-5 w-5 text-amber-600/60" />
                            </div>
                            <div className="space-y-0.5">
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Reporting to</p>
                                <p className="text-sm font-bold text-slate-900">{employee.manager?.name || 'Top Level'}</p>
                            </div>
                        </div>
                    </div>
                </CardContent>
             </Card>
          </div>

          {/* Details Column */}
          <div className="lg:col-span-2 lg:order-1">
            <Tabs defaultValue="about" className="w-full">
              <TabsList className="bg-slate-200/50 p-1 w-full justify-start overflow-x-auto rounded-xl">
                <TabsTrigger value="about" className="gap-2 px-6 rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all"><Info className="h-3.5 w-3.5" /> Identity</TabsTrigger>
                <TabsTrigger value="checkout" className="gap-2 px-6 rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all"><History className="h-3.5 w-3.5" /> Activity Log</TabsTrigger>
                <TabsTrigger value="assets" className="gap-2 px-6 rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all"><Package className="h-3.5 w-3.5" /> Assets ({assets.length})</TabsTrigger>
                <TabsTrigger value="licenses" className="gap-2 px-6 rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:shadow-md transition-all"><Ticket className="h-3.5 w-3.5" /> Licenses ({assignedLicenses.length})</TabsTrigger>
              </TabsList>
              
              <TabsContent value="about" className="mt-6">
                <Card className="rounded-[2rem] border-none shadow-xl bg-white overflow-hidden">
                  <CardContent className="p-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-12">
                        <div>
                            <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-primary mb-6 flex items-center gap-2">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5 rounded-md"><UserCheck className="h-3 w-3 mr-1" />STAFF DATA</Badge>
                            </h4>
                            <div className="space-y-1">
                              <DetailRow label="Display Name" value={employee.name} />
                              <DetailRow label="Official Email" value={employee.email} icon={Mail} />
                              <DetailRow label="Position Title" value={employee.title} />
                              <DetailRow label="Badge ID" value={employee.badge_number} isMono icon={Hash} />
                              <DetailRow label="Onboarded" value={employee.created_at ? format(new Date(employee.created_at), 'PPP') : null} />
                            </div>
                        </div>
                        
                        <div>
                            <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-primary mb-6 flex items-center gap-2">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5 rounded-md"><Layers className="h-3 w-3 mr-1" />ASSIGNMENT</Badge>
                            </h4>
                            <div className="space-y-1">
                              <DetailRow label="Business Unit" value={employee.departments?.name} icon={Building} />
                              <DetailRow label="Cost Center (Project)" value={employee.projects?.name} icon={Briefcase} />
                              <DetailRow label="Workstation" value={employee.locations?.name} icon={MapPin} />
                              <DetailRow label="Supervisor" value={employee.manager?.name} />
                            </div>
                        </div>
                    </div>

                    {employee.notes && (
                        <div className="mt-12 pt-8 border-t border-slate-50">
                            <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-4 flex items-center gap-2">
                              <MessageSquare className="h-3.5 w-3.5" /> Administrative Notes
                            </h4>
                            <p className="bg-slate-50/50 p-6 rounded-2xl text-slate-600 text-sm leading-relaxed border border-slate-100 border-dashed italic whitespace-pre-wrap">
                              "{employee.notes}"
                            </p>
                        </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="checkout" className="mt-6">
                <Card className="border-none shadow-none bg-transparent">
                  <CardContent className="p-0">
                    {transactions.length > 0 ? (
                      <div className="space-y-6 relative before:absolute before:inset-y-0 before:left-[19px] before:w-px before:bg-slate-200">
                        {transactions.map((entry) => {
                          const isIssue = entry.transaction_type === TransactionType.Issue;
                          return (
                            <div key={entry.id} className="relative pl-12 group">
                              <div className={cn(
                                "absolute left-0 top-0 size-10 rounded-full border-4 border-[#F5F2ED] flex items-center justify-center shadow-md z-10 transition-all group-hover:scale-110",
                                isIssue ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-blue-50 text-blue-600 border-blue-100"
                              )}>
                                {isIssue ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownLeft className="h-5 w-5" />}
                              </div>

                              <div className="bg-white border-none shadow-xl rounded-[2rem] p-8 space-y-6 transition-all hover:shadow-2xl">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                  <div className="flex flex-wrap items-center gap-3">
                                    <Badge variant={isIssue ? "destructive" : "success"} className="text-[9px] uppercase font-bold tracking-[0.2em] px-3 py-1 rounded-md border-none shadow-sm">
                                      {isIssue ? 'Checkout' : 'Check-in'}
                                    </Badge>
                                    <span className="text-sm font-bold text-slate-900">
                                      {isIssue ? 'Issued to' : 'Received from'}: <span className="text-primary">{entry.requested_by || 'N/A'}</span>
                                    </span>
                                  </div>
                                  <time className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2 whitespace-nowrap bg-slate-50 px-3 py-1 rounded-full border border-slate-100">
                                    <Clock className="h-3 w-3" />
                                    {format(new Date(entry.created_at), 'PPP p')}
                                  </time>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-[11px] bg-slate-50/50 p-6 rounded-2xl border border-slate-100 border-dashed">
                                  <div className="flex items-center gap-3 text-slate-600 min-w-0">
                                    <div className="size-8 rounded-lg bg-white flex items-center justify-center shadow-sm shrink-0 border border-slate-100"><MapPin className="h-4 w-4 text-primary/40" /></div>
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">Site</span>
                                      <span className="truncate font-bold text-slate-900" title={entry.location_name || 'N/A'}>
                                        {entry.location_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3 text-slate-600 min-w-0">
                                    <div className="size-8 rounded-lg bg-white flex items-center justify-center shadow-sm shrink-0 border border-slate-100"><Briefcase className="h-4 w-4 text-primary/40" /></div>
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">Dept</span>
                                      <span className="truncate font-bold text-slate-900" title={entry.department_name || 'N/A'}>
                                        {entry.department_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3 text-slate-600 min-w-0">
                                    <div className="size-8 rounded-lg bg-white flex items-center justify-center shadow-sm shrink-0 border border-slate-100"><Layers className="h-4 w-4 text-primary/40" /></div>
                                    <div className="flex flex-col truncate">
                                      <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">Floor</span>
                                      <span className="truncate font-bold text-slate-900" title={entry.floor_name || 'N/A'}>
                                        {entry.floor_name || 'N/A'}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-4">
                                  {entry.remarks && (
                                    <div className="flex items-start gap-3 text-sm text-slate-500 italic bg-slate-50 p-4 rounded-xl">
                                      <MessageSquare className="h-4 w-4 text-primary/20 mt-0.5 shrink-0" />
                                      <p className="leading-relaxed">
                                        "{entry.remarks}"
                                      </p>
                                    </div>
                                  )}
                                  
                                  <div className="flex items-center gap-3 text-[10px] font-bold text-slate-400 pt-4 border-t border-slate-100 uppercase tracking-[0.2em]">
                                    <div className="size-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 border border-slate-200">
                                      {(entry.issued_by || entry.received_by || 'S').substring(0, 1).toUpperCase()}
                                    </div>
                                    <span>Audit logged by: <span className="text-slate-900">{entry.issued_by || entry.received_by || 'System'}</span></span>
                                  </div>
                                </div>

                                {entry.photo_url && (
                                  <div className="pt-2">
                                    <a 
                                      href={entry.photo_url} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="group relative inline-block rounded-2xl overflow-hidden border border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-200 bg-slate-100"
                                    >
                                      <img 
                                        src={entry.photo_url} 
                                        alt="Evidence" 
                                        className="h-28 w-44 sm:h-32 sm:w-52 object-cover rounded-2xl group-hover:scale-105 transition-transform duration-300"
                                      />
                                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2.5">
                                        <span className="text-[11px] font-bold text-white flex items-center gap-1.5 drop-shadow-sm">
                                          <ExternalLink className="size-3.5" />
                                          <span>View Full Image</span>
                                        </span>
                                      </div>
                                    </a>
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-24 bg-white/50 border-2 border-dashed border-slate-200 rounded-[2.5rem] shadow-sm">
                        <div className="size-20 rounded-[2rem] bg-white shadow-xl flex items-center justify-center mx-auto mb-6 border border-slate-100">
                          <History className="h-10 w-10 text-slate-200" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900">No Historical Data</h3>
                        <p className="text-sm text-slate-400 max-w-[320px] mx-auto mt-3 leading-relaxed font-medium">
                          Handover tracking will automatically initialize once assets are assigned to this member.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="assets" className="mt-6">
                <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                  <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                    <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Assigned Equipment</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50/50">
                        <TableRow className="hover:bg-transparent border-b h-14">
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest px-8">Image</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Tag ID</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Description</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Site</TableHead>
                          <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {assets.length > 0 ? (
                          assets.map((asset) => (
                            <TableRow key={asset.id} className="hover:bg-slate-50/50 transition-colors border-b border-slate-50 h-20">
                              <TableCell className="px-8">
                                <Link href={`/asset/${asset.id}`}>
                                    <div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm transition-transform hover:scale-105">
                                        <img src={asset.image_url || 'https://placehold.co/100'} alt={asset.item_name} className="h-full w-full object-cover" />
                                    </div>
                                </Link>
                              </TableCell>
                              <TableCell className="text-xs font-mono font-bold text-slate-400 uppercase">{asset.item_code}</TableCell>
                              <TableCell>
                                <div className="flex flex-col">
                                    <Link href={`/asset/${asset.id}`} className="text-sm font-bold text-slate-900 hover:text-primary transition-colors">{asset.item_name}</Link>
                                    <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{asset.groups?.name || 'General Asset'}</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-xs font-medium text-slate-600">{asset.locations?.name || '—'}</TableCell>
                              <TableCell className="text-right pr-8">
                                <Button variant="outline" size="sm" onClick={() => openCheckinDialog(asset, 'asset_parts')} className="h-9 px-4 rounded-xl border-blue-200 bg-blue-50/50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 font-bold text-[10px] uppercase tracking-widest transition-all shadow-sm">
                                    Return
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={5} className="h-48 text-center text-slate-300 font-bold uppercase tracking-[0.2em] italic text-xs">No assets assigned.</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="licenses" className="mt-6">
                <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
                  <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                    <CardTitle className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Software Entitlements</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50/50">
                        <TableRow className="hover:bg-transparent border-b h-14">
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest px-8">Identity</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">License Key</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Allocated</TableHead>
                          <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest">Revoke</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {assignedLicenses.length > 0 ? (
                          assignedLicenses.map(({ license, assignment }) => (
                            <TableRow key={assignment.id} className="hover:bg-slate-50/50 transition-colors border-b border-slate-50 h-20">
                              <TableCell className="px-8">
                                <div className="flex flex-col">
                                    <Link href={`/asset/licenses/${license.id}`} className="text-sm font-bold text-slate-900 hover:text-primary transition-colors">{license.name}</Link>
                                    <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{license.product}</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-xs font-mono font-bold text-slate-400">{license.license_key || '—'}</TableCell>
                              <TableCell className="text-[11px] font-medium text-slate-500">{format(new Date(assignment.created_at), 'MMM d, yyyy')}</TableCell>
                              <TableCell className="text-right pr-8">
                                <Button variant="ghost" size="icon" onClick={() => setAssignmentToUnassign(assignment)} className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={4} className="h-48 text-center text-slate-300 font-bold uppercase tracking-[0.2em] italic text-xs">No licenses assigned.</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      {/* Overlays */}
      {selectedAsset && (
        <Dialog open={isCheckinOpen} onOpenChange={setCheckinOpen}>
            <DialogContent className="max-w-3xl max-h-[90vh] rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
              <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Return to Inventory</DialogTitle>
                  <DialogDescription className="text-slate-500 font-medium">Check hardware back into inventory from <span className="text-primary font-bold">{employee.name}</span></DialogDescription>
                </DialogHeader>
              </div>
              <div className="p-8 overflow-y-auto flex-1">
                <CheckinForm part={selectedAsset} onCheckin={handleCheckin} tableName={checkinTableName} />
              </div>
            </DialogContent>
        </Dialog>
      )}
      
      <AlertDialog open={!!assignmentToUnassign} onOpenChange={() => setAssignmentToUnassign(null)}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Revoke License Seat?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This will check in the software license from <strong>{employee.name}</strong>. The seat will immediately become available for another staff member.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUnassignConfirm} className="rounded-2xl h-12 px-8 bg-slate-900 text-white hover:bg-slate-800 font-bold shadow-lg shadow-slate-900/20">Confirm Check-in</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
