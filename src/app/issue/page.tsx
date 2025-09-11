
'use client';

import { useEffect, useState } from 'react';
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
import { MoreHorizontal, PlusCircle } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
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

function IssueSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(16)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(16)].map((_, j) => (
                  <TableCell key={j}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default function IssuePage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const router = useRouter();
  const { toast } = useToast();

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('transaction_type', TransactionType.Issue)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setTransactions(data);
    } catch (error) {
      toast({
        title: 'Error fetching issued parts',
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
    if (!selectedTransaction || !selectedTransaction.item_code || !selectedTransaction.issued_quantity) {
      toast({ title: 'Error', description: 'Invalid transaction selected.', variant: 'destructive'});
      return;
    };

    try {
      // 1. Get the corresponding spare part from the catalog
      const { data: partData, error: partError } = await supabase
        .from('spare_parts')
        .select('*')
        .eq('item_code', selectedTransaction.item_code)
        .single();
      
      if (partError || !partData) {
        throw new Error(`Could not find spare part with item code ${selectedTransaction.item_code}. Cannot update catalog.`);
      }

      // 2. Calculate the new quantities
      const quantityToAddBack = selectedTransaction.issued_quantity;
      const newIssuedQuantity = (partData.issued_quantity || 0) - quantityToAddBack;
      const newRemainingQuantity = (partData.remaining_quantity || 0) + quantityToAddBack;

      // 3. Update the spare_parts table
      const { error: updateError } = await supabase
        .from('spare_parts')
        .update({
          issued_quantity: newIssuedQuantity,
          remaining_quantity: newRemainingQuantity,
        })
        .eq('id', partData.id);

      if (updateError) throw new Error(`Failed to update catalog: ${updateError.message}`);

      // 4. If catalog update is successful, delete the transaction
      const { error: deleteError } = await supabase
        .from('transactions')
        .delete()
        .eq('id', selectedTransaction.id);

      if (deleteError) throw deleteError;

      toast({
        title: 'Success!',
        description: `Issued record for "${selectedTransaction.item_name}" deleted and catalog updated.`,
      });
      fetchTransactions();
    } catch (error) {
      toast({
        title: 'Error deleting record',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setSelectedTransaction(null);
    }
  };


  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <IssueSkeleton />
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold">Issued Parts</h1>
          <div className="flex items-center gap-2">
            <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <PlusCircle className="mr-2" />
                  Create
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Create New Issued Part Record</DialogTitle>
                  <DialogDescription>
                    Fill out the form below to add a new record.
                  </DialogDescription>
                </DialogHeader>
                <CreateTransactionForm 
                  transactionType={TransactionType.Issue}
                  onTransactionCreated={handleTransactionCreated}
                />
              </DialogContent>
            </Dialog>
          </div>
        </div>
        <div className="rounded-md border">
          <div className="relative w-full overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Image</TableHead>
                  <TableHead>Item Code</TableHead>
                  <TableHead>Item Name</TableHead>
                  <TableHead>Group Name</TableHead>
                  <TableHead>Category Name</TableHead>
                  <TableHead>Remaining Qty</TableHead>
                  <TableHead>Issued Qty</TableHead>
                  <TableHead>UoM</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Total Price (USD)</TableHead>
                  <TableHead>Requested By</TableHead>
                  <TableHead>Issued By</TableHead>
                  <TableHead>Location Code</TableHead>
                  <TableHead>Location Name</TableHead>
                  <TableHead>Issue Date</TableHead>
                  <TableHead>Remarks</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={17} className="h-24 text-center">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : transactions.length > 0 ? (
                  transactions.map((part) => (
                    <TableRow key={part.id}>
                      <TableCell><img src={part.image_url || 'https://placehold.co/60'} alt={part.item_name || 'Part image'} className="w-10 h-10 object-cover rounded-md" /></TableCell>
                      <TableCell>{part.item_code}</TableCell>
                      <TableCell>{part.item_name}</TableCell>
                      <TableCell>{part.group_name}</TableCell>
                      <TableCell>{part.category_name}</TableCell>
                      <TableCell>{part.remaining_quantity}</TableCell>
                      <TableCell>{part.issued_quantity}</TableCell>
                      <TableCell>{part.unit_of_measure}</TableCell>
                      <TableCell>{part.unit_price}</TableCell>
                      <TableCell>{part.total_price_usd}</TableCell>
                      <TableCell>{part.requested_by}</TableCell>
                      <TableCell>{part.issued_by}</TableCell>
                      <TableCell>{part.location_code}</TableCell>
                      <TableCell>{part.location_name}</TableCell>
                      <TableCell>{part.issue_date ? new Date(part.issue_date).toLocaleDateString() : 'N/A'}</TableCell>
                      <TableCell>{part.remarks}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button aria-haspopup="true" size="icon" variant="ghost">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Toggle menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => openEditDialog(part)}>Edit</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openDeleteDialog(part)} className="text-red-600">Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={17} className="h-24 text-center">
                      No issued parts found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
       {/* Edit Part Dialog */}
      {selectedTransaction && (
        <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Issued Part</DialogTitle>
              <DialogDescription>
                Update the details for "{selectedTransaction.item_name}".
              </DialogDescription>
            </DialogHeader>
            <EditTransactionForm
              transaction={selectedTransaction}
              onTransactionUpdated={handleTransactionUpdated}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the record
              for "{selectedTransaction?.item_name}" and update the catalog quantities.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
