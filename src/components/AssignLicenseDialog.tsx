
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { License, LicenseAssignment } from '@/types';
import { TransactionType } from '@/types';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { UserPlus, Trash2, Loader2, User, Briefcase } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDistanceToNowStrict } from 'date-fns';
import { CheckoutLicenseForm } from './CheckoutLicenseForm';

interface AssignLicenseDialogProps {
  license: License;
  onAssignmentChanged: () => void;
}

export function AssignLicenseDialog({ license, onAssignmentChanged }: AssignLicenseDialogProps) {
  const [assignments, setAssignments] = useState<LicenseAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const { toast } = useToast();

  const fetchAssignments = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('license_assignments')
        .select('*, projects(name)')
        .eq('license_id', license.id);

      if (error) throw error;
      setAssignments(data || []);
    } catch (error) {
      toast({ title: 'Error fetching assignments', description: (error as Error).message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
  }, [license.id]);

  const handleUnassign = async (assignment: LicenseAssignment) => {
    setIsDeleting(assignment.id);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email) {
        toast({ title: 'Not authenticated', variant: 'destructive' });
        setIsDeleting(null);
        return;
    }
    try {
        const { error } = await supabase.from('license_assignments').delete().eq('id', assignment.id);
        if (error) throw error;

        const checkinFrom = assignment.employee_name || (assignment as any).projects?.name || 'N/A';
        
        await supabase.from('transactions').insert({
            transaction_type: TransactionType.Receive,
            part_type: 'licenses',
            item_code: license.id,
            item_name: license.name,
            image_url: license.image_url,
            received_quantity: 1,
            received_by: user.email,
            requested_by: checkinFrom,
            receiving_datetime: new Date().toISOString(),
            remarks: `License seat returned from ${checkinFrom}`,
        });

        toast({ title: 'Success', description: 'License seat returned' });
        onAssignmentChanged();
        fetchAssignments();
    } catch (error) {
        toast({ title: 'Error unassigning license', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setIsDeleting(null);
    }
  };

  if (isAdding) {
    return (
      <CheckoutLicenseForm 
        license={license} 
        onCheckoutComplete={() => {
          setIsAdding(false);
          onAssignmentChanged();
          fetchAssignments();
        }}
        onCancel={() => setIsAdding(false)}
      />
    );
  }

  const availableSeats = license.total_seats - assignments.length;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center px-1">
        <div>
          <h2 className="text-xl font-bold">Seats for: {license.name}</h2>
          <p className="text-sm text-muted-foreground">{availableSeats} of {license.total_seats} seats available.</p>
        </div>
        <Button onClick={() => setIsAdding(true)} disabled={availableSeats <= 0}>
          <UserPlus className="mr-2 h-4 w-4" />
          Assign New Seat
        </Button>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Assigned To</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
                <TableRow><TableCell colSpan={4} className="h-24 text-center">Loading assignments...</TableCell></TableRow>
            ) : assignments.length > 0 ? (
              assignments.map(a => (
                <TableRow key={a.id}>
                  <TableCell>
                    <div className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                      {a.employee_name ? <User className="h-3.5 w-3.5" /> : <Briefcase className="h-3.5 w-3.5" />}
                      <span>{a.employee_name || (a as any).projects?.name || 'N/A'}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                      {a.employee_name ? 'Employee' : 'Project'}
                  </TableCell>
                  <TableCell className="text-xs">{formatDistanceToNowStrict(new Date(a.created_at), {addSuffix: true})}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => handleUnassign(a)} disabled={!!isDeleting}>
                      {isDeleting === a.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4 text-destructive" />}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center">No seats assigned yet.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
