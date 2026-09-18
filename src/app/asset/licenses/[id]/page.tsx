
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { License, Category, Supplier, Location, Department, LicenseAssignment, Transaction, LicenseAttachment } from '@/types';
import { TransactionType } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  ArrowLeft, Edit, Trash2, Download, User, Monitor, Search, Upload, 
  Link as LinkIcon, DownloadCloud, Loader2, ChevronRight, 
  KeyRound, Users, ShieldCheck, Banknote, Building, Package, 
  Info, History, PlusCircle, MessageSquare, Clock, Layout, ExternalLink
} from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { Progress } from '@/components/ui/progress';
import { AssignLicenseDialog } from '@/components/AssignLicenseDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

type LicenseDetails = License & {
  categories: Category | null;
  locations: Location | null;
  departments: Department | null;
  assignments: LicenseAssignment[];
  attachments: LicenseAttachment[];
};

function LicenseDetailSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-6">
          <Skeleton className="size-20 rounded-2xl" />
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

export default function LicenseDetailPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [license, setLicense] = useState<LicenseDetails | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isCheckoutOpen, setCheckoutOpen] = useState(false);
  const [assignmentToUnassign, setAssignmentToUnassign] = useState<LicenseAssignment | null>(null);
  
  // Attachment states
  const [isUploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [uploadNotes, setUploadNotes] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [attachmentToDelete, setAttachmentToDelete] = useState<LicenseAttachment | null>(null);

  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const licenseId = params.id as string;

  const fetchLicenseData = async () => {
    if (!licenseId) return;
    setLoading(true);
    try {
      // Fetch License with assignments, transactions and attachments
      const [licenseRes, transactionsRes, attachmentsRes] = await Promise.all([
        supabase
          .from('licenses')
          .select('*, assignments:license_assignments(*)')
          .eq('id', licenseId)
          .single(),
        supabase
          .from('transactions')
          .select('*')
          .eq('item_code', licenseId)
          .eq('part_type', 'licenses')
          .order('created_at', { ascending: false }),
        supabase
          .from('license_attachments')
          .select('*')
          .eq('license_id', licenseId)
          .order('created_at', { ascending: false })
      ]);
      
      if (licenseRes.error) throw licenseRes.error;
      
      setLicense({
        ...licenseRes.data,
        attachments: attachmentsRes.data || []
      } as any);
      
      setTransactions(transactionsRes.data || []);

    } catch (error) {
      toast({
        title: 'Error fetching license details',
        description: (error as Error).message,
        variant: 'destructive',
      });
      setLicense(null);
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
    if (session && licenseId) {
      fetchLicenseData();
    }
  }, [session, licenseId]);

  const handleAssignmentChanged = () => {
    fetchLicenseData();
    setCheckoutOpen(false);
  }
  
  const handleUnassignConfirm = async () => {
    if (!assignmentToUnassign || !license) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email) {
        toast({ title: 'Not authenticated', variant: 'destructive' });
        return;
    }
    try {
        const { error } = await supabase.from('license_assignments').delete().eq('id', assignmentToUnassign.id);
        if (error) throw error;

        const checkinFrom = assignmentToUnassign.employee_name || `Computer ${assignmentToUnassign.asset_id?.substring(0,8)}`;
        
        // Log the check-in transaction
        await supabase.from('transactions').insert({
            transaction_type: TransactionType.Receive,
            part_type: 'licenses',
            item_code: license.id,
            item_name: license.name,
            image_url: license.image_url,
            received_quantity: 1,
            received_by: user.email,
            requested_by: checkinFrom,
            receiving_datetime: new Date().toISOString(),
            remarks: `License seat returned from ${checkinFrom}`,
        });

        toast({ title: 'Success', description: 'License seat returned' });
        fetchLicenseData();
    } catch (error) {
        toast({ title: 'Error unassigning license', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setAssignmentToUnassign(null);
    }
  };

  const handleUploadFile = async () => {
    if (!fileToUpload || !license) return;
    setIsUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated.");
      
      const fileName = `${user.id}-${Date.now()}-${fileToUpload.name.replace(/[^\w.-]/g, '_')}`;
      const filePath = `license-attachments/${fileName}`;
      
      const { error: uploadError } = await supabase.storage.from('images').upload(filePath, fileToUpload);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
      
      const { error: dbError } = await supabase.from('license_attachments').insert({
        license_id: license.id,
        file_name: fileToUpload.name,
        file_url: publicUrl,
        notes: uploadNotes,
        user_id: user.id
      });
      
      if (dbError) throw dbError;

      toast({ title: "File uploaded successfully!" });
      setUploadDialogOpen(false);
      setFileToUpload(null);
      setUploadNotes('');
      fetchLicenseData();
    } catch (error) {
      toast({ title: "Upload Failed", description: (error as Error).message, variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteAttachment = async () => {
    if (!attachmentToDelete) return;
    try {
      const url = new URL(attachmentToDelete.file_url);
      const filePath = url.pathname.split('/images/')[1];
      if (filePath) {
        await supabase.storage.from('images').remove([filePath]);
      }
      await supabase.from('license_attachments').delete().eq('id', attachmentToDelete.id);
      toast({ title: "Attachment deleted" });
      fetchLicenseData();
    } catch (error) {
       toast({ title: "Delete Failed", description: (error as Error).message, variant: "destructive" });
    } finally {
        setAttachmentToDelete(null);
    }
  };

  const DetailRow = ({ label, value, icon: Icon, isMono }: { label: string, value: string | number | null | undefined, icon?: any, isMono?: boolean }) => {
    if (value === null || value === undefined || value === '') return null;
    return (
      <div className="flex justify-between py-3 border-b border-slate-100 last:border-0 items-center">
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
          {Icon && <Icon className="h-3.5 w-3.5 opacity-50" />}
          {label}
        </span>
        <span className={cn("text-sm font-medium text-slate-900", isMono && "font-mono text-xs")}>{value}</span>
      </div>
    );
  };

  if (loading || !session) {
    return <AppLayout session={session}><LicenseDetailSkeleton /></AppLayout>;
  }

  if (!license) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center bg-[#F5F2ED] min-h-full">
          <h2 className="text-2xl font-bold mb-4">License Not Found</h2>
          <p className="text-slate-500 mb-6">The software license you are looking for does not exist or could not be loaded.</p>
          <Button asChild className="rounded-xl"><Link href="/asset/licenses"><ArrowLeft className="mr-2 h-4 w-4" />Back to Licenses</Link></Button>
        </div>
      </AppLayout>
    );
  }

  const assignedSeats = license.assignments?.length || 0;
  const availableSeats = Math.max(0, license.total_seats - assignedSeats);
  const utilizationPercent = license.total_seats > 0 ? (assignedSeats / license.total_seats) * 100 : 0;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
        {/* Breadcrumb Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
            <Link href="/asset/licenses" className="hover:text-primary transition-colors">Licenses</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Show License</span>
          </div>

          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="flex items-center gap-6">
              <div className="size-20 rounded-2xl border bg-white shadow-sm flex items-center justify-center overflow-hidden shrink-0">
                {license.image_url ? (
                  <img src={license.image_url} alt={license.name} className="h-full w-full object-contain p-3" />
                ) : (
                  <KeyRound className="size-10 text-slate-200" />
                )}
              </div>
              <div className="space-y-1">
                <h1 className="text-3xl font-serif font-bold text-slate-900">{license.name}</h1>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px] bg-white border-slate-200">ID: {license.id.substring(0, 8).toUpperCase()}</Badge>
                  <span className="text-sm text-slate-500 font-medium">{license.product} — {license.manufacturer || 'N/A'}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full lg:w-auto">
              <Button variant="outline" className="bg-white rounded-xl shadow-sm h-11 px-6 border-slate-200 font-bold text-xs uppercase tracking-widest text-slate-600">
                <Edit className="mr-2 h-4 w-4" /> Edit
              </Button>
              <Button variant="destructive" className="rounded-xl shadow-sm h-11 px-6 font-bold text-xs uppercase tracking-widest">
                <Trash2 className="mr-2 h-4 w-4" /> Delete
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Stats Column */}
          <div className="lg:order-2 space-y-6">
             <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                  <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Seat Inventory</CardTitle>
                </CardHeader>
                <CardContent className="pt-8 space-y-8">
                  <div className="flex flex-col items-center justify-center text-center space-y-2">
                    <p className="text-5xl font-bold text-slate-900 tracking-tighter">{availableSeats}</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Seats Remaining</p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between items-end text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      <span>Deployment Progress</span>
                      <span className="text-primary">{utilizationPercent.toFixed(0)}%</span>
                    </div>
                    <Progress value={utilizationPercent} className="h-2 w-full bg-slate-100" />
                    <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase">
                      <span>{assignedSeats} Assigned</span>
                      <span>{license.total_seats} Total</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                     <Button onClick={() => setCheckoutOpen(true)} disabled={availableSeats <= 0} className="rounded-xl h-11 font-bold shadow-sm">
                        Checkout
                     </Button>
                     <Button variant="outline" onClick={() => setCheckoutOpen(true)} disabled={assignedSeats <= 0} className="bg-white rounded-xl h-11 border-slate-200 font-bold shadow-sm">
                        Checkin
                     </Button>
                  </div>
                </CardContent>
             </Card>

             <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                  <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Quick Context</CardTitle>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center shrink-0">
                      <ShieldCheck className="h-5 w-5 text-primary" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</p>
                      <p className="text-sm font-bold text-slate-900">
                        {license.expiration_date && new Date(license.expiration_date) < new Date() ? 'Expired' : 'Active & Compliant'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="size-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                      <Clock className="h-5 w-5 text-amber-600" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Expires</p>
                      <p className="text-sm font-bold text-slate-900">
                        {license.expiration_date ? format(new Date(license.expiration_date), 'MMM d, yyyy') : 'Never'}
                      </p>
                    </div>
                  </div>
                </CardContent>
             </Card>
          </div>

          {/* Details Column */}
          <div className="lg:col-span-2 lg:order-1">
            <Tabs defaultValue="about" className="w-full">
              <TabsList className="bg-slate-200/50 p-1 w-full justify-start overflow-x-auto">
                <TabsTrigger value="about" className="gap-2 px-6"><Info className="h-4 w-4" /> About</TabsTrigger>
                <TabsTrigger value="seats" className="gap-2 px-6"><Users className="h-4 w-4" /> Seats ({assignedSeats})</TabsTrigger>
                <TabsTrigger value="history" className="gap-2 px-6"><History className="h-4 w-4" /> History</TabsTrigger>
                <TabsTrigger value="attachments" className="gap-2 px-6"><PlusCircle className="h-4 w-4" /> Attachments</TabsTrigger>
              </TabsList>
              
              <TabsContent value="about" className="mt-6">
                <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                  <CardContent className="p-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-10">
                        <div>
                            <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-primary mb-6 flex items-center gap-2">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5"><KeyRound className="h-3 w-3 mr-1" />ENTITLEMENT</Badge>
                            </h4>
                            <div className="space-y-1">
                              <DetailRow label="License Key" value={license.license_key} isMono />
                              <DetailRow label="Total Seats" value={license.total_seats} />
                              <DetailRow label="Renewal" value={license.auto_renewal_enabled ? 'Automatic' : 'Manual'} />
                              <DetailRow label="Expiration" value={license.expiration_date ? format(new Date(license.expiration_date), 'PPP') : 'Indefinite'} />
                              <DetailRow label="Threshold" value={license.reorder_threshold ? `${license.reorder_threshold} Seats` : null} />
                            </div>
                        </div>

                        <div>
                            <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-primary mb-6 flex items-center gap-2">
                              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-2 py-0.5"><Banknote className="h-3 w-3 mr-1" />PROCUREMENT</Badge>
                            </h4>
                            <div className="space-y-1">
                              <DetailRow label="Purchase Date" value={license.purchase_date ? format(new Date(license.purchase_date), 'PPP') : null} />
                              <DetailRow label="Purchase Cost" value={license.purchase_cost ? `${license.purchase_currency} ${license.purchase_cost.toLocaleString()}` : null} />
                              <DetailRow label="Cost (USD)" value={license.equivalent_in_usd ? `$${license.equivalent_in_usd.toLocaleString()}` : null} />
                              <DetailRow label="Order Number" value={license.order_number} isMono />
                              <DetailRow label="Supplier" value={license.supplier} />
                            </div>
                        </div>
                    </div>

                    {license.notes && (
                      <div className="mt-12 pt-8 border-t border-slate-100">
                        <h4 className="font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-4 flex items-center gap-2">
                          <MessageSquare className="h-3.5 w-3.5" /> Notes
                        </h4>
                        <div className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100 text-sm text-slate-600 leading-relaxed italic whitespace-pre-wrap">
                          "{license.notes}"
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="seats" className="mt-6">
                 <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                    <CardHeader className="flex flex-row items-center justify-between bg-slate-50/50 border-b border-slate-100 py-4 px-8">
                        <div>
                          <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Active Allocations</CardTitle>
                        </div>
                        <Button size="sm" onClick={() => setCheckoutOpen(true)} className="bg-slate-900 hover:bg-slate-800 text-white rounded-xl h-9 px-5 font-bold text-[10px] uppercase tracking-widest shadow-sm">
                            <PlusCircle className="h-3.5 w-3.5 mr-2" /> Assign Seat
                        </Button>
                    </CardHeader>
                    <CardContent className="p-0">
                       <Table>
                          <TableHeader className="bg-slate-50">
                              <TableRow className="hover:bg-transparent border-b">
                                  <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest">ASSIGNED TO</TableHead>
                                  <TableHead className="text-[10px] font-bold uppercase tracking-widest">TYPE</TableHead>
                                  <TableHead className="text-[10px] font-bold uppercase tracking-widest">DATE</TableHead>
                                  <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest">ACTIONS</TableHead>
                              </TableRow>
                          </TableHeader>
                          <TableBody>
                              {license.assignments && license.assignments.length > 0 ? (
                                  license.assignments.map(assignment => (
                                      <TableRow key={assignment.id} className="hover:bg-slate-50/50 group transition-colors">
                                          <TableCell className="px-8">
                                            <div className="inline-flex items-center gap-2 py-1 text-sm font-bold text-slate-900">
                                                {assignment.employee_name ? <User className="h-4 w-4 text-primary/60" /> : <Monitor className="h-4 w-4 text-primary/60" />}
                                                {assignment.employee_name || assignment.asset_id?.substring(0, 8) || 'N/A'}
                                            </div>
                                          </TableCell>
                                          <TableCell className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{assignment.employee_name ? 'Employee' : 'Terminal'}</TableCell>
                                          <TableCell className="text-[11px] font-medium text-slate-500">{format(new Date(assignment.created_at), 'MMM d, yyyy')}</TableCell>
                                          <TableCell className="text-right pr-8">
                                              <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/5 rounded-lg" onClick={() => setAssignmentToUnassign(assignment)}><Trash2 className="h-4 w-4"/></Button>
                                          </TableCell>
                                      </TableRow>
                                  ))
                              ) : (
                                  <TableRow><TableCell colSpan={4} className="text-center h-32 text-slate-400 italic">No seats currently assigned.</TableCell></TableRow>
                              )}
                          </TableBody>
                      </Table>
                    </CardContent>
                 </Card>
              </TabsContent>

              <TabsContent value="history" className="mt-6">
                <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                  <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-4 px-8">
                    <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Audit Trail</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50">
                        <TableRow className="hover:bg-transparent border-b">
                          <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest">Date</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Event</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">Context</TableHead>
                          <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest">User</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {transactions.length > 0 ? (
                          transactions.map(tx => (
                            <TableRow key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                              <TableCell className="px-8 text-xs text-slate-500">{format(new Date(tx.created_at), 'PP p')}</TableCell>
                              <TableCell>
                                <Badge variant={tx.transaction_type === 'Issue' ? 'destructive' : 'success'} className="text-[9px] uppercase font-bold px-2 py-0.5 rounded-md">
                                  {tx.transaction_type === 'Issue' ? 'Checkout' : 'Check-in'}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs font-medium text-slate-900">{tx.requested_by || '-'}</TableCell>
                              <TableCell className="text-right pr-8 text-[11px] font-bold text-slate-400 uppercase tracking-wider">{tx.issued_by || tx.received_by || 'System'}</TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={4} className="text-center h-32 text-slate-400 italic">No history records found.</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="attachments" className="mt-6">
                <Card className="rounded-[2rem] border-none shadow-sm bg-white overflow-hidden">
                  <CardHeader className="flex flex-row items-center justify-between bg-slate-50/50 border-b border-slate-100 py-4 px-8">
                    <CardTitle className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Supporting Documentation ({license.attachments?.length || 0})</CardTitle>
                    <Button variant="outline" size="sm" onClick={() => setUploadDialogOpen(true)} className="bg-white rounded-xl h-9 px-5 border-slate-200 font-bold text-[10px] uppercase tracking-widest shadow-sm">
                      <Upload className="mr-2 h-3.5 w-3.5" /> Upload File
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50">
                        <TableRow className="hover:bg-transparent border-b">
                          <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest">FILE</TableHead>
                          <TableHead className="text-[10px] font-bold uppercase tracking-widest">DATE</TableHead>
                          <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest">ACTIONS</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {license.attachments && license.attachments.length > 0 ? (
                          license.attachments.map(att => {
                            const isImage = /\.(jpg|jpeg|png|webp|gif|svg|bmp|avif)(\?.*)?$/i.test(att.file_name || '') ||
                              /\.(jpg|jpeg|png|webp|gif|svg|bmp|avif)(\?.*)?$/i.test(att.file_url || '');

                            return (
                              <TableRow key={att.id} className="hover:bg-slate-50/50 group transition-colors">
                                <TableCell className="px-8 py-3">
                                  {isImage ? (
                                    <a 
                                      href={att.file_url} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="group/img relative inline-block rounded-xl overflow-hidden border border-slate-200/80 shadow-xs hover:shadow-md transition-all bg-slate-100"
                                    >
                                      <img 
                                        src={att.file_url} 
                                        alt={att.file_name || 'Attachment'} 
                                        className="h-16 w-24 sm:h-20 sm:w-28 object-cover rounded-xl group-hover/img:scale-105 transition-transform duration-300"
                                      />
                                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-end p-1.5">
                                        <span className="text-[10px] font-bold text-white flex items-center gap-1 drop-shadow-sm truncate max-w-full">
                                          <ExternalLink className="size-3 shrink-0" />
                                          <span className="truncate">{att.file_name}</span>
                                        </span>
                                      </div>
                                    </a>
                                  ) : (
                                    <a href={att.file_url} target="_blank" rel="noopener noreferrer" className="font-bold text-sm text-primary hover:underline flex items-center gap-2">
                                      <DownloadCloud className="h-4 w-4" />{att.file_name}
                                    </a>
                                  )}
                                  {att.notes && <p className="text-[10px] text-slate-400 italic mt-1">{att.notes}</p>}
                                </TableCell>
                              <TableCell className="text-xs text-slate-500">{format(new Date(att.created_at), 'PP')}</TableCell>
                              <TableCell className="text-right pr-8">
                                <Button variant="ghost" size="icon" onClick={() => setAttachmentToDelete(att)} className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100 hover:bg-destructive/5 rounded-lg"><Trash2 className="h-4 w-4"/></Button>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      ) : (
                          <TableRow><TableCell colSpan={3} className="text-center h-32 text-slate-400 italic">No attachments uploaded.</TableCell></TableRow>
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

      <Dialog open={isUploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="rounded-[2rem] border-none shadow-2xl p-8">
          <DialogHeader>
            <DialogTitle className="text-2xl font-serif font-bold">Add Attachment</DialogTitle>
            <DialogDescription className="font-medium text-slate-500">Upload certificates, license agreements, or purchase records.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-6 py-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Select File</Label>
              <Input type="file" onChange={(e) => setFileToUpload(e.target.files ? e.target.files[0] : null)} className="rounded-xl bg-slate-50 border-slate-100 h-12" />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Description</Label>
              <Textarea value={uploadNotes} onChange={(e) => setUploadNotes(e.target.value)} placeholder="e.g. End User License Agreement" className="rounded-xl bg-slate-50 border-slate-100 min-h-[100px]" />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setUploadDialogOpen(false)} className="rounded-xl font-bold text-xs uppercase">Cancel</Button>
            <Button onClick={handleUploadFile} disabled={isUploading || !fileToUpload} className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold px-8 shadow-lg">
              {isUploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              Start Upload
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={!!attachmentToDelete} onOpenChange={() => setAttachmentToDelete(null)}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-10">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-bold">Delete attachment?</AlertDialogTitle>
            <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
              This will permanently remove the file from storage. This action cannot be reversed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-8 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600">Keep File</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAttachment} className="rounded-2xl h-12 px-8 bg-destructive text-white font-bold shadow-lg">Delete Permanently</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isCheckoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-3xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
            <div className="bg-slate-50 p-8 border-b border-slate-100">
              <DialogHeader>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">Manage Seats: {license.name}</DialogTitle>
                <DialogDescription className="mt-2">
                  <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                    <Users className="h-3.5 w-3.5" />
                    {availableSeats} seats remaining
                  </span>
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="p-8">
              <AssignLicenseDialog license={license} onAssignmentChanged={handleAssignmentChanged} />
            </div>
        </DialogContent>
    </Dialog>

     <AlertDialog open={!!assignmentToUnassign} onOpenChange={() => setAssignmentToUnassign(null)}>
        <AlertDialogContent className="rounded-3xl border-none shadow-2xl p-10">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-bold">Revoke seat allocation?</AlertDialogTitle>
            <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
              This will check in the license from <strong>{assignmentToUnassign?.employee_name || 'the selected computer'}</strong>. The seat will immediately become available for another user.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-8 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUnassignConfirm} className="rounded-2xl h-12 px-8 bg-slate-900 text-white hover:bg-slate-800 font-bold shadow-lg">Confirm Check-in</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
