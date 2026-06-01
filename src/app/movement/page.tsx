'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { Transaction } from '@/types';
import { TransactionType } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { useLanguage } from '@/contexts/LanguageContext';
import { ChevronRight, MapPin, Replace, History, ArrowUpDown } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

function MovementSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-5 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {[...Array(2)].map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-[1.25rem]" />)}
      </div>
      <Skeleton className="h-[500px] w-full rounded-[2.5rem]" />
    </div>
  );
}

export default function MovementPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const router = useRouter();
  const { toast } = useToast();
  const { t } = useLanguage();

  // Pagination state
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .like('remarks', 'Transfer from%')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setTransactions(data);
    } catch (error) {
      toast({
        title: 'Error fetching transfer records',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const getSessionAndData = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      
      if (!session) {
        router.push('/login');
        return;
      }

      await fetchTransactions();
      setLoading(false);
    };

    getSessionAndData();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        if (!session) {
          router.push('/login');
        }
      }
    );

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [router, toast]);
  

  // Pagination logic
  const paginatedTransactions = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return transactions.slice(startIndex, startIndex + rowsPerPage);
  }, [transactions, page, rowsPerPage]);

  const totalPages = Math.ceil(transactions.length / rowsPerPage);

  const getTransactionTypeVariant = (type: TransactionType): 'success' | 'destructive' => {
      return type === TransactionType.Receive ? 'success' : 'destructive';
  }

  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <MovementSkeleton />
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            <span>{t('Operational Flow')}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{t('Movement Log')}</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-4">
                {t('Movement Log')}
              </h1>
            </div>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-2.5 px-4 flex items-center gap-2.5">
              <div className="size-7 bg-primary/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-primary/10 shadow-inner">
                <Replace className="h-4.5 w-4.5 text-primary" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{t('Total Movements')}</p>
                <h3 className="text-base font-bold text-slate-900 leading-tight">{transactions.length}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden group hover:shadow-md transition-all duration-300">
            <CardContent className="py-2.5 px-4 flex items-center gap-2.5">
              <div className="size-7 bg-amber-500/5 rounded-xl flex items-center justify-center transition-colors group-hover:bg-amber-500/10 shadow-inner">
                <History className="h-4.5 w-4.5 text-amber-600" />
              </div>
              <div className="space-y-0 min-w-0 flex-1">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{t('Recent Activity')}</p>
                <h3 className="text-base font-bold text-amber-600 leading-tight">{transactions.filter(t => t.created_at && (new Date().getTime() - new Date(t.created_at).getTime()) < 24 * 60 * 60 * 1000 * 7).length}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Table Card */}
        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-b border-slate-100">
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 h-12 w-[120px]">{t('Type')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 h-12 w-[180px]">{t('Date')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 h-12 w-[120px]">{t('Item Code')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 h-12 w-[200px]">{t('Item Name')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 h-12 w-[140px]">{t('Part Type')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 h-12 w-[150px]">{t('Location')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 h-12 w-[80px]">{t('Qty')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 h-12 w-[160px]">{t('Transferred By')}</TableHead>
                  <TableHead className="text-center text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase bg-slate-50/50 h-12 w-[220px]">{t('Remarks')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedTransactions.length > 0 ? (
                  paginatedTransactions.map((tx) => {
                    const userInitial = (tx.transaction_type === 'Receive' ? tx.received_by : tx.issued_by)?.substring(0, 1).toUpperCase() || 'S';
                    const userName = tx.transaction_type === 'Receive' ? tx.received_by : tx.issued_by;
                    return (
                      <TableRow key={tx.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                        <TableCell className="text-center align-middle">
                          <Badge variant={getTransactionTypeVariant(tx.transaction_type)} className="text-[9px] uppercase font-bold tracking-tighter px-2.5 py-0.5 rounded-md border-none shadow-sm">
                            {tx.transaction_type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center align-middle text-[11px] text-slate-500 font-medium whitespace-nowrap">
                          {tx.created_at ? format(new Date(tx.created_at), 'PPP p') : 'N/A'}
                        </TableCell>
                        <TableCell className="text-center align-middle font-mono font-bold text-slate-900 text-xs truncate">
                          {tx.item_code}
                        </TableCell>
                        <TableCell className="text-center align-middle font-bold text-[11px] text-slate-900 leading-tight px-2">
                          {tx.item_name}
                        </TableCell>
                        <TableCell className="text-center align-middle">
                          <Badge variant="outline" className="text-[9px] uppercase font-bold tracking-tight bg-muted/30 py-0.5 px-2 rounded-md border-slate-200">
                            {tx.part_type?.replace('_', ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center align-middle text-xs font-semibold text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-primary/40 shrink-0" />
                            {tx.location_name}
                          </span>
                        </TableCell>
                        <TableCell className="text-center align-middle font-bold text-[11px] text-slate-950 font-mono">
                          {tx.transaction_type === 'Receive' ? tx.received_quantity : tx.issued_quantity}
                        </TableCell>
                        <TableCell className="text-center align-middle">
                          <div className="flex items-center justify-center gap-2">
                            <div className="size-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 border border-slate-200 shadow-sm shrink-0">
                              {userInitial}
                            </div>
                            <span className="text-[11px] font-semibold text-slate-600 truncate max-w-[100px]">{userName || 'System'}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-center align-middle text-xs text-slate-500 italic max-w-[200px] truncate px-4">
                          {tx.remarks}
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={9} className="h-64 text-center text-muted-foreground italic">
                      {t('No transfer records found.')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        {/* Unified Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm mt-4">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2 px-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">{t('Archive Scope')}</span>
              <span className="font-bold text-slate-900 text-center">{transactions.length} {t('Records')}</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Rows:')}</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[70px] h-8 bg-white border-none shadow-sm rounded-xl font-bold text-[10px] focus:ring-0"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 25, 50, 100].map(v => <SelectItem key={v} value={String(v)} className="text-xs font-bold">{v}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest">{t('Previous')}</Button>
            <div className="h-8 px-4 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-[10px] tracking-tighter shadow-inner">
              {t('Page')} {page} {t('of')} {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-8 px-4 rounded-xl bg-white border-none shadow-sm font-bold text-[10px] uppercase tracking-widest">{t('Next')}</Button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
