'use client';

import { useEffect, useState, useMemo } from 'react';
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
import { format, startOfDay, endOfDay } from 'date-fns';
import { Filter, Download, User, MapPin, Package, Cpu, Ticket, HelpCircle, Calendar as CalendarIcon, X } from 'lucide-react';
import type { Icon as LucideIcon } from 'lucide-react';
import type { Transaction, Location, PartType } from '@/types';
import Link from 'next/link';
import Papa from 'papaparse';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { DateRange } from 'react-day-picker';
import { Separator } from '@/components/ui/separator';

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
  part_type?: PartType;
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
  const [mounted, setMounted] = useState(false);
  const [activityLog, setActivityLog] = useState<ActivityLogItem[]>([]);
  const [allLocations, setAllLocations] = useState<Location[]>([]);
  const router = useRouter();
  const { toast } = useToast();

  // Filter states
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [userFilter, setUserFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [assetFilter, setAssetFilter] = useState('');
  const [accessoryFilter, setAccessoryFilter] = useState('');
  const [componentFilter, setComponentFilter] = useState('');
  const [consumableFilter, setConsumableFilter] = useState('');
  const [licenseFilter, setLicenseFilter] = useState('');

  // Pagination states
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);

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
              part_type: log.part_type,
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

  const filteredActivityLog = useMemo(() => {
    return activityLog.filter(log => {
      const logDate = new Date(log.date);

      if (dateRange?.from && logDate < startOfDay(dateRange.from)) return false;
      if (dateRange?.to && logDate > endOfDay(dateRange.to)) return false;

      if (typeFilter !== 'all' && log.part_type !== typeFilter) return false;
      if (eventFilter !== 'all' && log.event.toLowerCase() !== eventFilter.toLowerCase()) return false;
      if (userFilter && !log.user.toLowerCase().includes(userFilter.toLowerCase())) return false;
      if (employeeFilter && !log.toFrom.toLowerCase().includes(employeeFilter.toLowerCase())) return false;

      if (assetFilter && log.part_type === 'asset_parts' && !log.item.toLowerCase().includes(assetFilter.toLowerCase())) return false;
      if (accessoryFilter && log.part_type === 'accessories' && !log.item.toLowerCase().includes(accessoryFilter.toLowerCase())) return false;
      if (componentFilter && log.part_type === 'components' && !log.item.toLowerCase().includes(componentFilter.toLowerCase())) return false;
      if (licenseFilter && log.part_type === 'licenses' && !log.item.toLowerCase().includes(licenseFilter.toLowerCase())) return false;
      // Consumables filter not implemented as there's no data for it yet.

      return true;
    });
  }, [activityLog, dateRange, typeFilter, eventFilter, userFilter, employeeFilter, assetFilter, accessoryFilter, componentFilter, licenseFilter]);
  
  const paginatedActivityLog = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredActivityLog.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredActivityLog, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredActivityLog.length / rowsPerPage);

  const handleResetFilters = () => {
    setDateRange(undefined);
    setTypeFilter('all');
    setEventFilter('all');
    setUserFilter('');
    setEmployeeFilter('');
    setAssetFilter('');
    setAccessoryFilter('');
    setComponentFilter('');
    setConsumableFilter('');
    setLicenseFilter('');
    setPage(1);
  };

  const handleExport = () => {
    if (filteredActivityLog.length === 0) {
      toast({ title: 'No data to export', description: 'There is no activity to export.' });
      return;
    }

    const dataToExport = filteredActivityLog.map(log => ({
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

  if (!mounted || (loading && !session)) {
    return <AppLayout session={session}><ActivityReportSkeleton /></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <Collapsible open={isFilterOpen} onOpenChange={setIsFilterOpen}>
            <div className="flex justify-between items-center mb-4">
                <h1 className="text-2xl font-bold">Activity Report</h1>
                <div className="flex items-center gap-2">
                    <CollapsibleTrigger asChild>
                        <Button variant="outline"><Filter className="mr-2 h-4 w-4" /> Filter</Button>
                    </CollapsibleTrigger>
                    <Button variant="outline" onClick={handleExport}><Download className="mr-2 h-4 w-4" /> Export</Button>
                </div>
            </div>
            <CollapsibleContent>
                <Card className="mb-4">
                    <CardContent className="p-6">
                        <div className="space-y-4">
                            <h3 className="text-sm font-medium text-muted-foreground">SAVED FILTERS</h3>
                            <p className="text-sm text-muted-foreground">No saved filters yet. Apply filters and sort order, and click "Save Current View" to save your first filter.</p>
                        </div>
                        <Separator className="my-6" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label>DATE (FROM)</Label>
                                <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant={'outline'} className={cn('w-full justify-start text-left font-normal', !dateRange?.from && 'text-muted-foreground')}>
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {dateRange?.from ? format(dateRange.from, 'MM/dd/yyyy') : <span>mm/dd/yyyy</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dateRange?.from} onSelect={(date) => setDateRange(prev => ({...prev, from: date}))} /></PopoverContent>
                                </Popover>
                            </div>
                             <div className="space-y-2">
                                <Label>DATE (TO)</Label>
                                <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant={'outline'} className={cn('w-full justify-start text-left font-normal', !dateRange?.to && 'text-muted-foreground')}>
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {dateRange?.to ? format(dateRange.to, 'MM/dd/yyyy') : <span>mm/dd/yyyy</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dateRange?.to} onSelect={(date) => setDateRange(prev => ({...prev, to: date}))} /></PopoverContent>
                                </Popover>
                            </div>
                            <div className="space-y-2">
                                <Label>TYPES</Label>
                                <Select value={typeFilter} onValueChange={setTypeFilter}>
                                    <SelectTrigger><SelectValue placeholder="Select Types" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Types</SelectItem>
                                        <SelectItem value="asset_parts">Asset</SelectItem>
                                        <SelectItem value="accessories">Accessory</SelectItem>
                                        <SelectItem value="components">Component</SelectItem>
                                        <SelectItem value="licenses">License</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>EVENTS</Label>
                                <Select value={eventFilter} onValueChange={setEventFilter}>
                                    <SelectTrigger><SelectValue placeholder="Select Events" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Events</SelectItem>
                                        <SelectItem value="receive">Receive</SelectItem>
                                        <SelectItem value="issue">Issue</SelectItem>
                                        <SelectItem value="transfer">Transfer</SelectItem>
                                        <SelectItem value="update">Update</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2"><Label>USERS</Label><Input placeholder="Search for Users" value={userFilter} onChange={(e) => setUserFilter(e.target.value)}/></div>
                            <div className="space-y-2"><Label>EMPLOYEES</Label><Input placeholder="Search for Employees" value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)}/></div>
                            <div className="space-y-2"><Label>ASSETS</Label><Input placeholder="Search for Assets" value={assetFilter} onChange={(e) => setAssetFilter(e.target.value)}/></div>
                            <div className="space-y-2"><Label>ACCESSORIES</Label><Input placeholder="Search for Accessories" value={accessoryFilter} onChange={(e) => setAccessoryFilter(e.target.value)}/></div>
                            <div className="space-y-2"><Label>COMPONENTS</Label><Input placeholder="Search for Components" value={componentFilter} onChange={(e) => setComponentFilter(e.target.value)}/></div>
                            <div className="space-y-2"><Label>CONSUMABLES</Label><Input placeholder="Search for Consumables" value={consumableFilter} onChange={(e) => setConsumableFilter(e.target.value)} disabled/></div>
                            <div className="space-y-2"><Label>LICENSES</Label><Input placeholder="Search for Licenses" value={licenseFilter} onChange={(e) => setLicenseFilter(e.target.value)}/></div>
                        </div>
                        <div className="mt-8 flex justify-end gap-2">
                            <Button variant="secondary" onClick={handleResetFilters}>Reset Filters</Button>
                            <Button onClick={() => setIsFilterOpen(false)}>Apply Filters</Button>
                        </div>
                    </CardContent>
                </Card>
            </CollapsibleContent>
        </Collapsible>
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
              {paginatedActivityLog.map((log) => (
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
        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-muted-foreground">
            {filteredActivityLog.length} results
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
                <p className="text-sm text-muted-foreground">Rows per page:</p>
                <Select
                    value={String(rowsPerPage)}
                    onValueChange={(value) => {
                        setRowsPerPage(Number(value));
                        setPage(1);
                    }}
                >
                    <SelectTrigger className="w-20">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="25">25</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                        <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                 <div className="w-10 text-center p-2 rounded-md text-sm">{page}</div>
                <Button
                  variant="outline"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                </Button>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
