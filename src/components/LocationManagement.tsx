'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import type { Location } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PlusCircle, Edit, Trash2, Search, Download } from 'lucide-react';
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
import { Skeleton } from './ui/skeleton';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from './ui/form';
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Switch } from './ui/switch';

const formSchema = z.object({
  name: z.string().min(1, 'Name is required.'),
  code: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zip: z.string().optional(),
  country: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  guest_wifi_available: z.boolean().default(false),
});

type LocationFormValues = z.infer<typeof formSchema>;

function LocationForm({ location, onFormSubmitted }: { location: Location | null, onFormSubmitted: (loc: Location) => void }) {
    const { toast } = useToast();
    const form = useForm<LocationFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: location?.name || '',
            code: location?.code || '',
            image_url: location?.image_url || '',
            address: location?.address || '',
            city: location?.city || '',
            state: location?.state || '',
            zip: location?.zip || '',
            country: location?.country || '',
            phone: location?.phone || '',
            email: location?.email || '',
            guest_wifi_available: location?.guest_wifi_available || false,
        },
    });

    async function onSubmit(values: LocationFormValues) {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('You must be logged in.');

            const submissionData = { ...values, user_id: user.id };

            if (location) {
                const { data: updatedLocation, error } = await supabase.from('locations').update(submissionData).eq('id', location.id).select().single();
                if (error) throw error;
                toast({ title: 'Success!', description: 'Location updated.' });
                onFormSubmitted(updatedLocation);
            } else {
                const { data: newLocation, error } = await supabase.from('locations').insert(submissionData).select().single();
                if (error) throw error;
                toast({ title: 'Success!', description: 'Location created.' });
                onFormSubmitted(newLocation);
            }
        } catch (error) {
            toast({ title: 'Error saving location', description: (error as Error).message, variant: 'destructive' });
        }
    }

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                 <FormField control={form.control} name="name" render={({ field }) => <FormItem><FormLabel>Name *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
                <FormField control={form.control} name="image_url" render={({ field }) => <FormItem><FormLabel>Image URL</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
                <FormField control={form.control} name="address" render={({ field }) => <FormItem><FormLabel>Address</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={form.control} name="city" render={({ field }) => <FormItem><FormLabel>City</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>} />
                    <FormField control={form.control} name="state" render={({ field }) => <FormItem><FormLabel>State</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>} />
                    <FormField control={form.control} name="zip" render={({ field }) => <FormItem><FormLabel>Zip</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>} />
                    <FormField control={form.control} name="country" render={({ field }) => <FormItem><FormLabel>Country</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>} />
                </div>
                <FormField control={form.control} name="phone" render={({ field }) => <FormItem><FormLabel>Phone</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
                <FormField control={form.control} name="email" render={({ field }) => <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" {...field} /></FormControl><FormMessage /></FormItem>} />
                <FormField control={form.control} name="guest_wifi_available" render={({ field }) => <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm"><FormLabel>Guest Wifi Available</FormLabel><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl></FormItem>} />
                <div className="flex justify-end pt-4">
                    <Button type="submit" disabled={form.formState.isSubmitting}>
                        {form.formState.isSubmitting ? 'Saving...' : 'Save'}
                    </Button>
                </div>
            </form>
        </Form>
    );
}

export function LocationManagement() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setFormOpen] = useState(false);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const { toast } = useToast();

  const fetchLocations = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('locations')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      setLocations(data || []);
    } catch (error) {
      toast({
        title: 'Error fetching locations',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  const openFormDialog = (location: Location | null) => {
    setSelectedLocation(location);
    setFormOpen(true);
  };
  
  const openDeleteDialog = (location: Location) => {
    setSelectedLocation(location);
    setDeleteDialogOpen(true);
  };

  const handleFormSubmitted = () => {
      fetchLocations();
      setFormOpen(false);
  };

  const handleDelete = async () => {
    if (!selectedLocation) return;
    try {
      const { error } = await supabase.from('locations').delete().eq('id', selectedLocation.id);
      if (error) throw error;
      toast({ title: 'Success', description: 'Location deleted successfully.' });
      setDeleteDialogOpen(false);
      fetchLocations();
    } catch(error) {
      toast({ title: 'Error Deleting', description: (error as Error).message, variant: 'destructive' });
    }
  }

  const handleSeedData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({ title: 'You must be logged in to seed data.', variant: 'destructive'});
        return;
      }
      
      const locationsToSeed = [
        { code: 'CSE', name: 'CSE', user_id: user.id },
        { code: 'NEM', name: 'NEM', user_id: user.id },
        { code: 'NK2', name: 'NK2', user_id: user.id },
        { code: 'NK3', name: 'NK3', user_id: user.id },
        { code: 'NNG3A', name: 'NNG3A', user_id: user.id },
        { code: 'NPC', name: 'NPC', user_id: user.id },
        { code: 'XNN1', name: 'XNN1', user_id: user.id },
      ];

      const { data: existingLocations, error: fetchError } = await supabase.from('locations').select('code');
      if (fetchError) throw fetchError;
      
      const existingCodes = new Set(existingLocations.map(loc => loc.code));
      const newLocations = locationsToSeed.filter(loc => !existingCodes.has(loc.code));

      if (newLocations.length === 0) {
        toast({ title: 'Data already seeded', description: 'All seed locations already exist in the database.'});
        return;
      }

      const { error } = await supabase.from('locations').insert(newLocations);
      if (error) throw error;
      
      toast({ title: 'Success', description: `${newLocations.length} new locations have been seeded.` });
      fetchLocations(); // Refresh the list
    } catch (error) {
      toast({ title: 'Error seeding data', description: (error as Error).message, variant: 'destructive' });
    }
  };
  
   const filteredLocations = useMemo(() => {
    return locations.filter(loc => 
      loc.name?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [locations, searchQuery]);

  const paginatedLocations = useMemo(() => {
    const startIndex = (page - 1) * rowsPerPage;
    return filteredLocations.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredLocations, page, rowsPerPage]);

  const totalPages = Math.ceil(filteredLocations.length / rowsPerPage);

  return (
    <div className="p-4 sm:p-8">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">Locations ({filteredLocations.length})</h1>
        <div className="flex items-center gap-2">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-full sm:w-auto"
                />
            </div>
          <Button variant="outline" disabled><Download className="mr-2 h-4 w-4"/>Export</Button>
          <Button onClick={handleSeedData}>Seed Data</Button>
          <Button onClick={() => openFormDialog(null)}>
            <PlusCircle className="mr-2 h-4 w-4" />
            New
          </Button>
        </div>
      </div>
      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="px-4 w-[50px]"><Checkbox /></TableHead>
              <TableHead className="w-[60px]">Image</TableHead>
              <TableHead>CODE</TableHead>
              <TableHead>NAME</TableHead>
              <TableHead>ADDRESS</TableHead>
              <TableHead>CITY</TableHead>
              <TableHead>STATE</TableHead>
              <TableHead>ZIP</TableHead>
              <TableHead>COUNTRY</TableHead>
              <TableHead>EMAIL</TableHead>
              <TableHead>PHONE</TableHead>
              <TableHead>GUEST WIFI</TableHead>
              <TableHead className="text-center">EDIT</TableHead>
              <TableHead className="text-center">DELETE</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(3)].map((_, i) => (
                <TableRow key={i}>
                    <TableCell className="px-4"><Checkbox /></TableCell>
                    <TableCell><Skeleton className="h-10 w-10 rounded-md" /></TableCell>
                    {[...Array(11)].map((_, j) => (
                       <TableCell key={j}><Skeleton className="h-5 w-full" /></TableCell>
                    ))}
                    <TableCell className="text-center"><Skeleton className="h-8 w-8 mx-auto" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="h-8 w-8 mx-auto" /></TableCell>
                </TableRow>
              ))
            ) : paginatedLocations.length > 0 ? (
              paginatedLocations.map((location) => (
                <TableRow key={location.id}>
                  <TableCell className="px-4"><Checkbox /></TableCell>
                  <TableCell>
                    <img src={location.image_url || `https://picsum.photos/seed/${location.id}/40/40`} alt={location.name} className="h-10 w-10 rounded-md object-cover"/>
                  </TableCell>
                  <TableCell>{location.code || '-'}</TableCell>
                  <TableCell className="font-medium">{location.name}</TableCell>
                  <TableCell>{location.address || '-'}</TableCell>
                  <TableCell>{location.city || '-'}</TableCell>
                  <TableCell>{location.state || '-'}</TableCell>
                  <TableCell>{location.zip || '-'}</TableCell>
                  <TableCell>{location.country || '-'}</TableCell>
                  <TableCell>{location.email || '-'}</TableCell>
                  <TableCell>{location.phone || '-'}</TableCell>
                  <TableCell>{location.guest_wifi_available ? 'Yes' : 'No'}</TableCell>
                  <TableCell className="text-center">
                    <Button variant="ghost" size="icon" onClick={() => openFormDialog(location)}>
                        <Edit className="h-4 w-4" />
                    </Button>
                  </TableCell>
                  <TableCell className="text-center">
                    <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(location)} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={14} className="h-24 text-center">
                  No locations found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

       <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Show</span>
            <Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}>
              <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectContent>
            </Select>
            <span>items per page</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>{'< Prev'}</Button>
            <span>{page} of {totalPages || 1}</span>
            <Button variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>{'Next >'}</Button>
          </div>
        </div>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent>
            <DialogHeader>
              <DialogTitle>{selectedLocation ? 'Edit Location' : 'Create New Location'}</DialogTitle>
            </DialogHeader>
            <LocationForm location={selectedLocation} onFormSubmitted={handleFormSubmitted} />
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the location "{selectedLocation?.name}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
