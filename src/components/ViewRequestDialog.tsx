

'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PurchaseRequest, PurchaseRequestItem } from '@/types';
import { RequestStatus } from '@/types';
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
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from './ui/skeleton';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from './ui/card';
import { CheckCircle, Loader2, ThumbsDown, ThumbsUp, HelpCircle } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';

interface ViewRequestDialogProps {
  requestId: string;
  onRequestConfirmed: () => void;
}

type RequestItemWithDetails = PurchaseRequestItem & {
  spare_parts: {
    item_code: string;
    item_name: string;
    image_url?: string;
    unit_of_measure?: string;
  }
};

type FullRequest = PurchaseRequest & {
    locations: { name: string; code: string; };
    purchase_request_items: RequestItemWithDetails[];
}


export function ViewRequestDialog({ requestId, onRequestConfirmed: onRequestConfirmed }: ViewRequestDialogProps) {
  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<FullRequest | null>(null);
  const [isProcessing, setIsProcessing] = useState<string | null>(null); // Store item ID being processed
  const { toast } = useToast();

  const fetchRequestDetails = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('purchase_requests')
          .select(`
            *,
            locations ( name, code ),
            purchase_request_items (
                *,
                spare_parts (
                    item_code,
                    item_name,
                    image_url,
                    unit_of_measure
                )
            )
          `)
          .eq('id', requestId)
          .single();

        if (error) throw error;
        
        if (data) {
          setRequest(data as any);
        }
      } catch (error) {
        toast({
          title: 'Error fetching request details',
          description: (error as Error).message,
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };

  useEffect(() => {
    if (requestId) {
      fetchRequestDetails();
    }
  }, [requestId]);
  
  const handleItemConfirmation = async (item: PurchaseRequestItem, newStatus: RequestStatus.Confirmed | RequestStatus.Rejected) => {
    setIsProcessing(item.id);
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || !user.email) {
            toast({ title: 'Error', description: 'Could not identify the current user.', variant: 'destructive'});
            setIsProcessing(null);
            return;
        }


      const { error: itemUpdateError } = await supabase
        .from('purchase_request_items')
        .update({ status: newStatus })
        .eq('id', item.id);

      if (itemUpdateError) throw itemUpdateError;
      
      // Refresh local state for the item
      const updatedItems = request!.purchase_request_items.map(i => 
        i.id === item.id ? { ...i, status: newStatus } : i
      );
      
      const allItemsDecided = updatedItems.every(i => i.status === RequestStatus.Confirmed || i.status === RequestStatus.Rejected);

      if (allItemsDecided) {
        const hasConfirmedItems = updatedItems.some(i => i.status === RequestStatus.Confirmed);
        const finalRequestStatus = hasConfirmedItems ? RequestStatus.Confirmed : RequestStatus.Rejected;
        
        const { error: requestUpdateError } = await supabase
          .from('purchase_requests')
          .update({ 
              status: finalRequestStatus, 
              approved_by: user.email, 
              approved_date: new Date().toISOString() 
            })
          .eq('id', requestId);
        
        if (requestUpdateError) throw requestUpdateError;
        
        setRequest(prev => prev ? { ...prev, status: finalRequestStatus, purchase_request_items: updatedItems, approved_by: user.email } : null);
        
        toast({
          title: 'Request Finalized',
          description: `All items have been reviewed. The request is now ${finalRequestStatus.toLowerCase()}.`
        });
        onRequestConfirmed();
      } else {
         setRequest(prev => prev ? { ...prev, purchase_request_items: updatedItems } : null);
         toast({ title: 'Item Updated', description: `${item.item_name || 'Item'} has been ${newStatus.toLowerCase()}.`})
      }

    } catch (error) {
       toast({
        title: 'Confirmation Error',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(null);
    }
  };


  if (loading) {
    return (
        <div className="space-y-4 p-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
        </div>
    )
  }

  if (!request) {
    return <p className="p-4">Request not found.</p>
  }

  const getStatusBadgeVariant = (status: RequestStatus): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' => {
     switch (status) {
      case RequestStatus.Completed:
        return 'success';
      case RequestStatus.Confirmed:
        return 'default';
      case RequestStatus.Cancelled:
      case RequestStatus.Rejected:
        return 'destructive';
      case RequestStatus.Processing:
      case RequestStatus.Updated:
        return 'warning';
      default:
        return 'secondary';
    }
  }

  const getItemStatusBadgeVariant = (status?: string | null): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' => {
     switch (status) {
      case RequestStatus.Confirmed:
        return 'success';
      case RequestStatus.Rejected:
        return 'destructive';
      default:
        return 'secondary';
    }
  };

  const totalCost = request.purchase_request_items.reduce((acc, item) => acc + Number(item.total_price || 0), 0);

  return (
    <div className="space-y-6 max-h-[75vh] overflow-y-auto p-1">
        <Card>
            <CardHeader>
                <CardTitle>Request Summary</CardTitle>
                <CardDescription>
                    Request #{request.id.substring(0,8)} created on {format(new Date(request.created_at), 'PPP')}
                </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                    <p className="text-muted-foreground">Request Date</p>
                    <p className="font-medium">{format(new Date(request.request_date), 'PPP')}</p>
                </div>
                 <div>
                    <p className="text-muted-foreground">Total Items</p>
                    <p className="font-medium">{request.total_items}</p>
                </div>
                <div>
                    <p className="text-muted-foreground">Status</p>
                    <Badge variant={getStatusBadgeVariant(request.status)}>{request.status}</Badge>
                </div>
                <div>
                    <p className="text-muted-foreground">Location</p>
                    <p className="font-medium">{request.locations?.name || 'N/A'}</p>
                </div>
                <div>
                    <p className="text-muted-foreground">Estimated Cost</p>
                    <p className="font-medium">${Number(totalCost).toFixed(2)}</p>
                </div>
                {request.approved_date && (
                    <div className="col-span-2">
                        <p className="text-muted-foreground">Specification Confirmation</p>
                        <p className={`font-medium flex items-center gap-2 ${request.status === RequestStatus.Confirmed ? 'text-green-600' : 'text-red-600'}`}>
                           {request.status === RequestStatus.Confirmed ? <ThumbsUp className="h-4 w-4" /> : <ThumbsDown className="h-4 w-4" />}
                           {request.status} by {request.approved_by} on {format(new Date(request.approved_date), 'PPP p')}
                        </p>
                    </div>
                )}
            </CardContent>
        </Card>

      <div className="rounded-md border">
        <div className="relative w-full overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">Image</TableHead>
                <TableHead>Item Name</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Remarks</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {request.purchase_request_items.length > 0 ? (
                request.purchase_request_items.map((item) => {
                  const isActionable = item.status === RequestStatus.Submitted || request.status === RequestStatus.Updated;
                  const canConfirm = item.unit_price && Number(item.unit_price) > 0;
                  return (
                    <TableRow key={item.id}>
                        <TableCell>
                            <img 
                                src={item.image_url || 'https://placehold.co/60'} 
                                alt={item.item_name || 'Part image'} 
                                className="w-12 h-12 object-cover rounded-md" 
                            />
                        </TableCell>
                        <TableCell className="font-medium">
                        {item.item_name || item.spare_parts.item_name}
                        </TableCell>
                        <TableCell>{item.quantity}</TableCell>
                        <TableCell>
                        {item.unit_price ? `$${Number(item.unit_price).toFixed(2)}` : <span className="text-muted-foreground">N/A</span>}
                        </TableCell>
                        <TableCell>
                            <Badge variant={getItemStatusBadgeVariant(item.status)}>{item.status || 'N/A'}</Badge>
                        </TableCell>
                        <TableCell>{item.notes || 'N/A'}</TableCell>
                        <TableCell className="text-right">
                            {isActionable ? (
                                <div className="flex gap-2 justify-end">
                                    <TooltipProvider>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <span tabIndex={0}>
                                                     <Button 
                                                        size="icon" 
                                                        variant="outline"
                                                        className="h-8 w-8 text-green-600 hover:bg-green-50 hover:text-green-700 border-green-200"
                                                        onClick={() => handleItemConfirmation(item, RequestStatus.Confirmed)}
                                                        disabled={isProcessing !== null || !canConfirm}
                                                    >
                                                        {isProcessing === item.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <CheckCircle className="h-4 w-4" />}
                                                    </Button>
                                                </span>
                                            </TooltipTrigger>
                                            {!canConfirm && (
                                                <TooltipContent>
                                                    <p>Item must have a unit price to be confirmed.</p>
                                                </TooltipContent>
                                            )}
                                        </Tooltip>
                                    </TooltipProvider>
                                     <TooltipProvider>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <span tabIndex={0}>
                                                     <Button 
                                                        size="icon" 
                                                        variant="outline" 
                                                        className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700 border-red-200"
                                                        onClick={() => handleItemConfirmation(item, RequestStatus.Rejected)}
                                                        disabled={isProcessing !== null || !canConfirm}
                                                    >
                                                        {isProcessing === item.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <ThumbsDown className="h-4 w-4" />}
                                                    </Button>
                                                </span>
                                            </TooltipTrigger>
                                            {!canConfirm && (
                                                <TooltipContent>
                                                    <p>Item must have a unit price to be rejected.</p>
                                                </TooltipContent>
                                            )}
                                        </Tooltip>
                                     </TooltipProvider>
                                </div>
                            ) : (
                                <span className="text-muted-foreground text-xs italic">Reviewed</span>
                            )}
                        </TableCell>
                    </TableRow>
                  )
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center">
                    No items found in this request.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
