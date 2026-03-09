'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { Transaction, PartType } from '@/types';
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
import { 
  PlusCircle, 
  Edit, 
  Trash2, 
  Download, 
  Search, 
  ChevronRight, 
  ArrowDownCircle, 
  Package, 
  User, 
  MapPin, 
  Banknote, 
  Clock,
  LayoutGrid,
  FileDown,
  Hash,
  Loader2
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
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
import { CreateTransactionForm } from '@/components/CreateTransactionForm';
import { EditTransactionForm } from '@/components/EditTransactionForm';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { format } from 'date-fns';

function ReceiveSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
      <Skeleton className="h-4 w-48 rounded-md" />
      <div className="flex justify-between items-center">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-12 w-48 rounded-xl" />
      </div>
      <Skeleton className="h-[500px] w-full rounded-[2.5rem]" />
    </div>
  );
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

export default function ReceivePage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const router = useRouter();
  const { toast } = useToast();

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('transaction_type', TransactionType.Receive)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTransactions(data as any[] || []);
    } catch (error) {
      toast({
        title: 'Error fetching records',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
        return;
      }
      await fetchTransactions();
    };
    getSession();
  }, [router]);
  
  const handleTransactionCreated = () => {
    fetchTransactions();
    setCreateDialogOpen(false);
  }

  const handleTransactionUpdated = () => {
    fetchTransactions();
    setEditDialogOpen(false);
    setSelectedTransaction(null);
  }

  const openEditDialog = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setEditDialogOpen(true);
  };

  const openDeleteDialog = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedTransaction || !selectedTransaction.item_code || !selectedTransaction.received_quantity || !selectedTransaction.part_type) {
        toast({ title: 'Error', description: 'Invalid transaction selected.', variant: 'destructive'});
        return;
    };

    try {
      const partTable = selectedTransaction.part_type as PartType;
      const { data: partData, error: partError } = await supabase
        .from(partTable)
        .select('*')
        .eq('item_code', selectedTransaction.item_code)
        .single();
      
      if (partError || !partData) {
        throw new Error(`Could not find part with item code ${selectedTransaction.item_code} in ${partTable}.`);
      }

      const quantityToSubtract = selectedTransaction.received_quantity;
      const newReceivedQuantity = (partData.received_quantity || 0) - quantityToSubtract;
      const newTotalQuantity = (partData.total_quantity || 0) - quantityToSubtract;
      const newRemainingQuantity = (partData.remaining_quantity || 0) - quantityToSubtract;

      const { error: updateError } = await supabase
        .from(partTable)
        .update({
          received_quantity: newReceivedQuantity,
          total_quantity: newTotalQuantity,
          remaining_quantity: newRemainingQuantity,
        })
        .eq('id', partData.id);

      if (updateError) throw updateError;

      const { error: deleteError } = await supabase
        .from('transactions')
        .delete()
        .eq('id', selectedTransaction.id);

      if (deleteError) throw deleteError;

      toast({ title: 'Success!', description: 'Transaction record reverted.' });
      fetchTransactions();
    } catch (error) {
      toast({ title: 'Error deleting record', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedTransaction(null);
    }
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter(tx => 
      tx.item_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.item_code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.pr_code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.received_by?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [transactions, searchQuery]);

  const paginatedTransactions = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredTransactions.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredTransactions, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredTransactions.length / rowsPerPage);

  if (loading || !session) return <AppLayout session={session}><ReceiveSkeleton /></AppLayout>;

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href="/" className="hover:text-primary transition-colors">Transactions</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Receive Inventory</span>
          </div>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="space-y-1">
              <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
                <div className="size-10 bg-success/10 rounded-xl flex items-center justify-center">
                  <ArrowDownCircle className="h-6 w-6 text-success" />
                </div>
                Receiving Log
              </h1>
              <p className="text-slate-500 text-sm font-medium pl-1">Comprehensive record of stock onboarding and procurement fulfillment.</p>
            </div>
            <Button onClick={() => setCreateDialogOpen(true)} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
              <PlusCircle className="mr-2 h-4 w-4" /> Log Receipt
            </Button>
          </div>
        </div>

        {/* Unified Search & Utility Bar */}
        <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
            <div className="relative flex-1 w-full">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input 
                  placeholder="Search by code, name, PR, or handler..." 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-xs font-medium placeholder:text-[10px]" 
                />
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto px-2">
              <Button variant="outline" disabled className="h-12 px-5 rounded-2xl bg-white border-none shadow-sm text-xs font-bold uppercase tracking-widest text-slate-600">
                <Download className="mr-2 h-4 w-4 text-primary" /> Export
              </Button>
            </div>
        </div>

        {/* Main Table Card */}
        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="hover:bg-transparent border-b border-slate-100 h-14">
                    <TableHead className="px-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Inventory Item</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Context (Date/PR)</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Volume</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Valuation</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Handler & Site</TableHead>
                    <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTransactions.length > 0 ? (
                    filteredTransactions.map((tx) => (
                      <TableRow key={tx.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-24">
                        <TableCell className="px-8">
                          <div className="flex items-center gap-4">
                            <div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm transition-transform group-hover:scale-105">
                              <img src={tx.image_url || 'https://placehold.co/100'} alt={tx.item_name || 'Part'} className="h-full w-full object-cover" />
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors">{tx.item_name || 'N/A'}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-tighter bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">TAG: {tx.item_code}</span>
                                <Badge variant="outline" className="text-[8px] uppercase font-bold tracking-widest border-none bg-primary/5 text-primary py-0.5">{tx.part_type?.replace('_', ' ')}</Badge>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <span className="text-xs font-bold text-slate-700">{tx.receiving_datetime ? format(new Date(tx.receiving_datetime), 'PPP') : 'N/A'}</span>
                            <span className="text-[10px] text-slate-400 font-medium italic flex items-center gap-1">
                              <Hash className="h-3 w-3" />
                              PR: {tx.pr_code || 'UNSPECIFIED'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-center w-fit">
                            <span className="text-sm font-bold text-slate-900">+{tx.received_quantity}</span>
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">{tx.unit_of_measure || 'Units'}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-slate-900">{formatCurrency(tx.total_price, tx.currency)}</span>
                            <span className="text-[9px] text-slate-400 font-medium">at {formatCurrency(tx.unit_price, tx.currency)}/ea</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2">
                              <div className="size-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 border border-slate-200">
                                {tx.received_by?.substring(0, 1).toUpperCase()}
                              </div>
                              <span className="text-xs font-bold text-slate-900 truncate max-w-[120px]">{tx.received_by}</span>
                            </div>
                            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              <MapPin className="h-3 w-3 text-primary/40" />
                              {tx.location_name || 'Main Vault'}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right pr-10">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                            <Button variant="ghost" size="icon" onClick={() => openEditDialog(tx)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                            <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(tx)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={6} className="h-64 text-center">
                        <div className="flex flex-col items-center justify-center gap-3">
                          <div className="size-16 bg-slate-50 rounded-3xl flex items-center justify-center">
                            <Package className="h-8 w-8 text-slate-200" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-bold text-slate-900">No records found</p>
                            <p className="text-xs text-slate-400">Log your first received item to populate this log.</p>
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

        {/* Clean Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Archive Scope</span>
              <span className="font-bold text-slate-900">{filteredTransactions.length} Records</span>
            </div>
            <div className="h-4 w-px bg-slate-300 hidden sm:block" />
            <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Page Size:</span>
                <Select value={String(rowsPerPage)} onValueChange={(v) => { setRowsPerPage(Number(v)); setPage(1); }}>
                    <SelectTrigger className="w-[70px] h-9 bg-white border-none shadow-sm rounded-xl font-bold text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      {[10, 20, 50].map(v => <SelectItem key={v} value={String(v)}>{v}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Previous</Button>
            <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">
              Page {page} / {totalPages || 1}
            </div>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">Next</Button>
          </div>
        </div>
      </div>

      <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
          <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <DialogTitle className="text-3xl font-serif font-bold text-slate-900">Authorize Receipt</DialogTitle>
              <DialogDescription className="text-slate-500 font-medium">Document incoming hardware or replenishment stock.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-8 overflow-y-auto flex-1">
            <CreateTransactionForm
              transactionType={TransactionType.Receive}
              onTransactionCreated={handleTransactionCreated}
            />
          </div>
        </DialogContent>
      </Dialog>

      {selectedTransaction && (
        <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden flex flex-col">
            <div className="bg-slate-50 p-5 border-b border-slate-100 shrink-0">
              <DialogHeader>
                <DialogTitle className="text-3xl font-serif font-bold text-slate-900">Edit Log Entry</DialogTitle>
                <DialogDescription className="text-slate-500 font-medium">Modify administrative metadata for this receipt record.</DialogDescription>
              </DialogHeader>
            </div>
            <div className="p-8 overflow-y-auto flex-1">
              <EditTransactionForm
                transaction={selectedTransaction}
                onTransactionUpdated={handleTransactionUpdated}
              />
            </div>
          </DialogContent>
        </Dialog>
      )}

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">Revert this receipt?</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                This will delete the record for <strong>"{selectedTransaction?.item_name}"</strong> and subtract the quantities from your primary catalog. This action cannot be undone.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200 transition-colors">Keep Record</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg shadow-destructive/20">Revert Receipt</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
