
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { Loader2, Download, Upload } from 'lucide-react';

interface ImportDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onImported: () => void;
  tableName: 'spare_parts' | 'inventory_parts' | 'asset_parts';
  templateFileName: string;
  columns: { id: string; label: string }[];
}

const STANDARD_ASSET_HEADERS = [
  'item_code', 'item_name', 'asset_name', 'serial_number', 'manufacturer', 'model_number',
  'category_code', 'category_name', 'group_code', 'group_name', 'type_code', 'type_name',
  'location_code', 'location_name', 'department_code', 'department_name',
  'project_code', 'project_name', 'floor_code', 'floor_name',
  'purchase_value', 'original_currency', 'purchase_date', 'receive_date', 'warranty_period',
  'status', 'condition', 'notes', 'asset_po_number', 'order_number',
  'brand', 'vehicle_model', 'license_plate', 'engine_no', 'vin', 'year', 'mileage',
  'cpu', 'gpu', 'ram', 'storage_size', 'screen_size', 'operating_system'
];

export function ImportDialog({ isOpen, onOpenChange, onImported, tableName, templateFileName, columns }: ImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };
  
  const handleDownloadTemplate = () => {
    const headers = tableName === 'asset_parts' ? STANDARD_ASSET_HEADERS : columns.map(c => c.id);
    const csvHeader = Papa.unparse([headers]);
    const bom = '\uFEFF';
    const blob = new Blob([bom + csvHeader], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', templateFileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImport = async () => {
    if (!file) {
      toast({
        title: 'No file selected',
        description: 'Please select a CSV file to import.',
        variant: 'destructive',
      });
      return;
    }

    setIsImporting(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        toast({ title: 'Not authenticated', description: 'You must be logged in to import parts.', variant: 'destructive' });
        setIsImporting(false);
        return;
    }

     Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      encoding: "UTF-8",
      complete: async (results) => {
        try {
            const parsedData = results.data as any[];
            if (parsedData.length === 0) throw new Error("The CSV file is empty.");

            // Fetch existing lookups to avoid duplicates and map IDs
            const [
                { data: cats },
                { data: grps },
                { data: locs },
                { data: depts },
                { data: projs },
                { data: flrs },
                { data: typs }
            ] = await Promise.all([
                supabase.from('categories').select('id, code'),
                supabase.from('groups').select('id, code'),
                supabase.from('locations').select('id, code'),
                supabase.from('departments').select('id, code'),
                supabase.from('projects').select('id, code'),
                supabase.from('floors').select('id, code'),
                supabase.from('types').select('id, code')
            ]);

            const lookup = {
                categories: new Map(cats?.map(c => [c.code, c.id])),
                groups: new Map(grps?.map(g => [g.code, g.id])),
                locations: new Map(locs?.map(l => [l.code, l.id])),
                departments: new Map(depts?.map(d => [d.code, d.id])),
                projects: new Map(projs?.map(p => [p.code, p.id])),
                floors: new Map(flrs?.map(f => [f.code, f.id])),
                types: new Map(typs?.map(t => [t.code, t.id]))
            };

            // Identify and create new entities found in CSV
            const entitiesToCreate = {
                categories: new Map(),
                locations: new Map(),
                departments: new Map(),
                projects: new Map(),
                floors: new Map(),
                types: new Map()
            };

            parsedData.forEach(row => {
                if (row.category_code && !lookup.categories.has(row.category_code)) 
                    entitiesToCreate.categories.set(row.category_code, { code: row.category_code, name: row.category_name || row.category_code, user_id: user.id });
                if (row.location_code && !lookup.locations.has(row.location_code)) 
                    entitiesToCreate.locations.set(row.location_code, { code: row.location_code, name: row.location_name || row.location_code, user_id: user.id });
                if (row.department_code && !lookup.departments.has(row.department_code)) 
                    entitiesToCreate.departments.set(row.department_code, { code: row.department_code, name: row.department_name || row.department_code, user_id: user.id });
                if (row.project_code && !lookup.projects.has(row.project_code)) 
                    entitiesToCreate.projects.set(row.project_code, { code: row.project_code, name: row.project_name || row.project_code, user_id: user.id });
                if (row.floor_code && !lookup.floors.has(row.floor_code)) 
                    entitiesToCreate.floors.set(row.floor_code, { code: row.floor_code, name: row.floor_name || row.floor_code, user_id: user.id });
                if (row.type_code && !lookup.types.has(row.type_code)) 
                    entitiesToCreate.types.set(row.type_code, { code: row.type_code, name: row.type_name || row.type_code, user_id: user.id });
            });

            // Batch insert new entities and update local lookup
            const insertEntity = async (table: string, items: any[], map: Map<string, string>) => {
                if (items.length === 0) return;
                const { data, error } = await supabase.from(table).insert(items).select('id, code');
                if (error) throw error;
                data?.forEach(item => map.set(item.code, item.id));
            };

            await Promise.all([
                insertEntity('categories', Array.from(entitiesToCreate.categories.values()), lookup.categories),
                insertEntity('locations', Array.from(entitiesToCreate.locations.values()), lookup.locations),
                insertEntity('departments', Array.from(entitiesToCreate.departments.values()), lookup.departments),
                insertEntity('projects', Array.from(entitiesToCreate.projects.values()), lookup.projects),
                insertEntity('floors', Array.from(entitiesToCreate.floors.values()), lookup.floors),
                insertEntity('types', Array.from(entitiesToCreate.types.values()), lookup.types),
            ]);

            // Handle Groups separately as they need category_id
            const newGroups: any[] = [];
            parsedData.forEach(row => {
                if (row.group_code && !lookup.groups.has(row.group_code)) {
                    newGroups.push({ 
                        code: row.group_code, 
                        name: row.group_name || row.group_code, 
                        category_id: lookup.categories.get(row.category_code),
                        user_id: user.id 
                    });
                }
            });
            if (newGroups.length > 0) {
                const { data, error } = await supabase.from('groups').insert(newGroups).select('id, code');
                if (error) throw error;
                data?.forEach(g => lookup.groups.set(g.code, g.id));
            }

            // Prepare final part data
            const partsToImport = parsedData.map(row => {
                const part: any = { user_id: user.id };
                
                // Map basic fields
                Object.keys(row).forEach(key => {
                    if (row[key] !== '' && !key.endsWith('_code') && !key.endsWith('_name')) {
                        const val = row[key];
                        // Auto-detect numbers
                        if (!isNaN(val) && val !== '' && key !== 'serial_number' && key !== 'item_code') {
                            part[key] = Number(val);
                        } else {
                            part[key] = val;
                        }
                    }
                });

                // Map relation IDs
                part.group_id = lookup.groups.get(row.group_code);
                part.location_id = lookup.locations.get(row.location_code);
                part.department_id = lookup.departments.get(row.department_code);
                part.project_id = lookup.projects.get(row.project_code);
                part.floor_id = lookup.floors.get(row.floor_code);
                part.type_id = lookup.types.get(row.type_code);

                return part;
            }).filter(p => p.item_code);

            if (partsToImport.length === 0) throw new Error("No valid records found to import.");

            const conflictCols = tableName === 'asset_parts' ? 'serial_number' : 'item_code,location_id';
            
            const { error: importError } = await supabase
                .from(tableName)
                .upsert(partsToImport, { onConflict: conflictCols });

            if (importError) throw importError;

            toast({ title: 'Import Successful', description: `${partsToImport.length} records processed.` });
            onImported();
            onOpenChange(false);
            setFile(null);

        } catch (error) {
            toast({ title: 'Import Error', description: (error as Error).message, variant: 'destructive' });
        } finally {
            setIsImporting(false);
        }
      },
      error: (err) => {
        toast({ title: 'Parsing Error', description: err.message, variant: 'destructive' });
        setIsImporting(false);
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" />
            Import {tableName === 'asset_parts' ? 'Assets' : 'Parts'}
          </DialogTitle>
          <DialogDescription>
            Import your current inventory from a CSV file. New Categories and Locations will be created automatically.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          <div className="bg-muted/30 p-4 rounded-lg border border-dashed border-primary/20">
            <h4 className="text-sm font-semibold mb-1">Step 1: Download Template</h4>
            <p className="text-xs text-muted-foreground mb-3">Use our standardized format to ensure your data imports correctly.</p>
            <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="w-full">
              <Download className="mr-2 h-4 w-4" />
              Download CSV Template
            </Button>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold">Step 2: Upload File</h4>
            <div className="grid w-full items-center gap-1.5">
              <Label htmlFor="csv-file" className="text-xs text-muted-foreground">Select UTF-8 encoded CSV</Label>
              <Input id="csv-file" type="file" accept=".csv" onChange={handleFileChange} className="cursor-pointer" />
            </div>
          </div>

          {file && (
            <Alert className="bg-primary/5 border-primary/10">
              <Info className="h-4 w-4 text-primary" />
              <AlertTitle className="text-xs font-bold">Ready to Import</AlertTitle>
              <AlertDescription className="text-[10px]">
                File: {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleImport} disabled={!file || isImporting} className="min-w-[120px]">
            {isImporting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              'Start Import'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
