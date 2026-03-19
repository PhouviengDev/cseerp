'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Download, 
  ChevronRight, 
  Search, 
  Boxes,
  Banknote,
  History,
  MapPin,
  FileDown,
  Tag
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
  const [categories, setCategories] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLocation, setSelectedLocation] = useState('all');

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
        const [partsRes, catsRes, locsRes] = await Promise.all([
          supabase.from('spare_parts').select('*, groups(name, categories(id, name)), locations(id, name), uom(name)'),
          supabase.from('categories').select('id, name').eq('module', 'spare_parts').order('name'),
          supabase.from('locations').select('id, name').order('name')
        ]);

        setParts(partsRes.data || []);
        setCategories(catsRes.data || []);
        setLocations(locsRes.data || []);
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

  const stats = useMemo(() => {
    const total = filteredParts.length;
    const totalValue = filteredParts.reduce((acc, curr) => acc + (curr.equivalent_in_usd || 0), 0);
    const lowStock = filteredParts.filter(p => (p.minimum_quantity || 0) > 0 && (p.remaining_quantity || 0) < p.minimum_quantity).length;
    return { total, totalValue, lowStock };
  }, [filteredParts]);

  const handleExportCSV = () => {
    if (filteredParts.length === 0) {
      toast({ title: "No data to export" });
      return;
    }
    const exportData = filteredParts.map(p => ({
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
    if (filteredParts.length === 0) {
      toast({ title: "No data to export" });
      return;
    }

    const doc = new jsPDF('l', 'mm', 'a4');
    const timestamp = format(new Date(), 'PPP p');

    doc.setFontSize(18);
    doc.text('Spare Parts Registry Report', 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated on: ${timestamp}`, 14, 28);

    const body = filteredParts.map(p => [
      p.item_code || '',
      p.item_name || '',
      p.groups?.categories?.name || '',
      p.locations?.name || '',
      p.remaining_quantity || '0',
      p.uom?.name || 'Units',
      `$${(p.unit_price_usd || 0).toFixed(2)}`,
      `$${((p.remaining_quantity || 0) * (p.unit_price_usd || 0)).toFixed(2)}`
    ]);

    autoTable(doc, {
      startY: 35,
      head: [['Tag ID', 'Description', 'Category', 'Site', 'Balance', 'UoM', 'Unit Cost', 'Total Value']],
      body: body,
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246], textColor: [255, 255, 255] },
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: {
        4: { halign: 'center' },
        5: { halign: 'center' },
        6: { halign: 'right' },
        7: { halign: 'right' }
      }
    });

    doc.save(`spare_parts_report_${format(new Date(), 'yyyyMMdd')}.pdf`);
    toast({ title: "PDF Exported" });
  };

  if (loading || !session) return <AppLayout session={session}><div className="p-8 space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4 bg-[#F5F2ED] min-h-full">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <Link href="/" className="hover:text-primary transition-colors">Dashboard</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Reports</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary opacity-60">Spare Parts Analysis</span>
          </div>
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Boxes className="h-8 w-8 text-primary" />
            Spare Parts Report
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4">
            <div className="size-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary"><Boxes className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Active SKUs</p><h3 className="text-xl font-bold">{stats.total}</h3></div>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4">
            <div className="size-10 rounded-xl bg-success/5 flex items-center justify-center text-success"><Banknote className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Registry Valuation</p><h3 className="text-xl font-bold">${stats.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h3></div>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white p-4 flex items-center gap-4">
            <div className="size-10 rounded-xl bg-destructive/5 flex items-center justify-center text-destructive"><History className="h-5 w-5" /></div>
            <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Low Stock Alerts</p><h3 className="text-xl font-bold text-destructive">{stats.lowStock}</h3></div>
          </Card>
        </div>

        <div className="flex flex-col lg:flex-row items-center gap-2 bg-white/40 p-1.5 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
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
              <Button variant="outline" onClick={handleExportCSV} className="h-10 px-4 rounded-xl bg-white border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-primary hover:text-white transition-all">
                <Download className="mr-2 h-4 w-4 text-primary" /> Export CSV
              </Button>
              <Button variant="outline" onClick={handleExportPDF} className="h-10 px-4 rounded-xl bg-white border-none shadow-sm text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-primary hover:text-white transition-all">
                <FileDown className="mr-2 h-4 w-4 text-primary" /> Export PDF
              </Button>
            </div>
          </div>
        </div>

        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
          <Table>
            <TableHeader className="bg-slate-50/50">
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
                <TableRow key={p.id} className="h-16 hover:bg-slate-50/50 transition-colors border-b border-slate-50 last:border-0">
                  <TableCell className="px-8 font-mono text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{p.item_code}</TableCell>
                  <TableCell className="font-bold text-sm text-slate-900">{p.item_name}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className="text-[9px] uppercase border-slate-100 text-slate-400 font-bold">{p.groups?.categories?.name || 'Unset'}</Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold text-slate-500">
                      <MapPin className="h-3 w-3 opacity-40" />
                      {p.locations?.name || 'N/A'}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={(p.remaining_quantity || 0) < (p.minimum_quantity || 0) ? "destructive" : "success"} className="text-[10px] font-bold h-5 shadow-sm px-2">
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
      </div>
    </AppLayout>
  );
}
