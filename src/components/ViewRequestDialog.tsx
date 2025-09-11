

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
import { CheckCircle, Loader2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';

interface ViewRequestDialogProps {
  requestId: string;
  onRequestApproved: () => void;
}

type RequestItemWithDetails = PurchaseRequestItem & {
  spare_parts: {
    item_code: string;
    item_name: string;
    image_url?: string;
    unit_of_measure?: string;
    locations?: { name: string, code: string };
  }
};

type FullRequest = PurchaseRequest & {
    purchase_request_items: RequestItemWithDetails[];
}


export function ViewRequestDialog({ requestId, onRequestApproved }: ViewRequestDialogProps) {
  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<FullRequest | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();

  const fetchRequestDetails = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('purchase_requests')
          .select(`
            *,
            purchase_request_items (
                *,
                spare_parts (
                    item_code,
                    item_name,
                    image_url,
                    unit_of_measure,
                    locations ( name, code )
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
  }, [requestId, toast]);
  
  const handleApproval = async (newStatus: RequestStatus) => {
    if (!request) return;
    setIsProcessing(true);
    try {
       const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({ title: 'Not authenticated', variant: 'destructive' });
        setIsProcessing(false);
        return;
      }
      
      const { error } = await supabase
        .from('purchase_requests')
        .update({ 
            approved_date: new Date().toISOString(), 
            status: newStatus,
            approved_by: user.email
         })
        .eq('id', request.id);

      if (error) throw error;

      toast({
        title: `Request ${newStatus}!`,
        description: `You have successfully ${newStatus.toLowerCase()} this purchase request.`,
      });
      onRequestApproved();
    } catch (error) {
      toast({
        title: 'Approval Error',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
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
      case RequestStatus.Approved:
        return 'default';
      case RequestStatus.Cancelled:
      case RequestStatus.Rejected:
        return 'destructive';
      case RequestStatus.Processing:
        return 'warning';
      default:
        return 'secondary';
    }
  }
  
  const getRequestLocation = (req: FullRequest): string => {
    if (req.purchase_request_items && req.purchase_request_items.length > 0) {
      for (const item of req.purchase_request_items) {
        if (item.spare_parts && item.spare_parts.locations && item.spare_parts.locations.name) {
          return item.spare_parts.locations.name;
        }
      }
    }
    return 'N/A';
  }

  const totalCost = request.purchase_request_items.reduce((acc, item) => acc + Number(item.total_price || 0), 0);
  const canApprove = request.purchase_request_items.every(item => item.unit_price && Number(item.unit_price) > 0);
  const isActionable = request.status === RequestStatus.Submitted;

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
                    <p className="font-medium">{getRequestLocation(request)}</p>
                </div>
                <div>
                    <p className="text-muted-foreground">Estimated Cost</p>
                    <p className="font-medium">${Number(totalCost).toFixed(2)}</p>
                </div>
                {request.approved_date && (
                    <div className="col-span-2">
                        <p className="text-muted-foreground">Manager Approval</p>
                        <p className={`font-medium flex items-center gap-2 ${request.status === RequestStatus.Approved ? 'text-green-600' : 'text-red-600'}`}>
                           {request.status === RequestStatus.Approved ? <ThumbsUp className="h-4 w-4" /> : <ThumbsDown className="h-4 w-4" />}
                           {request.status} by {request.approved_by} on {format(new Date(request.approved_date), 'PPP p')}
                        </p>
                    </div>
                )}
            </CardContent>
            {isActionable && (
              <CardFooter className="gap-4">
                  <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span tabIndex={0}>
                                <Button onClick={() => handleApproval(RequestStatus.Approved)} disabled={isProcessing || !canApprove} variant="default">
                                    {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <ThumbsUp className="mr-2"/>}
                                    Approve
                                </Button>
                            </span>
                        </TooltipTrigger>
                        {!canApprove && (
                            <TooltipContent>
                                <p>All items must have a unit price before approving.</p>
                            </TooltipContent>
                        )}
                    </Tooltip>
                  </TooltipProvider>
                  <Button onClick={() => handleApproval(RequestStatus.Rejected)} disabled={isProcessing} variant="destructive">
                      {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <ThumbsDown className="mr-2"/>}
                      Reject
                  </Button>
              </CardFooter>
            )}
        </Card>

      <div className="rounded-md border">
        <div className="relative w-full overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">Image</TableHead>
                <TableHead>Item Name</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead>Total Price</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {request.purchase_request_items.length > 0 ? (
                request.purchase_request_items.map((item) => (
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
                    <TableCell>
                      {item.quantity}
                    </TableCell>
                    <TableCell>
                      {item.unit_price ? `$${Number(item.unit_price).toFixed(2)}` : <span className="text-muted-foreground">N/A</span>}
                    </TableCell>
                     <TableCell>
                      {item.total_price ? `$${Number(item.total_price).toFixed(2)}` : <span className="text-muted-foreground">N/A</span>}
                    </TableCell>
                     <TableCell>
                      {item.currency || 'N/A'}
                    </TableCell>
                    <TableCell>
                       {item.notes || 'N/A'}
                    </TableCell>
                  </TableRow>
                ))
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

    