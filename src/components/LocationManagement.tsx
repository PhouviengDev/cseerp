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
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PlusCircle, Edit, Trash2, Search, Download, Upload, Loader2, Hash, Info, ImageIcon, MapPin, ChevronRight, Save } from 'lucide-react';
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
import { Card, CardContent } from './ui/card';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';

const formSchema = z.object({
  name: z.string().min(1, 'Name is required.'),
  code: z.string().optional(),
  image_url: z.string().url().optional().or(z.literal('')),
  address: z.string().optional(),
});

type LocationFormValues = z.infer<typeof formSchema>;

function LocationForm({ location, onFormSubmitted, nextCode }: { location: Location | null, onFormSubmitted: (loc: Location) => void, nextCode?: string }) {
    const { t } = useLanguage();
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
            constfilePath = `locations/${fileName}`;
            const { error: uploadError } = await supabase.storage.from('images').upload(filePath, file);
            if (uploadError) throw uploadError;
            const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(filePath);
            form.setValue('image_url', publicUrl, { shouldValidate: true });
            toast({ title: t('Image uploaded!') });
        } catch (error) {
            toast({ title: t('Upload Error'), description: (error as Error).message, variant: 'destructive' });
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
                onFormSubmitted(updatedLocation);
            } else {
                const { data: newLocation, error } = await supabase.from('locations').insert(submissionData).select().single();
                if (error) throw error;
                onFormSubmitted(newLocation);
            }
        } catch (error) {
            toast({ title: t('Error saving location'), description: (error as Error).message, variant: 'destructive' });
        }
    }

    const imageUrl = form.watch('image_url');

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={form.control} name="code" render={({ field }) => <FormItem><FormLabel className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Hash className="h-3.5 w-3.5" />{t('Location Code')}</FormLabel><FormControl><Input {...field} value={field.value || ''} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-mono font-bold focus:bg-white transition-all" /></FormControl><FormMessage /></FormItem>} />
                    <FormField control={form.control} name="name" render={({ field }) => <FormItem><FormLabel className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><Info className="h-3.5 w-3.5" />{t('Site Name')}</FormLabel><FormControl><Input {...field} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-bold focus:bg-white transition-all" /></FormControl><FormMessage /></FormItem>} />
                    <FormField control={form.control} name="image_url" render={({ field }) => (
                        <FormItem className="md:col-span-2">
                            <FormLabel className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><ImageIcon className="h-3.5 w-3.5" />{t('Site Thumbnail')}</FormLabel>
                            <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} accept="image/*" />
                            <div className="flex items-center gap-6 mt-2">
                                <div className="size-24 rounded-2xl border-2 border-dashed bg-slate-50 flex items-center justify-center overflow-hidden shrink-0 transition-all hover:bg-slate-100">
                                    {imageUrl ? <img src={imageUrl} alt="Preview" className="h-full w-full object-cover" /> : <ImageIcon className="h-8 w-8 text-slate-200" />}
                                </div>
                                <div className="flex flex-col gap-2">
                                    <Button type="button" variant="outline" size="sm" onClick={handleUploadClick} disabled={isUploading} className="rounded-xl h-9 border-slate-200 font-bold text-[10px] uppercase tracking-widest px-4">
                                        {isUploading ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Upload className="mr-2 h-3.5 w-3.5" />}
                                        {imageUrl ? t('Replace') : t('Upload Image')}
                                    </Button>
                                    {imageUrl && <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/5 rounded-xl h-9 font-bold text-[10px] uppercase tracking-widest px-4" onClick={() => field.onChange('')}><Trash2 className="mr-2 h-3.5 w-3.5" />{t('Remove')}</Button>}
                                </div>
                            </div>
                            <FormMessage />
                        </FormItem>
                    )} />
                    <FormField control={form.control} name="address" render={({ field }) => <FormItem className="md:col-span-2"><FormLabel className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1 flex items-center gap-2"><MapPin className="h-3.5 w-3.5" />{t('Physical Address')}</FormLabel><FormControl><Input {...field} value={field.value || ''} className="h-12 rounded-2xl bg-slate-50 border-slate-100 font-medium focus:bg-white transition-all" /></FormControl><FormMessage /></FormItem>} />
                </div>
                <DialogFooter className="gap-2 pt-4">
                    <DialogClose asChild><Button type="button" variant="ghost" className="rounded-xl font-bold text-xs uppercase tracking-widest h-12">{t('Cancel')}</Button></DialogClose>
                    <Button type="submit" disabled={form.formState.isSubmitting} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 transition-all font-bold text-xs uppercase tracking-widest shadow-lg">
                        <Save className="mr-2 h-4 w-4" /> {t('Save Location')}
                    </Button>
                </DialogFooter>
            </form>
        </Form>
    );
}

export function LocationManagement() {
  const { t } = useLanguage();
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
        title: t('Error fetching locations'),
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
      toast({ title: t('Location Deleted') });
      setDeleteDialogOpen(false);
      fetchLocations();
    } catch(error) {
      toast({ title: t('Error Deleting'), description: (error as Error).message, variant: 'destructive' });
    }
  }
  
   const filteredLocations = useMemo(() => {
    return locations.filter(loc => 
      loc.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      loc.code?.toLowerCase().includes(searchQuery.toLowerCase())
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
    <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full font-body">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
          <Link href="/data-manage" className="hover:text-primary transition-colors">{t('Data Manage')}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">{t('Locations')}</span>
        </div>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight">{t('Geographic Sites')}</h1>
          <Button onClick={() => openFormDialog(null)} className="rounded-xl h-12 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-widest shadow-lg active:scale-95 transition-all">
            <PlusCircle className="mr-2 h-4 w-4" /> {t('Create Location')}
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4 bg-white/40 p-2 rounded-[1.5rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input 
            placeholder={t('Search by site code or name...')} 
            value={searchQuery} 
            onChange={(e) => setSearchQuery(e.target.value)} 
            className="pl-11 h-12 bg-white border-none shadow-sm rounded-2xl focus-visible:ring-primary/20 text-sm font-medium" 
          />
        </div>
      </div>

      <Card className="rounded-[2.5rem] border-none shadow-xl bg-white overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-b border-slate-100">
                  <TableHead className="h-14 px-6 w-[80px] text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Site')}</TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Code')}</TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Location Name')}</TableHead>
                  <TableHead className="h-14 text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Address')}</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold tracking-widest text-slate-400 uppercase">{t('Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i} className="h-20 border-b border-slate-50"><TableCell colSpan={5} className="px-6"><Skeleton className="h-4 w-full rounded-md" /></TableCell></TableRow>
                  ))
                ) : paginatedLocations.length > 0 ? (
                  paginatedLocations.map((location) => (
                    <TableRow key={location.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-20">
                      <TableCell className="px-6">
                        <Link href={`/data-manage/locations/${location.id}`}>
                          <div className="size-12 rounded-xl border bg-white flex items-center justify-center overflow-hidden shadow-sm transition-transform group-hover:scale-105">
                            <img src={location.image_url || 'https://placehold.co/100'} alt={location.name} className="h-full w-full object-cover"/>
                          </div>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link href={`/data-manage/locations/${location.id}`} className="font-mono text-[11px] font-bold text-slate-400 hover:text-primary transition-colors">
                          {location.code || '—'}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link href={`/data-manage/locations/${location.id}`} className="font-bold text-slate-900 text-sm hover:text-primary hover:underline transition-colors">
                          {location.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-slate-500 text-xs italic">{location.address || '—'}</TableCell>
                      <TableCell className="text-right pr-10">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                          <Button variant="ghost" size="icon" onClick={() => openFormDialog(location)} className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-md transition-all"><Edit className="h-4 w-4 text-slate-600" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(location)} className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/5 hover:shadow-sm"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow><TableCell colSpan={5} className="h-64 text-center text-muted-foreground italic">{t('No locations found.')}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 bg-white/40 p-4 rounded-[2rem] border border-white/60 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{t('Total Sites')}</span>
          <span className="font-bold text-slate-900">{filteredLocations.length} {t('Records')}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">{t('Previous')}</Button>
          <div className="h-10 px-5 flex items-center justify-center bg-primary/5 text-primary rounded-xl font-bold text-xs tracking-tighter shadow-inner">{t('Page')} {page} {t('of')} {totalPages || 1}</div>
          <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-10 px-5 rounded-xl bg-white border-none shadow-sm font-bold text-xs">{t('Next')}</Button>
        </div>
      </div>
      
      <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
          <div className="bg-slate-50 p-6 border-b border-slate-100 shrink-0">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-1">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <MapPin className="h-5 w-5 text-primary" />
                </div>
                <DialogTitle className="text-2xl font-serif font-bold text-slate-900">{selectedLocation ? t('Edit Site Details') : t('Register New Site')}</DialogTitle>
              </div>
              <DialogDescription className="font-medium text-slate-500 pl-1">{t('Modify geographic operational parameters and metadata.')}</DialogDescription>
            </DialogHeader>
          </div>
          <LocationForm location={selectedLocation} onFormSubmitted={handleFormSubmitted} nextCode={nextCode} />
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl p-10">
          <AlertDialogHeader className="space-y-4">
            <div className="size-16 bg-destructive/10 rounded-3xl flex items-center justify-center mx-auto sm:mx-0">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <div className="space-y-2">
              <AlertDialogTitle className="text-2xl font-bold text-slate-900">{t('Purge Location?')}</AlertDialogTitle>
              <AlertDialogDescription className="text-base font-medium text-slate-500 leading-relaxed">
                {t('Permanently removing')} <strong>"{selectedLocation?.name}"</strong> {t('will orphan all assets and employees assigned to this site.')}
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-10 gap-3">
            <AlertDialogCancel className="rounded-2xl h-12 px-8 border-none bg-slate-100 font-bold text-slate-600 hover:bg-slate-200">{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="rounded-2xl h-12 px-8 bg-destructive text-white hover:bg-destructive/90 font-bold shadow-lg">{t('Confirm Purge')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}