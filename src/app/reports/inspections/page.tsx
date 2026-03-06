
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
import { Search, Download, ClipboardCheck, MapPin, CheckCircle2, XCircle, AlertTriangle, ExternalLink, ImageIcon } from 'lucide-react';
import { format } from 'date-fns';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export default function InspectionReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [inspections, setInspections] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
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
      return (
        item.asset_parts?.item_name?.toLowerCase().includes(search) ||
        item.asset_parts?.item_code?.toLowerCase().includes(search) ||
        item.inspector_email?.toLowerCase().includes(search) ||
        item.notes?.toLowerCase().includes(search)
      );
    });
  }, [inspections, searchQuery]);

  const handleExport = () => {
    if (filteredInspections.length === 0) {
      toast({ title: 'No data to export' });
      return;
    }

    const exportData = filteredInspections.map(item => ({
      'Date': format(new Date(item.created_at), 'yyyy-MM-dd HH:mm'),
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
    toast({ title: 'Report Exported Successfully' });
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

  if (!session && !loading) return null;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ClipboardCheck className="h-6 w-6 text-primary" />
              Inspection Reports
            </h1>
            <p className="text-sm text-muted-foreground">Comprehensive history of asset audit inspections.</p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search assets or notes..."
                className="pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Button variant="outline" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Inspection Log</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="w-[150px]">DATE</TableHead>
                    <TableHead>ASSET</TableHead>
                    <TableHead>STATUS</TableHead>
                    <TableHead>CONDITION</TableHead>
                    <TableHead>LOCATION</TableHead>
                    <TableHead>MILEAGE</TableHead>
                    <TableHead>INSPECTOR</TableHead>
                    <TableHead className="max-w-[200px]">NOTES</TableHead>
                    <TableHead className="text-right">MEDIA</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    [...Array(5)].map((_, i) => (
                      <TableRow key={i}>
                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                        <TableCell><Skeleton className="h-6 w-16 rounded-full" /></TableCell>
                        <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-full" /></TableCell>
                        <TableCell className="text-right"><Skeleton className="h-8 w-8 ml-auto rounded-md" /></TableCell>
                      </TableRow>
                    ))
                  ) : filteredInspections.length > 0 ? (
                    filteredInspections.map((item) => (
                      <TableRow key={item.id} className="hover:bg-muted/30 transition-colors">
                        <TableCell className="text-xs font-medium">
                          {format(new Date(item.created_at), 'MMM dd, yyyy p')}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <Link 
                                href={`/asset/${item.asset_id}`} 
                                className="font-semibold text-sm text-primary hover:underline flex items-center gap-1"
                            >
                                {item.asset_parts?.item_name}
                                <ExternalLink className="h-3 w-3" />
                            </Link>
                            <span className="text-[10px] font-mono text-muted-foreground">{item.asset_parts?.item_code}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={item.status === 'Found' ? 'success' : 'destructive'} className="text-[10px] uppercase font-bold tracking-wider">
                            {item.status === 'Found' ? <CheckCircle2 className="h-3 w-3 mr-1" /> : <XCircle className="h-3 w-3 mr-1" />}
                            {item.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {item.status === 'Found' ? (
                            <div className="flex flex-col gap-1">
                                <span className="text-xs font-medium">{item.condition}</span>
                                <Badge variant="outline" className={cn("text-[9px] h-5", getRatingColor(item.condition_rating))}>
                                    {item.condition_rating}
                                </Badge>
                            </div>
                          ) : '-'}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-1 text-xs">
                                {item.location_correct ? (
                                    <CheckCircle2 className="h-3 w-3 text-green-500" />
                                ) : (
                                    <AlertTriangle className="h-3 w-3 text-amber-500" />
                                )}
                                <span className={cn(item.location_correct ? "text-muted-foreground" : "text-amber-700 font-medium")}>
                                    {item.location_correct ? 'Correct' : 'Incorrect'}
                                </span>
                            </div>
                            <span className="text-[10px] flex items-center gap-1">
                                <MapPin className="h-3 w-3 opacity-50" />
                                {item.actual_location || 'N/A'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs font-mono">
                          {item.mileage ? `${item.mileage.toLocaleString()} km` : '-'}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                                {item.inspector_email?.substring(0, 2).toUpperCase()}
                            </div>
                            <span className="text-xs truncate max-w-[120px]" title={item.inspector_email}>
                                {item.inspector_email?.split('@')[0]}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[200px]">
                          <p className="line-clamp-2" title={item.notes}>{item.notes || '-'}</p>
                        </TableCell>
                        <TableCell className="text-right">
                          {item.photo_url ? (
                            <Button variant="outline" size="icon" className="h-8 w-8" asChild>
                                <a href={item.photo_url} target="_blank" rel="noopener noreferrer">
                                    <ImageIcon className="h-4 w-4" />
                                </a>
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground italic">None</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={9} className="h-32 text-center text-muted-foreground">
                        No inspection records found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
