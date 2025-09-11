
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import type { Transaction, SparePart } from '@/types';
import { TransactionType, ApprovalStatus } from '@/types';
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
import { MoreHorizontal, PlusCircle, Download, Calendar as CalendarIcon, PackageCheck } from 'lucide-react';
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
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { format, startOfMonth } from 'date-fns';
import { DateRange } from 'react-day-picker';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';

// Extend jsPDF with autoTable
interface jsPDFWithAutoTable extends jsPDF {
  autoTable: (options: any) => jsPDF;
}

function OrderSkeleton() {
  return (
    <div className="p-4 sm:p-8">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {[...Array(14)].map((_, i) => (
                <TableHead key={i}>
                  <Skeleton className="h-5 w-24" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...Array(5)].map((_, i) => (
              <TableRow key={i}>
                {[...Array(14)].map((_, j) => (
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

export default function OrderPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isReceiveDialogOpen, setReceiveDialogOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: startOfMonth(new Date()),
    to: new Date(),
  });
  const router = useRouter();
  const { toast } = useToast();

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('transaction_type', TransactionType.Order)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) setTransactions(data);
    } catch (error) {
      toast({
        title: 'Error fetching orders',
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
  
  const handleGenerateReport = async () => {
    if (!dateRange?.from || !dateRange?.to) {
      toast({ title: 'Date range not selected', description: 'Please select a start and end date.', variant: 'destructive' });
      return;
    }

    setIsGenerating(true);
    toast({ title: 'Generating Report', description: 'Please wait while the order report is being generated.' });

    try {
        const { data, error } = await supabase
            .from('transactions')
            .select('*')
            .eq('transaction_type', TransactionType.Order)
            .gte('created_at', dateRange.from.toISOString())
            .lte('created_at', dateRange.to.toISOString())
            .order('created_at', { ascending: false });

        if (error) throw error;

        if (data.length === 0) {
            toast({ title: 'No data to export', description: 'There are no orders in the selected date range.' });
            return;
        }

        generatePDF(data);
        toast({ title: 'Report Ready', description: 'Your order report has been generated and downloaded.' });
    } catch(error) {
         toast({ title: 'Error Generating Report', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setIsGenerating(false);
    }
  };

  const generatePDF = (data: Transaction[]) => {
    const doc = new jsPDF() as jsPDFWithAutoTable;
    const reportDate = format(new Date(), 'PPP');
    const dateFromString = dateRange?.from ? format(dateRange.from, 'PPP') : 'N/A';
    const dateToString = dateRange?.to ? format(dateRange.to, 'PPP') : 'N/A';


    // Add header
    doc.setFontSize(18);
    doc.text('Purchase Orders Report', 14, 22);
    doc.setFontSize(11);
    doc.text(`Date Range: ${dateFromString} to ${dateToString}`, 14, 30);
    doc.setFontSize(9);
    doc.text(`Generated on: ${reportDate}`, 14, 36);

    // Add table
    doc.autoTable({
        startY: 45,
        head: [['Item Code', 'Item Name', 'Order Qty', 'UoM', 'Notes / Remarks']],
        body: data.map(t => [
            t.item_code || 'N/A',
            t.item_name || 'N/A',
            t.order_quantity || 0,
            t.unit_of_measure || 'N/A',
            t.remarks || '',
        ]),
    });

    // Save the PDF
    doc.save(`Purchase_Orders_Report_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  const openEditDialog = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setEditDialogOpen(true);
  };

  const openDeleteDialog = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setDeleteDialogOpen(true);
  };

  const openReceiveDialog = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setReceiveDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!selectedTransaction) return;

    try {
      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', selectedTransaction.id);

      if (error) throw error;

      toast({
        title: 'Success!',
        description: 'Order record has been deleted.',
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
  
  const handleReceiveOrder = async () => {
    if (!selectedTransaction) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated.');

      // 1. Get the original spare part from the catalog
      const { data: catalogPart, error: fetchError } = await supabase
        .from('spare_parts')
        .select('*')
        .eq('item_code', selectedTransaction.item_code)
        .single();
      
      if (fetchError || !catalogPart) throw new Error(fetchError?.message || 'Could not find the part in the catalog.');

      // 2. Create a new "Receive" transaction
      const receiveTransaction: Omit<Transaction, 'id' | 'created_at'> = {
        user_id: user.id,
        transaction_type: TransactionType.Receive,
        item_code: selectedTransaction.item_code,
        item_name: selectedTransaction.item_name,
        image_url: selectedTransaction.image_url,
        received_quantity: selectedTransaction.order_quantity,
        unit_of_measure: selectedTransaction.unit_of_measure,
        unit_price: selectedTransaction.unit_price,
        remarks: `Received from order #${selectedTransaction.id.substring(0, 8)}`,
        approval_status: ApprovalStatus.Approved,
        receiving_datetime: new Date().toISOString(),
        received_by: user.email,
      };

      const { error: receiveError } = await supabase.from('transactions').insert(receiveTransaction);
      if (receiveError) throw receiveError;

      // 3. Update the spare_parts catalog
      const newReceivedQty = (catalogPart.received_quantity || 0) + (selectedTransaction.order_quantity || 0);
      const newTotalQty = (catalogPart.opening_balance_quantity || 0) + newReceivedQty;
      const newRemainingQty = newTotalQty - (catalogPart.issued_quantity || 0);

      const { error: updateError } = await supabase
        .from('spare_parts')
        .update({
          received_quantity: newReceivedQty,
          total_quantity: newTotalQty,
          remaining_quantity: newRemainingQty,
        })
        .eq('id', catalogPart.id);
      
      if (updateError) throw updateError;
      
      // 4. Update the order status to 'Completed'
      const { error: orderUpdateError } = await supabase
        .from('transactions')
        .update({ approval_status: ApprovalStatus.Completed })
        .eq('id', selectedTransaction.id);

      if (orderUpdateError) throw orderUpdateError;


      toast({ title: 'Success!', description: `Order for "${selectedTransaction.item_name}" has been marked as received.` });
      fetchTransactions();
    } catch(error) {
      toast({ title: 'Error receiving order', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setReceiveDialogOpen(false);
      setSelectedTransaction(null);
    }
  }


  if (loading || !session) {
    return (
      <AppLayout session={session}>
        <OrderSkeleton />
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
          <h1 className="text-2xl font-bold">Purchase Orders</h1>
          <div className="flex items-center gap-2 flex-wrap">
            <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <PlusCircle className="mr-2" />
                  Create
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Create New Purchase Order</DialogTitle>
                  <DialogDescription>
                    Fill out the form below to add a new order record.
                  </DialogDescription>
                </DialogHeader>
                <CreateTransactionForm 
                  transactionType={TransactionType.Order}
                  onTransactionCreated={handleTransactionCreated}
                />
              </DialogContent>
            </Dialog>
            <div className="flex items-center gap-2">
                <Popover>
                    <PopoverTrigger asChild>
                    <Button
                        id="date"
                        variant={"outline"}
                        className={cn(
                        "w-[300px] justify-start text-left font-normal",
                        !dateRange && "text-muted-foreground"
                        )}
                    >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {dateRange?.from ? (
                        dateRange.to ? (
                            <>
                            {format(dateRange.from, "LLL dd, y")} -{" "}
                            {format(dateRange.to, "LLL dd, y")}
                            </>
                        ) : (
                            format(dateRange.from, "LLL dd, y")
                        )
                        ) : (
                        <span>Pick a date range</span>
                        )}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                    <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={dateRange?.from}
                        selected={dateRange}
                        onSelect={setDateRange}
                        numberOfMonths={2}
                    />
                    </PopoverContent>
                </Popover>
                <Button variant="outline" onClick={handleGenerateReport} disabled={isGenerating}>
                  <Download className="mr-2" />
                  {isGenerating ? 'Generating...' : 'Generate Report'}
                </Button>
            </div>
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
                  <TableHead>Rem. Qty</TableHead>
                  <TableHead>Order Qty</TableHead>
                  <TableHead>UoM</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Total Price</TableHead>
                  <TableHead>Currency</TableHead>
                  <TableHead>Notes / Remarks</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Ordered By</TableHead>
                  <TableHead>Updated By</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={14} className="h-24 text-center">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : transactions.length > 0 ? (
                  transactions.map((part) => (
                    <TableRow key={part.id}>
                      <TableCell><img src={part.image_url || 'https://placehold.co/60'} alt={part.item_name || 'Part image'} className="w-10 h-10 object-cover rounded-md" /></TableCell>
                      <TableCell>{part.item_code}</TableCell>
                      <TableCell>{part.item_name}</TableCell>
                      <TableCell>{part.remaining_quantity}</TableCell>
                      <TableCell>{part.order_quantity}</TableCell>
                      <TableCell>{part.unit_of_measure}</TableCell>
                      <TableCell>{part.unit_price ? `$${part.unit_price.toFixed(2)}` : 'N/A'}</TableCell>
                      <TableCell>{part.total_price ? `$${part.total_price.toFixed(2)}` : 'N/A'}</TableCell>
                      <TableCell>{part.currency || 'N/A'}</TableCell>
                      <TableCell>{part.remarks}</TableCell>
                      <TableCell>
                        <Badge variant={part.approval_status === ApprovalStatus.Completed ? 'default' : part.approval_status === ApprovalStatus.Rejected ? 'destructive' : 'secondary'}>
                          {part.approval_status}
                        </Badge>
                      </TableCell>
                      <TableCell>{part.ordered_by || 'N/A'}</TableCell>
                      <TableCell>{part.updated_by || 'N/A'}</TableCell>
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
                            <DropdownMenuItem onClick={() => openReceiveDialog(part)} disabled={part.approval_status === ApprovalStatus.Completed}>
                              <PackageCheck className="mr-2" />
                              Receive
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openEditDialog(part)}>Edit</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openDeleteDialog(part)} className="text-red-600">Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={14} className="h-24 text-center">
                      No orders found.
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
              <DialogTitle>Edit Order</DialogTitle>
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
              for "{selectedTransaction?.item_name}" from the database.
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

      {/* Receive Confirmation Dialog */}
      <AlertDialog open={isReceiveDialogOpen} onOpenChange={setReceiveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Receipt of Order</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to mark the order for {selectedTransaction?.order_quantity} unit(s) of "{selectedTransaction?.item_name}" as received? This will update your inventory. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleReceiveOrder}>
              Yes, I've Received It
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
