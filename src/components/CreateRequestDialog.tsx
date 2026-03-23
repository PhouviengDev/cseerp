'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { SparePart, Location, PartType } from '@/types';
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
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Send, PlusCircle, X, FolderKanban, Package, Search, FileDown } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Label } from './ui/label';
import { cn } from '@/lib/utils';

type RequestItem = {
  part: SparePart;
  quantity: number;
  notes: string;
};

interface CreateRequestDialogProps {
    onRequestCreated: () => void;
}

export function CreateRequestDialog({ onRequestCreated }: CreateRequestDialogProps) {
  const [loading, setLoading] = useState(true);
  const [allParts, setAllParts] = useState<SparePart[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string | undefined>(undefined);
  const [selectedPartType, setSelectedPartType] = useState<PartType>('spare_parts');
  const [requestItems, setRequestItems] = useState<Map<string, RequestItem>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPartSelectorOpen, setPartSelectorOpen] = useState(false);

  const { toast } = useToast();
  
  useEffect(() => {
    // Phase 1: Fetch lightweight data immediately (projects + locations)
    const fetchFastData = async () => {
      try {
        const [
          { data: locationsData, error: locationsError },
          { data: projectsData, error: projectsError },
        ] = await Promise.all([
          supabase.from('locations').select('*').order('name', { ascending: true }),
          supabase.from('projects').select('*').order('name', { ascending: true }),
        ]);
        if (locationsError) throw locationsError;
        if (projectsError) throw projectsError;
        if (locationsData) setLocations(locationsData);
        if (projectsData) setProjects(projectsData);
      } catch (error) {
        toast({ title: 'Error fetching data', description: (error as Error).message, variant: 'destructive' });
      }
    };

    // Phase 2: Fetch heavier parts data in the background
    const fetchPartsData = async () => {
      setLoading(true);
      try {
        const [
          { data: sparePartsData, error: spError },
          { data: inventoryPartsData, error: cpError },
          { data: assetPartsData, error: apError },
        ] = await Promise.all([
          supabase.from('spare_parts').select('*, locations(*), uom(*)').order('item_code', { ascending: true }),
          supabase.from('inventory_parts').select('*, locations(*), uom(*)').order('item_code', { ascending: true }),
          supabase.from('asset_parts').select('*, locations(*), uom(*)').order('item_code', { ascending: true }),
        ]);
        if (spError || cpError || apError) throw spError || cpError || apError;
        const combinedParts = [
          ...(sparePartsData || []).map(p => ({...p, part_type: 'spare_parts'})),
          ...(inventoryPartsData || []).map(p => ({...p, part_type: 'inventory_parts'})),
          ...(assetPartsData || []).map(p => ({...p, part_type: 'asset_parts'})),
        ];
        setAllParts(combinedParts as any);
      } catch (error) {
        toast({ title: 'Error fetching parts', description: (error as Error).message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };

    fetchFastData();
    fetchPartsData();
  }, [toast]);
  
  const filteredParts = useMemo(() => {
    if (!selectedLocationId || !selectedPartType) return [];
    return allParts.filter(part => (part as any).part_type === selectedPartType);
  }, [allParts, selectedLocationId, selectedPartType]);
  
  const addPartToRequest = (part: SparePart) => {
     setRequestItems(prev => {
      if (prev.has(part.id)) {
        toast({ title: 'Item already in request', description: `${part.item_name} is already in the purchase request.` });
        return prev;
      }
      const newItems = new Map(prev);
      newItems.set(part.id, { part, quantity: 1, notes: '' });
      return newItems;
    });
    setPartSelectorOpen(false);
  }

  const removePartFromRequest = (partId: string) => {
    setRequestItems(prev => {
      const newItems = new Map(prev);
      newItems.delete(partId);
      return newItems;
    });
  }


  const handleRequestItemChange = (partId: string, field: 'quantity' | 'notes', value: string | number) => {
    setRequestItems(prev => {
      const newItems = new Map(prev);
      const item = newItems.get(partId);
      if (!item) return prev;

      if (field === 'quantity') {
        const quantity = Number(value);
        item.quantity = isNaN(quantity) || quantity < 0 ? 0 : quantity;
      } else {
        item.notes = String(value);
      }

      newItems.set(partId, item);
      return newItems;
    });
  };

  const handleDownloadPDF = () => {
    const items = Array.from(requestItems.values());
    if (items.length === 0) return;

    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const selectedProject = projects.find(p => p.id === selectedLocationId);
    const partTypeLabel = selectedPartType === 'spare_parts' ? 'Spare Parts' : selectedPartType === 'inventory_parts' ? 'Inventories' : 'Assets';
    const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

    // Title
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('Purchase Request', 14, 18);

    // Meta info
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text(`Destination Project: ${selectedProject?.name || 'N/A'}`, 14, 26);
    doc.text(`Part Type: ${partTypeLabel}`, 14, 31);
    doc.text(`Date: ${today}`, 14, 36);
    doc.text(`Total Items: ${items.length}`, 14, 41);
    doc.setTextColor(0);

    // Table
    const tableHead = [['#', 'Item Code', 'Item Name', 'Stock', 'UoM', 'Req Qty', 'Notes']];
    const tableBody = items.map((item, index) => [
      String(index + 1),
      item.part.item_code || 'N/A',
      item.part.item_name || 'N/A',
      String(item.part.remaining_quantity ?? 0),
      (item.part as any).uom?.name || 'N/A',
      String(item.quantity),
      item.notes || '',
    ]);

    autoTable(doc, {
      startY: 46,
      head: tableHead,
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [59, 130, 246],
        textColor: 255,
        fontSize: 8,
        fontStyle: 'bold',
        halign: 'center',
      },
      bodyStyles: {
        fontSize: 8,
        cellPadding: 3,
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { cellWidth: 30 },
        2: { cellWidth: 70 },
        3: { halign: 'center', cellWidth: 20 },
        4: { halign: 'center', cellWidth: 20 },
        5: { halign: 'center', cellWidth: 20 },
        6: { cellWidth: 'auto' },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    doc.save(`Purchase_Request_${today.replace(/\//g, '-')}.pdf`);
  };

  const handleCreateRequest = async () => {
    setIsSubmitting(true);
    const requestData = Array.from(requestItems.values()).filter(item => item.quantity > 0);

    if (requestData.length === 0) {
        toast({
            title: 'Request is empty',
            description: 'Please add items with a quantity greater than zero.',
            variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
    }

    if (!selectedLocationId) {
        toast({
            title: 'Project not selected',
            description: 'Please select a destination project for the request.',
            variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
    }
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
         toast({ title: 'Not authenticated', description: 'You must be logged in to create a request.', variant: 'destructive' });
         setIsSubmitting(false);
         return;
    }

    try {
        const now = new Date().toISOString();
        const selectedProject = projects.find(p => p.id === selectedLocationId);
        // 1. Create the main purchase request record
        const { data: request, error: requestError } = await supabase
            .from('purchase_requests')
            .insert({
                user_id: user.id,
                submitted_by: user.email,
                request_date: now,
                order_date: now, // Legacy column to prevent crash
                status: RequestStatus.Submitted,
                total_items: requestData.length,
                remarks: selectedProject ? `Destination Project: ${selectedProject.name}` : undefined,
            } as any)
            .select()
            .single();

        if (requestError) throw requestError;

        // 2. Create the items for that request
        const itemsToInsert = requestData.map(item => ({
            purchase_request_id: request.id,
            spare_part_id: item.part.id, // This is not a strict FK anymore, just for reference
            quantity: item.quantity,
            unit_price: item.part.unit_price_usd || 0,
            notes: item.notes,
            part_type: (item.part as any).part_type,
            item_name: item.part.item_name,
            image_url: item.part.image_url,
            currency: item.part.original_currency || 'USD',
        }));
        
        const { error: itemsError } = await supabase
            .from('purchase_request_items')
            .insert(itemsToInsert);
        
        if (itemsError) throw itemsError;


        toast({
            title: 'Request Submitted!',
            description: `Your request with ${requestData.length} item(s) has been created.`,
        });
        setRequestItems(new Map());
        onRequestCreated();
    } catch(error) {
         toast({
            title: 'Error Creating Request',
            description: (error as Error).message,
            variant: 'destructive',
        });
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const currentRequestItems = useMemo(() => Array.from(requestItems.values()), [requestItems]);

  return (
      <div className="space-y-5 h-full flex flex-col">
        {/* Form Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Destination Project */}
          <div className="space-y-1.5">
            <Label htmlFor='project-select' className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
              <FolderKanban className="h-3.5 w-3.5 text-primary" />
              Destination Project
            </Label>
            <Select onValueChange={setSelectedLocationId} value={selectedLocationId}>
              <SelectTrigger id="project-select" className="h-10 bg-slate-50/80 border-slate-200 rounded-xl text-xs font-medium hover:bg-slate-100 transition-colors">
                <SelectValue placeholder="Select a project..." />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                {projects.map(proj => (
                  <SelectItem key={proj.id} value={proj.id} className="text-xs font-medium">
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-[9px] text-slate-400">{proj.code || ''}</span>
                      {proj.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Part Type */}
          <div className="space-y-1.5">
            <Label htmlFor='part-type-select' className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5 text-primary" />
              Part Type
            </Label>
            <Select onValueChange={(v) => setSelectedPartType(v as PartType)} value={selectedPartType}>
              <SelectTrigger id="part-type-select" className="h-10 bg-slate-50/80 border-slate-200 rounded-xl text-xs font-medium hover:bg-slate-100 transition-colors">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                <SelectItem value="spare_parts" className="text-xs font-medium">Spare Parts</SelectItem>
                <SelectItem value="inventory_parts" className="text-xs font-medium">Inventories</SelectItem>
                <SelectItem value="asset_parts" className="text-xs font-medium">Assets</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Add Item Selector */}
          <div className="space-y-1.5">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5 text-primary" />
              Add Item to Request
            </Label>
            <Popover open={isPartSelectorOpen} onOpenChange={setPartSelectorOpen}>
                <PopoverTrigger asChild>
                    <Button 
                      variant="outline" 
                      className="w-full h-10 border-dashed border-slate-200 bg-slate-50/80 rounded-xl text-xs font-medium text-slate-500 hover:bg-primary/5 hover:border-primary/30 hover:text-primary transition-all"
                      disabled={!selectedLocationId}
                    >
                        <PlusCircle className="mr-2 h-3.5 w-3.5" />
                        {selectedLocationId ? 'Search and add a part...' : 'Select a project first'}
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0 rounded-xl border-none shadow-2xl overflow-hidden">
                    <Command className="bg-white">
                        <CommandInput placeholder="Search by item code or name..." className="text-xs" />
                        <CommandList>
                            <CommandEmpty className="py-6 text-center text-xs text-slate-400">No part found for this location.</CommandEmpty>
                            <CommandGroup>
                                {filteredParts.map((part) => (
                                    <CommandItem
                                        value={`${part.item_code} ${part.item_name}`}
                                        key={part.id}
                                        onSelect={() => addPartToRequest(part)}
                                        disabled={requestItems.has(part.id)}
                                        className="flex items-center gap-3 py-2.5 px-3 text-xs"
                                    >
                                      <div className="size-8 rounded-lg border bg-white flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                                        <img src={part.image_url || 'https://placehold.co/40'} alt="" className="h-full w-full object-cover" />
                                      </div>
                                      <div className="flex flex-col min-w-0">
                                        <span className="font-mono text-[9px] text-slate-400">{part.item_code}</span>
                                        <span className="font-medium text-[11px] text-slate-700 truncate">{part.item_name}</span>
                                      </div>
                                      <Badge variant="outline" className="ml-auto text-[8px] shrink-0 rounded-md">
                                        Qty: {part.remaining_quantity ?? 0}
                                      </Badge>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* Items Table */}
        <div className="rounded-2xl border border-slate-100 bg-white shadow-sm flex-grow overflow-hidden">
          <div className="relative w-full overflow-auto max-h-[50vh]">
            <Table className="font-body">
              <TableHeader>
                <TableRow className="h-11 bg-slate-50/50 border-b border-slate-100">
                  <TableHead className="w-[60px] text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase px-4">Image</TableHead>
                  <TableHead className="w-[110px] text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase">Item Code</TableHead>
                  <TableHead className="text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase">Item Name</TableHead>
                  <TableHead className="w-[80px] text-center text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase">Stock</TableHead>
                  <TableHead className="w-[70px] text-center text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase">UoM</TableHead>
                  <TableHead className="w-[100px] text-center text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase">Req Qty</TableHead>
                  <TableHead className="text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase w-[180px]">Notes</TableHead>
                  <TableHead className="w-[50px] text-center text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentRequestItems.length > 0 ? (
                  currentRequestItems.map(({ part, quantity, notes }) => (
                    <TableRow key={part.id} className="group transition-all hover:bg-slate-50/80 border-b border-slate-50 last:border-0 h-[60px]">
                      <TableCell className="px-4 py-2 align-middle border-none">
                        <div className="size-10 rounded-lg border bg-white flex items-center justify-center overflow-hidden shadow-sm">
                          <img 
                              src={part.image_url || 'https://placehold.co/60'} 
                              alt={part.item_name || 'Part image'} 
                              className="h-full w-full object-cover" 
                          />
                        </div>
                      </TableCell>
                      <TableCell className="py-2 align-middle border-none">
                        <span className="font-mono text-[10px] font-bold text-foreground">{part.item_code || 'N/A'}</span>
                      </TableCell>
                      <TableCell className="py-2 align-middle border-none">
                        <span className="text-[11px] font-medium text-slate-700 block whitespace-normal break-words leading-tight">{part.item_name || 'N/A'}</span>
                      </TableCell>
                      <TableCell className="py-2 align-middle border-none text-center">
                        <Badge variant="outline" className={cn(
                          "text-[9px] font-bold rounded-md py-0.5",
                          (part.remaining_quantity ?? 0) <= 0 
                            ? "bg-destructive/5 text-destructive border-destructive/20" 
                            : "bg-success/5 text-success border-success/20"
                        )}>
                          {part.remaining_quantity ?? 0}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2 align-middle border-none text-center">
                        <span className="text-[10px] text-muted-foreground">{part.uom?.name || 'N/A'}</span>
                      </TableCell>
                      <TableCell className="py-2 align-middle border-none">
                        <Input
                          type="number"
                          min="0"
                          value={quantity}
                          onChange={(e) => handleRequestItemChange(part.id, 'quantity', e.target.value)}
                          className="h-8 w-full rounded-lg bg-slate-50 border-slate-200 text-center text-xs font-bold focus:bg-white transition-colors"
                          placeholder="0"
                        />
                      </TableCell>
                      <TableCell className="py-2 align-middle border-none">
                        <Textarea
                          value={notes}
                          onChange={(e) => handleRequestItemChange(part.id, 'notes', e.target.value)}
                          placeholder="Add a note..."
                          className="w-full min-h-[32px] h-8 rounded-lg bg-slate-50 border-slate-200 text-xs resize-none focus:bg-white transition-colors"
                          rows={1}
                        />
                      </TableCell>
                       <TableCell className="py-2 align-middle border-none text-center">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => removePartFromRequest(part.id)}
                          className="h-7 w-7 rounded-lg hover:bg-destructive/10 text-slate-300 hover:text-destructive transition-colors"
                        >
                            <X className="h-3.5 w-3.5" />
                            <span className="sr-only">Remove</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center border-none">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-300">
                        <Package className="h-8 w-8" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">No items added yet</span>
                        <span className="text-[9px] text-slate-400">Select a project and add items above</span>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2">
            {currentRequestItems.length > 0 && (
              <Badge variant="outline" className="text-[9px] font-bold rounded-lg bg-primary/5 text-primary border-primary/20 py-1 px-3">
                {currentRequestItems.length} item{currentRequestItems.length > 1 ? 's' : ''} in request
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleDownloadPDF}
              disabled={requestItems.size === 0}
              className="h-10 px-5 rounded-xl font-bold text-[10px] uppercase tracking-widest border-slate-200 hover:bg-slate-50 transition-all active:scale-95"
            >
              <FileDown className="mr-2 h-3.5 w-3.5" />
              Download PDF
            </Button>
            <Button 
              onClick={handleCreateRequest} 
              disabled={isSubmitting || requestItems.size === 0}
              className="h-10 px-6 rounded-xl font-bold text-[10px] uppercase tracking-widest shadow-lg shadow-primary/20 bg-primary hover:bg-primary/90 text-white transition-all active:scale-95"
            >
              <Send className="mr-2 h-3.5 w-3.5" />
              {isSubmitting ? 'Submitting...' : 'Create Request'}
            </Button>
          </div>
        </div>
      </div>
  );
}
