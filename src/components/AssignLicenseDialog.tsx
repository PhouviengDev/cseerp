'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { License, Employee, SparePart, LicenseAssignment, PartType } from '@/types';
import { TransactionType } from '@/types';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { UserPlus, Trash2, Loader2, User, Monitor } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { formatDistanceToNowStrict } from 'date-fns';
import { cn } from '@/lib/utils';

interface AssignLicenseDialogProps {
  license: License;
  onAssignmentChanged: () => void;
}

export function AssignLicenseDialog({ license, onAssignmentChanged }: AssignLicenseDialogProps) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [assets, setAssets] = useState<SparePart[]>([]);
  const [assignments, setAssignments] = useState<LicenseAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAssigning, setIsAssigning] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const { toast } = useToast();

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [
            { data: empData, error: empErr }, 
            { data: assetData, error: assetErr },
            { data: assignmentData, error: assignmentErr },
        ] = await Promise.all([
          supabase.from('employees').select('*'),
          supabase.from('asset_parts').select('*'),
          supabase.from('license_assignments').select('*').eq('license_id', license.id),
        ]);

        if (empErr) throw empErr;
        if (assetErr) throw assetErr;
        if (assignmentErr) throw assignmentErr;

        setEmployees(empData || []);
        setAssets(assetData || []);
        setAssignments(assignmentData || []);
      } catch (error) {
        toast({ title: 'Error fetching data', description: (error as Error).message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [license.id, toast]);

  const handleAssign = async (type: 'employee' | 'asset', id: string, name: string) => {
    setIsAssigning(true);
    const { data: { user } } = await supabase.auth.getUser();
     if (!user || !user.email) {
        toast({ title: 'Not authenticated', variant: 'destructive' });
        setIsAssigning(false);
        return;
    }

    try {
        const { error } = await supabase.from('license_assignments').insert({
            license_id: license.id,
            asset_id: type === 'asset' ? id : null,
            employee_name: type === 'employee' ? name : null,
            user_id: user.id,
        });

        if (error) throw error;
        
        await supabase.from('transactions').insert({
            transaction_type: TransactionType.Issue,
            part_type: 'licenses' as PartType,
            item_code: license.id,
            item_name: license.name,
            image_url: license.image_url,
            issued_quantity: 1,
            issued_by: user.email,
            requested_by: name,
            issue_date: new Date().toISOString(),
            remarks: `License seat assigned to ${name}`,
        });
        
        toast({ title: 'Success', description: `License assigned to ${name}` });
        onAssignmentChanged();
    } catch (error) {
        toast({ title: 'Error assigning license', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setIsAssigning(false);
    }
  };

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

        const checkinFrom = assignment.employee_name || `Computer ${assignment.asset_id?.substring(0,8)}`;
        await supabase.from('transactions').insert({
            transaction_type: TransactionType.Receive,
            part_type: 'licenses' as PartType,
            item_code: license.id,
            item_name: license.name,
            image_url: license.image_url,
            received_quantity: 1,
            received_by: user.email,
            requested_by: checkinFrom,
            receiving_datetime: new Date().toISOString(),
            remarks: `License seat returned from ${checkinFrom}`,
        });

        toast({ title: 'Success', description: 'License assignment has been removed.' });
        onAssignmentChanged();
    } catch (error) {
        toast({ title: 'Error unassigning license', description: (error as Error).message, variant: 'destructive' });
    } finally {
        setIsDeleting(null);
    }
  };

  return (
    <div className="space-y-4">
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
                      {a.employee_name ? <User className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
                      <span>{a.employee_name || `Computer ${a.asset_id?.substring(0,8)}`}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                      {a.employee_name ? 'Employee' : 'Computer'}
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

      <Popover>
        <PopoverTrigger asChild>
          <Button disabled={isAssigning || (assignments.length >= license.total_seats)}>
            {isAssigning ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
            Assign New Seat
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0">
          <Command>
            <CommandInput placeholder="Search employee or computer..." />
            <CommandList>
                <CommandEmpty>No results found.</CommandEmpty>
                <CommandGroup heading="Employees">
                    {employees.map(emp => (
                        <CommandItem key={`emp-${emp.id}`} onSelect={() => handleAssign('employee', emp.id, emp.name)}>
                            <User className="mr-2 h-4 w-4 opacity-50" />
                            {emp.name}
                        </CommandItem>
                    ))}
                </CommandGroup>
                <CommandGroup heading="Computers">
                     {assets.map(asset => (
                        <CommandItem key={`asset-${asset.id}`} onSelect={() => handleAssign('asset', asset.id, asset.asset_name || `Asset ${asset.id.substring(0,8)}`)}>
                           <Monitor className="mr-2 h-4 w-4 opacity-50" />
                           {asset.asset_name || `Asset ${asset.id.substring(0,8)}`} ({asset.serial_number})
                        </CommandItem>
                    ))}
                </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
