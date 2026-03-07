'use client';

import { useEffect, useState, useMemo } from 'react';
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
  ArrowUpRight, ArrowDownLeft, MessageSquare, Clock, Layers, Briefcase, History, Image as ImageIcon 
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
    <div className="p-4 sm:p-8 space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="flex justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <Skeleton className="h-96 w-full" />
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

  const fetchEmployeeData = async () => {
    if (!session || !employeeId) return;
    setLoading(true);
      try {
        const { data, error } = await supabase
          .from('employees')
          .select('*, locations(*), departments(*), manager:manager_id(*)')
          .eq('id', employeeId)
          .single();

        if (error) throw error;
        
        // Manual join for project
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
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
      }
    };
    getSession();
  }, [router]);

  useEffect(() => {
    if (session && employeeId) {
      fetchEmployeeData();
    }
  }, [session, employeeId]);
  
  const getPartLink = (item: Transaction) => {
    if (!item.item_code) return '#';
    switch(item.part_type) {
      case 'asset_parts': return `/asset/products/${item.item_code}`; 
      case 'accessories': return `/asset/accessories/${item.item_code}`;
      case 'components': return `/asset/components/${item.item_code}`;
      case 'licenses': return `/asset/licenses/${item.item_code}`;
      default: return '#';
    }
  };
  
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

  if (loading || !session) {
    return <AppLayout session={session}><EmployeeDetailSkeleton /></AppLayout>;
  }

  if (!employee) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Employee Not Found</h2>
          <Button asChild className="mt-4"><Link href="/data-manage/employees"><ArrowLeft className="mr-2 h-4 w-4" />Back to Employees</Link></Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4">
        <div className="text-sm text-muted-foreground">
          <Link href="/data-manage/employees" className="hover:underline">Employees</Link>
          <span className="mx-2">/</span>
          <span>Show Employee</span>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div>
            <h1 className="text-3xl font-bold">{employee.name}</h1>
            <p className="text-muted-foreground">Overview per {format(new Date(), 'PPP p')}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled>&lt; Bulk Checkin All</Button>
            <Button variant="outline"><Edit className="mr-2 h-4 w-4" /> Edit</Button>
            <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
          </div>
        </div>

        <Tabs defaultValue="about">
          <TabsList>
            <TabsTrigger value="about">About</TabsTrigger>
            <TabsTrigger value="checkout">Checkout Log</TabsTrigger>
            <TabsTrigger value="assets">Assets ({assets.length})</TabsTrigger>
            <TabsTrigger value="consumables">Consumables (0)</TabsTrigger>
            <TabsTrigger value="licenses">Licenses ({assignedLicenses.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="about" className="mt-4">
            <Card>
              <CardHeader><CardTitle>About Employee</CardTitle></CardHeader>
              <CardContent>
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 text-sm">
                  <div>
                    <h4 className="font-semibold mb-2 text-lg">Details</h4>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Email Address</span><span className="font-medium text-primary">{employee.email}</span></div>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Title</span><span className="font-medium">{employee.title || '-'}</span></div>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Notes</span><span className="font-medium">{employee.notes || '-'}</span></div>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Badge Number</span><span className="font-medium">{employee.badge_number || '-'}</span></div>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Created</span><span className="font-medium">{format(new Date(employee.created_at), 'PPP')}</span></div>
                    <div className="flex justify-between py-1.5 border-b"><span className="text-muted-foreground">Updated</span><span className="font-medium">{format(new Date(employee.created_at), 'PPP')}</span></div>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2 text-lg text-transparent select-none">.</h4>
                    <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Project</span><div className="flex items-center gap-2"><span className="font-medium text-primary">{employee.projects?.name || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                    <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Department</span><div className="flex items-center gap-2"><span className="font-medium text-primary">{employee.departments?.name || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                    <div className="flex justify-between items-center py-1.5 border-b"><span className="text-muted-foreground">Manager</span><div className="flex items-center gap-2"><span className="font-medium text-primary">{employee.manager?.name || '-'}</span><Button variant="link" size="sm" className="p-0 h-auto text-xs">Edit</Button></div></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="checkout" className="mt-4">
            <Card className="border-none shadow-none bg-transparent">
              <CardContent className="p-0">
                {transactions.length > 0 ? (
                  <div className="space-y-6 relative before:absolute before:inset-y-0 before:left-[19px] before:w-px before:bg-muted-foreground/20">
                    {transactions.map((entry) => {
                      const isIssue = entry.transaction_type === TransactionType.Issue;
                      return (
                        <div key={entry.id} className="relative pl-12 group">
                          {/* Timeline Dot/Icon */}
                          <div className={cn(
                            "absolute left-0 top-0 size-10 rounded-full border-4 border-background flex items-center justify-center shadow-sm z-10 transition-all group-hover:scale-110 group-hover:shadow-md",
                            isIssue ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-blue-50 text-blue-600 border-blue-100"
                          )}>
                            {isIssue ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownLeft className="h-5 w-5" />}
                          </div>

                          <div className="bg-card border rounded-xl p-5 shadow-sm space-y-4 transition-all hover:shadow-md hover:border-primary/20">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant={isIssue ? "destructive" : "success"} className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5">
                                  {isIssue ? 'Checkout' : 'Check-in'}
                                </Badge>
                                <span className="text-sm font-semibold">
                                  {isIssue ? 'Issued to' : 'Received from'}: <span className="text-primary">{entry.requested_by || 'N/A'}</span>
                                </span>
                              </div>
                              <time className="text-xs text-muted-foreground flex items-center gap-1.5 font-medium whitespace-nowrap">
                                <Clock className="h-3.5 w-3.5" />
                                {format(new Date(entry.created_at), 'PPP p')}
                              </time>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] bg-muted/30 p-3 rounded-lg border border-dashed border-muted-foreground/20">
                              <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                                <div className="flex flex-col truncate">
                                  <span className="text-[9px] uppercase font-bold opacity-50">Location</span>
                                  <span className="truncate font-medium" title={entry.location_name || 'N/A'}>
                                    {entry.location_name || 'N/A'}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 text-muted-foreground border-t sm:border-t-0 sm:border-l sm:pl-4 min-w-0 pt-2 sm:pt-0">
                                <Briefcase className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                                <div className="flex flex-col truncate">
                                  <span className="text-[9px] uppercase font-bold opacity-50">Department</span>
                                  <span className="truncate font-medium" title={entry.department_name || 'N/A'}>
                                    {entry.department_name || 'N/A'}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 text-muted-foreground border-t sm:border-t-0 sm:border-l sm:pl-4 min-w-0 pt-2 sm:pt-0">
                                <Layers className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                                <div className="flex flex-col truncate">
                                  <span className="text-[9px] uppercase font-bold opacity-50">Floor</span>
                                  <span className="truncate font-medium" title={entry.floor_name || 'N/A'}>
                                    {entry.floor_name || 'N/A'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-3">
                              {entry.remarks && (
                                <div className="flex items-start gap-2 text-sm">
                                  <MessageSquare className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                                  <p className="leading-relaxed text-muted-foreground italic">
                                    "{entry.remarks}"
                                  </p>
                                </div>
                              )}
                              
                              <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1 border-t border-muted-foreground/5">
                                <div className="size-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold">
                                  {(entry.issued_by || entry.received_by || 'S').substring(0, 1).toUpperCase()}
                                </div>
                                <span>Logged by: <span className="font-medium text-foreground">{entry.issued_by || entry.received_by || 'System'}</span></span>
                              </div>
                            </div>

                            {entry.photo_url && (
                              <div className="pt-1">
                                <a 
                                  href={entry.photo_url} 
                                  target="_blank" 
                                  rel="noopener noreferrer" 
                                  className="inline-flex items-center gap-2 text-[11px] font-bold text-primary hover:bg-primary/10 px-3 py-1.5 rounded-lg border border-primary/10 transition-all active:scale-95"
                                >
                                  <ImageIcon className="h-3.5 w-3.5" />
                                  View Evidence Attachment
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="text-center py-20 bg-card border border-dashed rounded-2xl">
                    <div className="size-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
                      <History className="h-8 w-8 text-muted-foreground/30" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">No Checkout History</h3>
                    <p className="text-sm text-muted-foreground max-w-[280px] mx-auto mt-2 leading-relaxed">
                      When assets are deployed to this employee, the activity trail will be automatically tracked here.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="assets" className="mt-4">
             <Card>
                <CardHeader>
                    <CardTitle>Assets ({assets.length})</CardTitle>
                    <div className="text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                       <Badge variant="secondary" className="mr-2">Deployed: {assets.length}</Badge>
                       <Badge variant="outline">Available: 0</Badge>
                      </div>
                    </div>
                     <div className="flex items-center gap-2 pt-2">
                        <div className="relative flex-grow">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-10"
                            />
                        </div>
                        <Button variant="outline" disabled><Edit className="mr-2 h-4 w-4"/>Bulk Edit</Button>
                        <Button variant="outline" disabled><Columns className="mr-2 h-4 w-4"/>Columns</Button>
                        <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4"/>Filter</Button>
                        <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
                        <Button disabled><PlusCircle className="mr-2 h-4 w-4"/>New</Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead><Checkbox /></TableHead>
                                    <TableHead>Image</TableHead>
                                    <TableHead>Item Code</TableHead>
                                    <TableHead>Item Name</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Checkout/in</TableHead>
                                    <TableHead>Asset Name</TableHead>
                                    <TableHead>Serial</TableHead>
                                    <TableHead>Warranty</TableHead>
                                    <TableHead>End of Life Date</TableHead>
                                    <TableHead>Order Number</TableHead>
                                    <TableHead>Purchase Date</TableHead>
                                    <TableHead>Purchase Cost</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Category</TableHead>
                                    <TableHead>Group</TableHead>
                                    <TableHead>Manufacturer</TableHead>
                                    <TableHead>Supplier</TableHead>
                                    <TableHead>Depreciation</TableHead>
                                    <TableHead>Location</TableHead>
                                    <TableHead>Department</TableHead>
                                    <TableHead>Notes</TableHead>
                                    <TableHead>CPU</TableHead>
                                    <TableHead>GPU</TableHead>
                                    <TableHead>OS</TableHead>
                                    <TableHead>RAM</TableHead>
                                    <TableHead>Screen Size</TableHead>
                                    <TableHead>Storage</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {paginatedAssets.length > 0 ? paginatedAssets.map(asset => {
                                    const warrantyDate = asset.warranty_expiry ? new Date(asset.warranty_expiry) : null;
                                    const eolDate = asset.end_of_life_date ? new Date(asset.end_of_life_date) : null;
                                    return (
                                    <TableRow key={asset.id}>
                                        <TableCell><Checkbox /></TableCell>
                                        <TableCell><img src={asset.image_url || 'https://placehold.co/60'} alt={asset.item_name || 'Asset'} className="w-10 h-10 object-cover rounded-md" /></TableCell>
                                        <TableCell>{asset.item_code}</TableCell>
                                        <TableCell>{asset.item_name}</TableCell>
                                        <TableCell><Badge variant="default">Deployed to {employee.name}</Badge></TableCell>
                                        <TableCell><Button variant="secondary" size="sm" onClick={() => openCheckinDialog(asset, 'asset_parts')}>&lt;</Button></TableCell>
                                        <TableCell>{asset.asset_name || '-'}</TableCell>
                                        <TableCell>{asset.serial_number || '-'}</TableCell>
                                        <TableCell>{warrantyDate ? formatDistanceToNowStrict(warrantyDate, { addSuffix: true }) : 'N/A'}</TableCell>
                                        <TableCell>{eolDate ? formatDistanceToNowStrict(eolDate, { addSuffix: true }) : 'N/A'}</TableCell>
                                        <TableCell>{asset.order_number || '-'}</TableCell>
                                        <TableCell>{asset.purchase_date ? format(new Date(asset.purchase_date), 'PPP') : '-'}</TableCell>
                                        <TableCell>{formatCurrency(asset.purchase_value, asset.original_currency)}</TableCell>
                                        <TableCell>{asset.types?.name || '-'}</TableCell>
                                        <TableCell>{asset.groups?.categories?.name || '-'}</TableCell>
                                        <TableCell>{asset.groups?.name || '-'}</TableCell>
                                        <TableCell>{asset.manufacturer || '-'}</TableCell>
                                        <TableCell>{asset.supplier || '-'}</TableCell>
                                        <TableCell>{asset.depreciation ? `${asset.depreciation}%` : '-'}</TableCell>
                                        <TableCell>{asset.locations?.name || '-'}</TableCell>
                                        <TableCell>{asset.departments?.name || '-'}</TableCell>
                                        <TableCell>{asset.notes || '-'}</TableCell>
                                        <TableCell>{asset.cpu || '-'}</TableCell>
                                        <TableCell>{asset.gpu || '-'}</TableCell>
                                        <TableCell>{asset.operating_system || '-'}</TableCell>
                                        <TableCell>{asset.ram || '-'}</TableCell>
                                        <TableCell>{asset.screen_size || '-'}</TableCell>
                                        <TableCell>{asset.storage_size || '-'}</TableCell>
                                    </TableRow>
                                    );
                                }) : (
                                    <TableRow>
                                        <TableCell colSpan={28} className="h-24 text-center">No assets checked out to this employee.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                    <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground bg-muted/20 p-4 rounded-xl border">
                        <div className="flex items-center gap-4">
                            <span>Page {page} of {totalPages || 1}</span>
                            <div className="flex items-center gap-2">
                                <span>Rows:</span>
                                <Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}>
                                    <SelectTrigger className="w-20 h-8"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                    <SelectItem value="10">10</SelectItem>
                                    <SelectItem value="20">20</SelectItem>
                                    <SelectItem value="50">50</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
                            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Next</Button>
                        </div>
                    </div>
                </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="consumables" className="mt-4"><Card><CardHeader><CardTitle>Consumables</CardTitle></CardHeader><CardContent><p className="text-muted-foreground">No consumables checked out to this employee.</p></CardContent></Card></TabsContent>
           <TabsContent value="licenses" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Licenses</CardTitle>
                <div className="flex justify-start pt-2">
                  <Button variant="secondary" disabled>&lt; Bulk Checkin All</Button>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>LICENSE</TableHead>
                      <TableHead>CHECKOUT DATE</TableHead>
                      <TableHead>USER</TableHead>
                      <TableHead>NOTES</TableHead>
                      <TableHead>CHECKIN</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assignedLicenses.length > 0 ? (
                      assignedLicenses.map(({ license, assignment }) => {
                        const checkoutTx = transactions
                          .filter(tx => tx.transaction_type === TransactionType.Issue && tx.item_code === license.id)
                          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];

                        return (
                          <TableRow key={assignment.id}>
                            <TableCell>
                              <Link href={`/asset/licenses/${license.id}`} className="font-medium text-primary hover:underline">
                                {license.name}
                              </Link>
                            </TableCell>
                            <TableCell>{checkoutTx ? format(new Date(checkoutTx.created_at), 'PPP') : 'N/A'}</TableCell>
                            <TableCell>{checkoutTx?.issued_by || 'N/A'}</TableCell>
                            <TableCell>{checkoutTx?.remarks || '-'}</TableCell>
                            <TableCell>
                              <Button size="sm" onClick={() => setAssignmentToUnassign(assignment)}>&lt;</Button>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center">
                          No licenses assigned to this employee.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

       {selectedAsset && (
        <Dialog open={isCheckinOpen} onOpenChange={setCheckinOpen}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Check-in {checkinTableName === 'asset_parts' ? 'Asset' : 'Accessory'}: {selectedAsset.item_name}</DialogTitle>
                <DialogDescription>Review the current checkout details and check the item back into inventory.</DialogDescription>
              </DialogHeader>
              <CheckinForm part={selectedAsset} onCheckin={handleCheckin} tableName={checkinTableName} />
            </DialogContent>
        </Dialog>
      )}
      
      <AlertDialog open={!!assignmentToUnassign} onOpenChange={() => setAssignmentToUnassign(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will check in the license from {employee.name}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUnassignConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Check-in</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
