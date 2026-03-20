
'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PhetsarathBase64 } from '@/lib/fonts/Phetsarath';
import { 
  Download, 
  ChevronRight, 
  Search, 
  Boxes,
  Banknote,
  History,
  MapPin,
  FileDown,
  Tag,
  ArrowDownLeft,
  ArrowUpRight
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import Link from 'next/link';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';

export default function SparePartsReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [parts, setParts] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [activeTab, setActiveTab] = useState('stock');

  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    const getData = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (!currentSession) {
        router.push('/login');
        return;
      }
      setSession(currentSession);

      try {
        const [partsRes, catsRes, locsRes, transRes] = await Promise.all([
          supabase.from('spare_parts').select('*, groups(name, categories(id, name)), locations(id, name), uom(name)'),
          supabase.from('categories').select('id, name').eq('module', 'spare_parts').order('name'),
          supabase.from('locations').select('id, name').order('name'),
          supabase.from('transactions').select('*').eq('part_type', 'spare_parts').order('created_at', { ascending: false })
        ]);

        setParts(partsRes.data || []);
        setCategories(catsRes.data || []);
        setLocations(locsRes.data || []);
        setTransactions(transRes.data || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    getData();
  }, [router]);

  const filteredParts = useMemo(() => {
    return parts.filter(p => {
      const matchesSearch = (p.item_name || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                           (p.item_code || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || p.groups?.categories?.id === selectedCategory;
      const matchesLocation = selectedLocation === 'all' || p.location_id === selectedLocation;
      return matchesSearch && matchesCategory && matchesLocation;
    });
  }, [parts, searchQuery, selectedCategory, selectedLocation]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const matchesSearch = (t.item_name || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                            (t.item_code || '').toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSearch;
    });
  }, [transactions, searchQuery]);

  const receiveTransactions = useMemo(() => filteredTransactions.filter(t => t.transaction_type === 'Receive'), [filteredTransactions]);
  const issueTransactions = useMemo(() => filteredTransactions.filter(t => t.transaction_type === 'Issue'), [filteredTransactions]);

  const stats = useMemo(() => {
    const total = filteredParts.length;
    const totalValue = filteredParts.reduce((acc, curr) => acc + (curr.equivalent_in_usd || 0), 0);
    const lowStock = filteredParts.filter(p => (p.minimum_quantity || 0) > 0 && (p.remaining_quantity || 0) < p.minimum_quantity).length;
    return { total, totalValue, lowStock };
  }, [filteredParts]);

  const handleExportCSV = () => {
    let exportData: any[] = [];
    if (activeTab === 'stock') {
      if (filteredParts.length === 0) return toast({ title: "No data to export" });
      exportData = filteredParts.map(p => ({
        'Tag ID': p.item_code,
        'Name': p.item_name,
        'Category': p.groups?.categories?.name,
        'Group': p.groups?.name,
        'Location': p.locations?.name,
        'Remaining': p.remaining_quantity,
        'UoM': p.uom?.name,
        'Unit Price (USD)': p.unit_price_usd,
        'Total Value (USD)': (p.remaining_quantity || 0) * (p.unit_price_usd || 0)
      }));
    } else {
      let dataToExport = filteredTransactions;
      if (activeTab === 'receive') dataToExport = receiveTransactions;
      if (activeTab === 'issue') dataToExport = issueTransactions;
      
      if (dataToExport.length === 0) return toast({ title: "No data to export" });
      exportData = dataToExport.map(t => ({
        'Date': format(new Date(t.created_at), 'yyyy-MM-dd HH:mm'),
        'Type': t.transaction_type,
        'Item Code': t.item_code,
        'Item Name': t.item_name,
        'Quantity': t.transaction_type === 'Receive' ? t.received_quantity : t.issued_quantity,
        'User': t.issued_by || t.received_by || t.requested_by,
        'Location': t.location_name || t.source_location_name || t.destination_location_name,
        'Remarks': t.remarks
      }));
    }

    const csv = Papa.unparse(exportData);
    const bom = '\uFEFF';
    const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', `spare_parts_report_${format(new Date(), 'yyyyMMdd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "CSV Exported" });
  };

  const handleExportPDF = () => {
    // We use landscape to accommodate the width of the tables
    const doc = new jsPDF('landscape');
    
    // Add custom Lao font
    doc.addFileToVFS('Phetsarath-Regular.ttf', PhetsarathBase64);
    doc.addFont('Phetsarath-Regular.ttf', 'Phetsarath', 'normal');
    // jsPDF doesn't automatically load bold for the same filename unless explicitly added. 
    // We'll just map normal to bold as a fallback, or we can use normal weight for headers too.
    doc.addFont('Phetsarath-Regular.ttf', 'Phetsarath', 'bold');
    
    doc.setFont('Phetsarath');
    
    // Title
    doc.setFontSize(18);
    let title = 'Spare Parts Registry Report';
    if (activeTab === 'receive') title = 'Parts Receive Report';
    if (activeTab === 'issue') title = 'Parts Issue Report';
    if (activeTab === 'all') title = 'Parts Receive & Issue Report';
    
    doc.text(title, 14, 22);
    
    // Subtitle
    doc.setFontSize(10);
    doc.setTextColor(150);
    doc.text(`Generated on: ${format(new Date(), 'MMMM do, yyyy h:mm a')}`, 14, 30);
    
    let head = [];
    let body = [];
    
    if (activeTab === 'stock') {
       head = [['Tag ID', 'Description', 'Category', 'Site', 'Balance', 'UoM', 'Unit Cost', 'Total Value']];
       body = filteredParts.map(p => [
         p.item_code || '',
         p.item_name || '',
         p.groups?.categories?.name || 'Unset',
         p.locations?.name || 'N/A',
         p.remaining_quantity || 0,
         p.uom?.name || 'Units',
         `$${(p.unit_price_usd || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
         `$${((p.remaining_quantity || 0) * (p.unit_price_usd || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
       ]);
    } else {
       let dataToExport = filteredTransactions;
       if (activeTab === 'receive') { dataToExport = receiveTransactions; }
       if (activeTab === 'issue') { dataToExport = issueTransactions; }
       
       head = [['Date', 'Type', 'Tag ID', 'Description', 'Qty', 'User', 'Location', 'Remarks']];
       body = dataToExport.map(t => [
         format(new Date(t.created_at), 'yyyy-MM-dd HH:mm'),
         t.transaction_type,
         t.item_code || '',
         t.item_name || '',
         t.transaction_type === 'Receive' ? (t.received_quantity || 0) : (t.issued_quantity || 0),
         t.issued_by || t.received_by || t.requested_by || 'Unknown',
         t.location_name || t.source_location_name || t.destination_location_name || 'N/A',
         t.remarks || '-'
       ]);
    }

    autoTable(doc, {
      startY: 36,
      head: head,
      body: body,
      styles: { 
        font: 'Phetsarath',
        fontStyle: 'normal',
        fontSize: 9,
        cellPadding: 3,
      },
      headStyles: { 
        font: 'helvetica', // Use native helvetica to guarantee English column headers render
        fontStyle: 'bold', 
        fillColor: [79, 126, 237], // Match screenshot header color approx
        textColor: 255
      },
      alternateRowStyles: {
        fillColor: [249, 250, 251]
      },
      didParseCell: function(data) {
        // Phetsarath web fonts aggressively subset Latin characters, causing English data to vanish.
        // If the cell contains NO Lao characters, explicitly fall back to Helvetica so numbers and English render perfectly.
        if (data.cell.raw && typeof data.cell.raw === 'string' && !/[\u0E80-\u0EFF]/.test(data.cell.raw)) {
            data.cell.styles.font = 'helvetica';
        }
      }
    });

    doc.save(`Spare_Parts_Report_${format(new Date(), 'yyyyMMdd_HHmmss')}.pdf`);
  };

  if (loading || !session) return <AppLayout session={session}><div className="p-8 space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4 bg-[#F5F2ED] min-h-full font-body print:bg-white print:p-0">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="no-print flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <Link href="/" className="hover:text-primary transition-colors">Dashboard</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Reports</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary opacity-60">Spare Parts Analysis</span>
          </div>
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3 print:text-2xl">
            <Boxes className="h-8 w-8 text-primary print:h-6 print:w-6" />
            Spare Parts Report
          </h1>
          <p className="hidden print:block text-xs text-slate-500 font-bold uppercase tracking-widest">
            Audit Snapshot: {format(new Date(), 'PPP p')}
          </p>
        </div>

        {/* Analytical Hub */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4 print:border print:shadow-none">
            <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary print:bg-slate-50"><Boxes className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Active SKUs</p><h3 className="text-xl font-bold">{stats.total}</h3></div>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4 print:border print:shadow-none">
            <div className="size-10 rounded-xl bg-success/5 flex items-center justify-center text-success print:bg-slate-50"><Banknote className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Registry Valuation</p><h3 className="text-xl font-bold">${stats.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3></div>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4 print:border print:shadow-none">
            <div className="size-10 rounded-xl bg-destructive/5 flex items-center justify-center text-destructive print:bg-slate-50"><History className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Low Stock Alerts</p><h3 className="text-xl font-bold text-destructive">{stats.lowStock}</h3></div>
          </Card>
        </div>

        {/* Unified Search & Utility Bar */}
        <div className="no-print flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="relative flex-1 w-full flex items-center px-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input 
              placeholder="Filter by part name or code..." 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
              className="pl-10 h-10 bg-white border-none shadow-sm rounded-2xl text-xs font-medium w-full" 
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 px-1">
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="h-10 w-44 bg-white border-none shadow-sm rounded-xl text-[10px] font-bold uppercase tracking-wider">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                <SelectItem value="all" className="text-xs">All Categories</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={selectedLocation} onValueChange={setSelectedLocation}>
              <SelectTrigger className="h-10 w-44 bg-white border-none shadow-sm rounded-xl text-[10px] font-bold uppercase tracking-wider">
                <SelectValue placeholder="Site" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                <SelectItem value="all" className="text-xs">All Locations</SelectItem>
                {locations.map(l => <SelectItem key={l.id} value={l.id} className="text-xs">{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <Button type="button" variant="outline" onClick={handleExportCSV} className="h-10 px-4 rounded-xl bg-white border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-primary hover:text-white transition-all">
                <Download className="mr-2 h-4 w-4 text-primary" /> Export CSV
              </Button>
              <Button type="button" variant="outline" onClick={handleExportPDF} className="h-10 px-4 rounded-xl bg-white border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-primary hover:text-white transition-all">
                <FileDown className="mr-2 h-4 w-4 text-primary" /> Export PDF
              </Button>
            </div>
          </div>
        </div>

        {/* Main Tabs Group */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <TabsList className="bg-white/60 border border-white/60 shadow-sm rounded-xl h-12 p-1 overflow-x-auto flex-nowrap w-full sm:w-auto justify-start">
              <TabsTrigger value="stock" className="rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white whitespace-nowrap">Stock Balance</TabsTrigger>
              <TabsTrigger value="receive" className="rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white whitespace-nowrap">Parts Receive</TabsTrigger>
              <TabsTrigger value="issue" className="rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white whitespace-nowrap">Parts Issue</TabsTrigger>
              <TabsTrigger value="all" className="rounded-lg text-xs font-bold uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white whitespace-nowrap">Parts Receive & Issue</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="stock" className="m-0 space-y-4">
            {/* Main Table Card */}
            <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden print:border print:shadow-none print:rounded-none">
              <Table className="font-body">
                <TableHeader className="bg-slate-50/50 print:bg-slate-100">
                  <TableRow className="h-12 border-b border-slate-100">
                    <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Tag ID</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Technical Description</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Category</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Site</TableHead>
                    <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400">On-Hand Balance</TableHead>
                    <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400">UoM</TableHead>
                    <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Valuation (USD)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredParts.map(p => (
                    <TableRow key={p.id} className="h-16 hover:bg-slate-50/50 transition-colors border-b border-slate-50 last:border-0 print:h-12">
                      <TableCell className="px-8 font-mono text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{p.item_code}</TableCell>
                      <TableCell className="font-bold text-sm text-slate-900">{p.item_name}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className="text-[9px] uppercase border-slate-100 text-slate-400 font-bold print:border-none print:bg-transparent">{p.groups?.categories?.name || 'Unset'}</Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold text-slate-500">
                          <MapPin className="h-3 w-3 opacity-40 no-print" />
                          {p.locations?.name || 'N/A'}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={(p.remaining_quantity || 0) < (p.minimum_quantity || 0) ? "destructive" : "success"} className="text-[10px] font-bold h-5 shadow-sm px-2 print:shadow-none">
                          {p.remaining_quantity}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                          {p.uom?.name || 'Units'}
                        </span>
                      </TableCell>
                      <TableCell className="text-right pr-8 font-mono text-xs font-bold text-slate-900">
                        ${((p.remaining_quantity || 0) * (p.unit_price_usd || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredParts.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="h-64 text-center text-slate-300 font-bold uppercase tracking-widest italic">No data found in registry scope.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="receive" className="m-0 space-y-4">
            <TransactionTable transactions={receiveTransactions} />
          </TabsContent>

          <TabsContent value="issue" className="m-0 space-y-4">
            <TransactionTable transactions={issueTransactions} />
          </TabsContent>

          <TabsContent value="all" className="m-0 space-y-4">
            <TransactionTable transactions={filteredTransactions} />
          </TabsContent>

        </Tabs>
      </div>
    </AppLayout>
  );
}

function TransactionTable({ transactions }: { transactions: any[] }) {
  return (
    <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden print:border print:shadow-none print:rounded-none">
      <Table className="font-body">
        <TableHeader className="bg-slate-50/50 print:bg-slate-100">
          <TableRow className="h-12 border-b border-slate-100">
            <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Date</TableHead>
            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Type</TableHead>
            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Tag ID</TableHead>
            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Description</TableHead>
            <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400">Qty</TableHead>
            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">User / Location</TableHead>
            <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Remarks</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map(t => (
            <TableRow key={t.id} className="h-16 hover:bg-slate-50/50 transition-colors border-b border-slate-50 last:border-0 print:h-12">
              <TableCell className="px-8 text-[11px] font-bold text-slate-900 whitespace-nowrap">
                {format(new Date(t.created_at), 'MMM dd, yyyy')} <span className="opacity-50 ml-1">{format(new Date(t.created_at), 'HH:mm')}</span>
              </TableCell>
              <TableCell>
                <Badge variant="outline" className={`text-[9px] font-bold uppercase border-none shadow-sm ${t.transaction_type === 'Receive' ? 'bg-success/5 text-success' : 'bg-amber-50 text-amber-600'}`}>
                  {t.transaction_type === 'Receive' ? <ArrowDownLeft className="h-3 w-3 mr-1" /> : <ArrowUpRight className="h-3 w-3 mr-1" />}
                  {t.transaction_type}
                </Badge>
              </TableCell>
              <TableCell className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{t.item_code}</TableCell>
              <TableCell className="font-bold text-sm text-slate-900">{t.item_name}</TableCell>
              <TableCell className="text-center">
                <span className={`text-[11px] font-bold ${t.transaction_type === 'Receive' ? 'text-success' : 'text-amber-600'}`}>
                  {t.transaction_type === 'Receive' ? '+' : '-'}{t.transaction_type === 'Receive' ? t.received_quantity : t.issued_quantity}
                </span>
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-bold text-slate-700">{t.issued_by || t.received_by || t.requested_by || 'Unknown'}</span>
                  <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400">
                    <MapPin className="h-2.5 w-2.5" />
                    {t.location_name || t.source_location_name || t.destination_location_name || 'N/A'}
                  </div>
                </div>
              </TableCell>
              <TableCell className="text-right pr-8 text-[10px] font-medium text-slate-500 italic max-w-[200px] truncate">
                {t.remarks || '-'}
              </TableCell>
            </TableRow>
          ))}
          {transactions.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="h-64 text-center text-slate-300 font-bold uppercase tracking-widest italic">No transactions found.</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Card>
  );
}
