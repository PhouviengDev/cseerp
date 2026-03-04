
'use client';

import { useEffect, useMemo, useState, useRef } from 'react';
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
import { PlusCircle, Edit, Trash2, Search, Download, Upload, Loader2, Hash, Info, ImageIcon, MapPin } from 'lucide-react';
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
import Link from 'next/link';

const formSchema = z.object({
  name: z.string().min(1, 'Name is required.'),
  code: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
  address: z.string().optional(),
});

type LocationFormValues = z.infer<typeof formSchema>;

function LocationForm({ location, onFormSubmitted, nextCode }: { location: Location | null, onFormSubmitted: (loc: Location) => void, nextCode?: string }) {
    const { toast } = useToast();
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const form = useForm<LocationFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: location?.name || '',
            code: location?.code || nextCode || '',
            image_url: location?.image_url || '',
            address: location?.address || '',
        },
    });

    const handleUploadClick = () => fileInputRef.current?.click();

    const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setIsUploading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('User not authenticated.');
            const fileExt = file.name.split('.').pop();
            const fileName = `${user.id}-${Date.now()}.${fileExt}`;
            const filePath = `locations/${fileName}`;
            const { error: uploadError } = await supabase.storage.from('images').upload(filePath, file);
            if (uploadError) throw uploadError;
            const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
            form.setValue('image_url', publicUrl, { shouldValidate: true });
            toast({ title: 'Image uploaded!' });
        } catch (error) {
            toast({ title: 'Upload Error', description: (error as Error).message, variant: 'destructive' });
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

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

    const imageUrl = form.watch('image_url');

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={form.control} name="code" render={({ field }) => <FormItem><FormLabel className="flex items-center gap-2"><Hash className="h-3.5 w-3.5" />Code</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>} />
                    <FormField control={form.control} name="name" render={({ field }) => <FormItem><FormLabel className="flex items-center gap-2"><Info className="h-3.5 w-3.5" />Name *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
                    <FormField control={form.control} name="image_url" render={({ field }) => (
                        <FormItem className="md:col-span-2">
                            <FormLabel className="flex items-center gap-2"><ImageIcon className="h-3.5 w-3.5" />Image</FormLabel>
                            <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" />
                            {imageUrl ? (
                                <div className="flex items-start gap-4">
                                    <img src={imageUrl} alt="Preview" className="h-24 w-24 rounded-md object-cover border" />
                                    <div className="flex flex-col gap-2 pt-1">
                                        <Button type="button" variant="outline" size="sm" onClick={handleUploadClick} disabled={isUploading}>
                                            {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}Replace
                                        </Button>
                                        <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => field.onChange('')}>
                                            <Trash2 className="mr-2 h-4 w-4" />Remove
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <FormControl>
                                    <Button type="button" variant="outline" className="w-full border-dashed h-20 flex flex-col gap-1" onClick={handleUploadClick} disabled={isUploading}>
                                        {isUploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
                                        <span className="text-sm text-muted-foreground">Click to upload image</span>
                                    </Button>
                                </FormControl>
                            )}
                            <FormMessage />
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="address" render={({ field }) => <FormItem className="md:col-span-2"><FormLabel className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />Address</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>} />
                </div>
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

  const nextCode = useMemo(() => {
    let maxNum = 0;
    locations.forEach(loc => {
      const num = parseInt(loc.code || '', 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    });
    return String(maxNum + 1).padStart(2, '0');
  }, [locations]);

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
              <TableHead className="px-4 w-[50px]"><Checkbox disabled /></TableHead>
              <TableHead className="w-[60px]">Image</TableHead>
              <TableHead>CODE</TableHead>
              <TableHead>NAME</TableHead>
              <TableHead>ADDRESS</TableHead>
              <TableHead className="text-center">EDIT</TableHead>
              <TableHead className="text-center">DELETE</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(3)].map((_, i) => (
                <TableRow key={i}>
                    <TableCell className="px-4"><Checkbox disabled /></TableCell>
                    <TableCell><Skeleton className="h-10 w-10 rounded-md" /></TableCell>
                    {[...Array(4)].map((_, j) => (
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
                    <Link href={`/data-manage/locations/${location.id}`}>
                      <img src={location.image_url || 'https://placehold.co/40'} alt={location.name || 'Location'} className="h-10 w-10 rounded-md object-cover"/>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link href={`/data-manage/locations/${location.id}`} className="hover:underline text-primary">
                      {location.code || '-'}
                    </Link>
                  </TableCell>
                  <TableCell className="font-medium">
                     <Link href={`/data-manage/locations/${location.id}`} className="hover:underline text-primary">
                        {location.name}
                     </Link>
                  </TableCell>
                  <TableCell>{location.address || '-'}</TableCell>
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
                <TableCell colSpan={7} className="h-24 text-center">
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
            <LocationForm location={selectedLocation} onFormSubmitted={handleFormSubmitted} nextCode={nextCode} />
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
