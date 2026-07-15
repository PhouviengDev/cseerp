'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  Search, 
  Download, 
  ClipboardCheck, 
  MapPin, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  ExternalLink, 
  ImageIcon, 
  Loader2,
  ChevronRight,
  ShieldCheck,
  History,
  User,
  Package,
  Calendar as CalendarIcon
} from 'lucide-react';
import { format, getYear } from 'date-fns';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';

// Dynamic Campaign Generator helper (matches inspections/page.tsx)
const generateBatches = () => {
  const batches = [];
  const startYear = 2024;
  const endYear = 2030;
  for (let y = startYear; y <= endYear; y++) {
    batches.push({
      id: `00000000-0000-0000-0000-00000000${y}`, // Stable UUID for each year to satisfy DB schema
      name: `Annual Physical Inspection ${y}`
    });
  }
  return batches;
};

const inspectionBatches = generateBatches();

export default function InspectionReportPage() {
  const { t } = useLanguage();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [inspections, setInspections] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState<string>('all');
  const [campaigns, setCampaigns] = useState<{ id: string, name: string }[]>(inspectionBatches);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    setMounted(true);
    const getSessionAndData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (!currentSession) {
        router.push('/login');
        return;
      }

      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('asset_inspections')
          .select(`
            *,
            asset_parts (
              id,
              item_name,
              item_code,
              serial_number
            ),
            projects (
              name
            )
          `)
          .order('created_at', { ascending: false });

        if (error) throw error;
        setInspections(data || []);

        try {
          const { data: dbBatches } = await supabase
            .from('inspection_batches')
            .select('id, name');
          if (dbBatches && dbBatches.length > 0) {
            setCampaigns(dbBatches);
          }
        } catch (e) {
          console.warn("Could not fetch inspection batches:", e);
        }
      } catch (error) {
        toast({ title: 'Error', description: (error as Error).message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    getSessionAndData();
  }, [router, toast]);

  const filteredInspections = useMemo(() => {
    return inspections.filter(item => {
      const search = searchQuery.toLowerCase();
      const matchesSearch = (
        item.asset_parts?.item_name?.toLowerCase().includes(search) ||
        item.asset_parts?.item_code?.toLowerCase().includes(search) ||
        item.inspector_email?.toLowerCase().includes(search) ||
        item.notes?.toLowerCase().includes(search)
      );

      const matchesBatch = selectedBatchId === 'all' || item.batch_id === selectedBatchId;

      return matchesSearch && matchesBatch;
    });
  }, [inspections, searchQuery, selectedBatchId]);

  const summaryStats = useMemo(() => {
    const total = filteredInspections.length;
    const found = filteredInspections.filter(i => i.status === 'Found').length;
    const missing = filteredInspections.filter(i => i.status === 'Missing').length;
    const critical = filteredInspections.filter(i => i.condition_rating === 'Critical').length;
    return { total, found, missing, critical };
  }, [filteredInspections]);

  const handleExport = () => {
    if (filteredInspections.length === 0) {
      toast({ title: t('No data to export') });
      return;
    }

    const exportData = filteredInspections.map(item => ({
      'Date': format(new Date(item.created_at), 'yyyy-MM-dd HH:mm'),
      'Campaign': campaigns.find(b => b.id === item.batch_id)?.name || 'N/A',
      'Asset Code': item.asset_parts?.item_code || '',
      'Asset Name': item.asset_parts?.item_name || '',
      'Status': item.status,
      'Condition': item.condition || '',
      'Rating': item.condition_rating || '',
      'Location Correct': item.location_correct ? 'Yes' : 'No',
      'Actual Location': item.actual_location || '',
      'Mileage (km)': item.mileage || '',
      'Inspector': item.inspector_email || '',
      'Notes': item.notes || ''
    }));

    const csv = Papa.unparse(exportData);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', `inspection_report_${format(new Date(), 'yyyyMMdd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: t('Report Exported Successfully') });
  };

  const getRatingColor = (rating?: string) => {
    switch (rating) {
      case 'Excellent': return 'bg-green-100 text-green-800 border-green-200';
      case 'Good': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Fair': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'Poor': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'Critical': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  if (!mounted || (loading && !session)) {
    return (
      <AppLayout session={session}>
        <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
          <Skeleton className="h-4 w-48 rounded-md" />
          <div className="flex justify-between items-center">
            <Skeleton className="h-10 w-64 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
          </div>
          <Skeleton className="h-[500px] w-full rounded-[2.5rem]" />
        </div>
      </AppLayout>
    );
  }

  const StatCard = ({ icon: Icon, label, value, sublabel, color }: { icon: any, label: string, value: string | number, sublabel?: string, color: string }) => (
    <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
      <CardContent className="py-1 px-3 flex items-center gap-2.5">
        <div className={cn("size-7 rounded-xl flex items-center justify-center transition-colors shadow-inner", color)}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="space-y-0.5">
          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{t(label)}</p>
          <div className="flex items-baseline gap-2">
            <h3 className="text-xl font-bold text-slate-900 leading-tight">{value}</h3>
            {sublabel && <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{t(sublabel)}</span>}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-3 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-1">
            <Link href="/" className="hover:text-primary transition-colors">{t('Dashboard')}</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Reports')}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary opacity-60">{t('Inspection Log')}</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
              <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <ClipboardCheck className="h-6 w-6 text-primary" />
              </div>
              {t('Inspection Report')}
            </h1>
          </div>
        </div>

        {/* Analytical Stats Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
          <StatCard 
            icon={Package} 
            label="Total Inspections" 
            value={summaryStats.total} 
            sublabel="Records" 
            color="bg-primary/5 text-primary" 
          />
          <StatCard 
            icon={CheckCircle2} 
            label="Assets Located" 
            value={summaryStats.found} 
            sublabel="Confirmed" 
            color="bg-success/5 text-success" 
          />
          <StatCard 
            icon={XCircle} 
            label="Flagged Exceptions" 
            value={summaryStats.missing} 
            sublabel="Missing" 
            color="bg-destructive/5 text-destructive" 
          />
        </div>

        {/* Unified Utility Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-2 flex-1 w-full px-1">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input 
                placeholder={t('Search by asset name, tag ID, or inspector...')} 
                value={searchQuery} 
                onChange={(e) => setSearchQuery(e.target.value)} 
                className="pl-11 h-10 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-xs font-medium placeholder:text-[10px]" 
              />
            </div>
            
            <div className="flex items-center gap-2 bg-white rounded-xl shadow-sm border border-slate-100 h-10 px-3 shrink-0">
              <CalendarIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
                <SelectTrigger className="h-9 border-none shadow-none bg-transparent font-bold text-[10px] uppercase tracking-widest text-slate-600 min-w-[120px] focus:ring-0 p-0">
                  <SelectValue placeholder={t('Audit Campaign')} />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">
                  <SelectItem value="all" className="text-xs">{t('All Campaigns')}</SelectItem>
                  {campaigns.map(batch => (
                    <SelectItem key={batch.id} value={batch.id} className="text-xs">{batch.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <Button 
              variant="outline"
              onClick={handleExport} 
              className="rounded-xl h-10 px-5 bg-white border-slate-200 shadow-sm hover:bg-slate-50 hover:text-primary font-bold text-xs uppercase tracking-widest active:scale-95 transition-all ml-auto sm:ml-0"
            >
              <Download className="mr-2 h-4 w-4 text-slate-600" /> 
              <span className="hidden sm:inline">{t('Export')}</span>
            </Button>
          </div>
        </div>

        {/* Main Table Card */}
        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50 h-12">
                  <TableRow className="hover:bg-transparent border-b border-slate-100 h-14">
                    <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Date & Time')}</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Asset Identity')}</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Inspection Status')}</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Condition Rating')}</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Site Verification')}</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Inspector')}</TableHead>
                    <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase text-center">{t('Evidence')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInspections.length > 0 ? (
                    filteredInspections.map((item) => (
                      <TableRow key={item.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-24">
                        <TableCell className="px-8">
                          <div className="flex flex-col gap-0.5 items-center">
                            <span className="text-xs font-bold text-slate-900">{format(new Date(item.created_at), 'MMM dd, yyyy')}</span>
                            <span className="text-[10px] text-slate-400 font-medium">{format(new Date(item.created_at), 'p')}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1 items-center">
                            <Link 
                                href={`/asset/${item.asset_id}`} 
                                className="font-bold text-sm text-slate-900 hover:text-primary transition-colors flex items-center gap-1 group/link"
                            >
                                {item.asset_parts?.item_name || t('Generic Asset')}
                                <ExternalLink className="h-3 w-3 opacity-0 group-hover/link:opacity-100 transition-opacity" />
                            </Link>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-tighter">{t('TAG:')} {item.asset_parts?.item_code}</span>
                              <span className="text-[10px] text-slate-200">|</span>
                              <span className="text-[10px] text-slate-400 font-medium italic">{item.projects?.name ? item.projects.name : t('Internal')}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-center">
                            <Badge variant={item.status === 'Found' ? 'success' : 'destructive'} className="text-[9px] uppercase font-bold tracking-widest px-2.5 py-0.5 rounded-md border-none shadow-sm">
                              {item.status === 'Found' ? <CheckCircle2 className="h-3 w-3 mr-1.5" /> : <XCircle className="h-3 w-3 mr-1.5" />}
                              {t(item.status)}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-center">
                            {item.status === 'Found' ? (
                              <div className="flex flex-col gap-1.5 items-center">
                                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">{t(item.condition)}</span>
                                  <Badge variant="outline" className={cn("text-[8px] h-5 font-bold tracking-tighter border-none shadow-inner", getRatingColor(item.condition_rating))}>
                                      {t(item.condition_rating)?.toUpperCase()}
                                  </Badge>
                              </div>
                            ) : <span className="text-slate-200">—</span>}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1 items-center">
                            <div className="flex items-center gap-1.5">
                                {item.location_correct ? (
                                    <div className="size-1.5 rounded-full bg-success shadow-[0_0_8px_rgba(var(--success),0.5)]" />
                                ) : (
                                    <AlertTriangle className="h-3.5 w-3.5 text-amber-50" />
                                )}
                                <span className={cn("text-[10px] font-bold uppercase tracking-wider", item.location_correct ? "text-slate-400" : "text-amber-600")}>
                                    {item.location_correct ? t('Verified') : t('Relocated')}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                                <MapPin className="h-3 w-3 text-primary/40" />
                                {item.actual_location || 'N/A'}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center gap-2">
                            <div className="size-7 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 border border-slate-200">
                                {item.inspector_email?.substring(0, 1).toUpperCase()}
                            </div>
                            <span className="text-xs font-medium text-slate-600 truncate max-w-[100px]" title={item.inspector_email}>
                                {item.inspector_email?.split('@')[0]}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right pr-10">
                          <div className="flex items-center justify-center gap-2">
                            {item.photo_url ? (
                              <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-primary/5 hover:text-primary transition-all shadow-sm group/btn" asChild title={t('View Evidence')}>
                                  <a href={item.photo_url} target="_blank" rel="noopener noreferrer">
                                      <ImageIcon className="h-4 w-4 transition-transform group-hover/btn:scale-110" />
                                  </a>
                              </Button>
                            ) : (
                              <span className="text-[10px] font-bold text-slate-200 uppercase tracking-widest italic">{t('No Data')}</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="h-64 text-center">
                        <div className="flex flex-col items-center justify-center gap-3">
                          <div className="size-16 bg-slate-50 rounded-3xl flex items-center justify-center">
                            <ClipboardCheck className="h-8 w-8 text-slate-200" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-bold text-slate-900">{t('No inspection records found')}</p>
                            <p className="text-xs text-slate-400 max-w-[240px] mx-auto">{t('Complete an asset audit or adjust your campaign filter to populate this report log.')}</p>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Dynamic Footer Info */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Report Scope')}</span>
              <span className="font-bold text-slate-900 text-center">{filteredInspections.length} {t('Total Logs')}</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Critical Issues:')}</span>
                <span className={cn("font-bold text-center", summaryStats.critical > 0 ? "text-destructive" : "text-slate-900")}>
                  {summaryStats.critical}
                </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="rounded-xl font-bold text-[10px] bg-white border-slate-200 text-slate-400 h-9 px-4">
              {t('Inspection System V1.0')}
            </Badge>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
