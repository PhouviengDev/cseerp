'use client';

import { useEffect, useState } from 'react';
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
import { format } from 'date-fns';
import { Filter, Download, User, MapPin, Package, Cpu, Ticket, HelpCircle } from 'lucide-react';
import type { Icon as LucideIcon } from 'lucide-react';
import type { Transaction, Location } from '@/types';
import Link from 'next/link';
import Papa from 'papaparse';

interface ActivityLogItem {
  id: string;
  date: string;
  user: string;
  type: string;
  typeIcon: LucideIcon;
  event: string;
  item: string;
  itemLink: string;
  toFrom: string;
  toFromIcon?: LucideIcon;
  notes: string;
}

function ActivityReportSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="flex justify-end mb-4 gap-2">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(7)].map((_, i) => (
                <TableHead key={i}><Skeleton className="h-5 w-full" /></TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(10)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(7)].map((_, j) => (
                  <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default function ActivityReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [activityLog, setActivityLog] = useState<ActivityLogItem[]>([]);
  const [allLocations, setAllLocations] = useState<Location[]>([]);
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
        const [
          { data: transactions, error: transError },
          { data: locationsData, error: locError }
        ] = await Promise.all([
          supabase.from('transactions').select('*').order('created_at', { ascending: false }),
          supabase.from('locations').select('name')
        ]);
        
        if (transError) throw transError;
        if (locError) throw locError;

        setAllLocations(locationsData || []);
        
        const locationNames = new Set(locationsData?.map(l => l.name));

        const processedLog = (transactions || []).map((log: Transaction): ActivityLogItem => {
          let typeIcon: LucideIcon = HelpCircle;
          let itemLink = '#';
          const type = log.part_type?.replace('_parts', '').replace(/s$/, '').replace('_', ' ') || 'N/A';
          switch(log.part_type) {
              case 'asset_parts': 
                typeIcon = Cpu; 
                itemLink = `/asset/products/${log.item_code}`;
                break;
              case 'licenses': 
                typeIcon = Ticket; 
                itemLink = `/asset/licenses/${log.item_code}`;
                break;
              case 'accessories': 
                typeIcon = Package; 
                itemLink = `/asset/accessories/${log.item_code}`;
                break;
              case 'components':
                typeIcon = Package;
                itemLink = `/asset/components/${log.item_code}`;
                break;
              default: typeIcon = HelpCircle; break;
          }
          
          let event = log.transaction_type;
          if (log.remarks?.toLowerCase().includes('transfer')) event = 'Transfer';
          else if (log.remarks?.toLowerCase().includes('update')) event = 'Update';

          let toFromIcon: LucideIcon | undefined = undefined;
          if(log.requested_by) {
            toFromIcon = locationNames.has(log.requested_by) ? MapPin : User;
          }
          
          return {
              id: log.id,
              date: format(new Date(log.created_at), 'MMMM d, yyyy p'),
              user: log.issued_by || log.received_by || 'System',
              type,
              typeIcon,
              event,
              item: log.item_name || log.item_code || 'N/A',
              itemLink,
              toFrom: log.requested_by || '-',
              toFromIcon,
              notes: log.remarks || '-',
          };
        });
        
        setActivityLog(processedLog);
        
      } catch (error) {
        toast({ title: "Error fetching activity log", description: (error as Error).message, variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    
    getSessionAndData();
  }, [router, toast]);

  const handleExport = () => {
    if (activityLog.length === 0) {
      toast({ title: 'No data to export', description: 'There is no activity to export.' });
      return;
    }

    const dataToExport = activityLog.map(log => ({
      Date: log.date,
      User: log.user,
      Type: log.type,
      Event: log.event,
      Item: log.item,
      'To/From': log.toFrom,
      Notes: log.notes,
    }));

    const csv = Papa.unparse(dataToExport);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'activity_report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: 'Export Successful', description: 'Activity log has been exported as a CSV file.'});
  };

  if (loading || !session) {
    return <AppLayout session={session}><ActivityReportSkeleton /></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="flex justify-between items-center mb-4">
            <h1 className="text-2xl font-bold">Activity Report</h1>
            <div className="flex items-center gap-2">
                <Button variant="outline" disabled><Filter className="mr-2 h-4 w-4" /> Filter</Button>
                <Button variant="outline" onClick={handleExport}><Download className="mr-2 h-4 w-4" /> Export</Button>
            </div>
        </div>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>DATE</TableHead>
                <TableHead>USER</TableHead>
                <TableHead>TYPE</TableHead>
                <TableHead>EVENT</TableHead>
                <TableHead>ITEM</TableHead>
                <TableHead>TO/FROM</TableHead>
                <TableHead>NOTES</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activityLog.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="text-muted-foreground text-xs">{log.date}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
                            {log.user.substring(0, 2).toUpperCase()}
                        </div>
                        {log.user}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <log.typeIcon className="h-4 w-4 text-muted-foreground" />
                      <span className="capitalize">{log.type}</span>
                    </div>
                  </TableCell>
                  <TableCell>{log.event}</TableCell>
                  <TableCell>
                    <Link href={log.itemLink} className="text-primary hover:underline">{log.item}</Link>
                  </TableCell>
                  <TableCell>
                    {log.toFromIcon ? (
                        <div className="flex items-center gap-1.5">
                            <log.toFromIcon className="h-4 w-4 text-muted-foreground" />
                            <Link href="#" className="text-primary hover:underline">{log.toFrom}</Link>
                        </div>
                    ) : (
                        <>{log.toFrom}</>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{log.notes}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </AppLayout>
  );
}
