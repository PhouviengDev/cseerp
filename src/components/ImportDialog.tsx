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
import { Loader2, Download, Upload, Info } from 'lucide-react';

interface ImportDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onImported: () => void;
  tableName: 'spare_parts' | 'inventory_parts' | 'asset_parts';
  templateFileName: string;
  columns: { id: string; label: string }[];
}

const ASSET_IMPORT_HEADERS = [
  'Image', 'Item Code', 'Item Name', 'Status', 'Useful Life', 'Project', 'Serial', 
  'Purchase Date', 'Purchase Cost', 'Exchange Rate', 'COST USD', 'Warranty Period (Months)', 
  'Warranty Expiry', 'Type', 'Category', 'Group', 'Manufacturer', 'Asset PO Number', 
  'Receive Date', 'Color', 'Size', 'License Plate', 'Engine No', 'VIN', 'Brand', 
  'Model', 'Year', 'Mileage', 'Location', 'Notes', 'Model Number', 'CPU', 'GPU', 
  'OS', 'RAM', 'Screen Size', 'Storage', 'Floor', 'Department', 'Condition', 'Owner'
];

const HEADER_MAP: Record<string, string> = {
  'Image': 'image_url',
  'Item Code': 'item_code',
  'Item Name': 'item_name',
  'Status': 'status',
  'Useful Life': 'useful_life',
  'Project': 'project_name',
  'Serial': 'serial_number',
  'Purchase Date': 'purchase_date',
  'Purchase Cost': 'purchase_value',
  'Exchange Rate': 'exchange_rate',
  'COST USD': 'equivalent_in_usd',
  'Warranty Period (Months)': 'warranty_period',
  'Warranty Expiry': 'warranty_expiry',
  'Type': 'type_name',
  'Category': 'category_name',
  'Group': 'group_name',
  'Manufacturer': 'manufacturer',
  'Asset PO Number': 'asset_po_number',
  'Receive Date': 'receive_date',
  'Color': 'color_name',
  'Size': 'size',
  'License Plate': 'license_plate',
  'Engine No': 'engine_no',
  'VIN': 'vin',
  'Brand': 'brand',
  'Model': 'vehicle_model',
  'Year': 'year',
  'Mileage': 'mileage',
  'Location': 'location_name',
  'Notes': 'notes',
  'Model Number': 'model_number',
  'CPU': 'cpu',
  'GPU': 'gpu',
  'OS': 'operating_system',
  'RAM': 'ram',
  'Screen Size': 'screen_size',
  'Storage': 'storage_size',
  'Floor': 'floor_name',
  'Department': 'department_name',
  'Condition': 'condition',
  'Owner': 'owner'
};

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
    const headers = tableName === 'asset_parts' ? ASSET_IMPORT_HEADERS : columns.map(c => c.label);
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

            // Fetch existing lookups
            const [
                { data: cats },
                { data: grps },
                { data: locs },
                { data: depts },
                { data: projs },
                { data: flrs },
                { data: typs },
                { data: clrs }
            ] = await Promise.all([
                supabase.from('categories').select('id, name'),
                supabase.from('groups').select('id, name'),
                supabase.from('locations').select('id, name'),
                supabase.from('departments').select('id, name'),
                supabase.from('projects').select('id, name'),
                supabase.from('floors').select('id, name'),
                supabase.from('types').select('id, name'),
                supabase.from('colors').select('id, name')
            ]);

            const lookup = {
                categories: new Map(cats?.map(c => [c.name.toLowerCase(), c.id])),
                groups: new Map(grps?.map(g => [g.name.toLowerCase(), g.id])),
                locations: new Map(locs?.map(l => [l.name.toLowerCase(), l.id])),
                departments: new Map(depts?.map(d => [d.name.toLowerCase(), d.id])),
                projects: new Map(projs?.map(p => [p.name.toLowerCase(), p.id])),
                floors: new Map(flrs?.map(f => [f.name.toLowerCase(), f.id])),
                types: new Map(typs?.map(t => [t.name.toLowerCase(), t.id])),
                colors: new Map(clrs?.map(c => [c.name.toLowerCase(), c.id]))
            };

            // Identify and create new entities
            const entitiesToCreate = {
                categories: new Map(),
                locations: new Map(),
                departments: new Map(),
                projects: new Map(),
                floors: new Map(),
                types: new Map(),
                colors: new Map()
            };

            parsedData.forEach(row => {
                if (row['Category'] && !lookup.categories.has(row['Category'].toLowerCase())) 
                    entitiesToCreate.categories.set(row['Category'].toLowerCase(), { name: row['Category'], code: row['Category'].substring(0, 3).toUpperCase(), user_id: user.id });
                if (row['Location'] && !lookup.locations.has(row['Location'].toLowerCase())) 
                    entitiesToCreate.locations.set(row['Location'].toLowerCase(), { name: row['Location'], code: row['Location'].substring(0, 3).toUpperCase(), user_id: user.id });
                if (row['Department'] && !lookup.departments.has(row['Department'].toLowerCase())) 
                    entitiesToCreate.departments.set(row['Department'].toLowerCase(), { name: row['Department'], code: row['Department'].substring(0, 3).toUpperCase(), user_id: user.id });
                if (row['Project'] && !lookup.projects.has(row['Project'].toLowerCase())) 
                    entitiesToCreate.projects.set(row['Project'].toLowerCase(), { name: row['Project'], code: row['Project'].substring(0, 3).toUpperCase(), user_id: user.id });
                if (row['Floor'] && !lookup.floors.has(row['Floor'].toLowerCase())) 
                    entitiesToCreate.floors.set(row['Floor'].toLowerCase(), { name: row['Floor'], code: row['Floor'].substring(0, 3).toUpperCase(), user_id: user.id });
                if (row['Type'] && !lookup.types.has(row['Type'].toLowerCase())) 
                    entitiesToCreate.types.set(row['Type'].toLowerCase(), { name: row['Type'], code: row['Type'].substring(0, 3).toUpperCase(), user_id: user.id, category: 'A-TYPE' });
                if (row['Color'] && !lookup.colors.has(row['Color'].toLowerCase()))
                    entitiesToCreate.colors.set(row['Color'].toLowerCase(), { name: row['Color'] });
            });

            const insertEntity = async (table: string, items: any[], map: Map<string, string>) => {
                if (items.length === 0) return;
                const { data, error } = await supabase.from(table).insert(items).select('id, name');
                if (error) throw error;
                data?.forEach(item => map.set(item.name.toLowerCase(), item.id));
            };

            await Promise.all([
                insertEntity('categories', Array.from(entitiesToCreate.categories.values()), lookup.categories),
                insertEntity('locations', Array.from(entitiesToCreate.locations.values()), lookup.locations),
                insertEntity('departments', Array.from(entitiesToCreate.departments.values()), lookup.departments),
                insertEntity('projects', Array.from(entitiesToCreate.projects.values()), lookup.projects),
                insertEntity('floors', Array.from(entitiesToCreate.floors.values()), lookup.floors),
                insertEntity('types', Array.from(entitiesToCreate.types.values()), lookup.types),
                insertEntity('colors', Array.from(entitiesToCreate.colors.values()), lookup.colors),
            ]);

            // Groups creation (requires category_id)
            const newGroups: any[] = [];
            parsedData.forEach(row => {
                if (row['Group'] && !lookup.groups.has(row['Group'].toLowerCase())) {
                    newGroups.push({ 
                        name: row['Group'], 
                        code: row['Group'].substring(0, 3).toUpperCase(),
                        category_id: lookup.categories.get(row['Category']?.toLowerCase()),
                        user_id: user.id,
                        useful_life: row['Useful Life'] ? Number(row['Useful Life']) : null
                    });
                }
            });
            if (newGroups.length > 0) {
                const { data, error } = await supabase.from('groups').insert(newGroups).select('id, name');
                if (error) throw error;
                data?.forEach(g => lookup.groups.set(g.name.toLowerCase(), g.id));
            }

            // Prepare final part data
            const partsToImport = parsedData.map(row => {
                const part: any = { user_id: user.id };
                
                // Map based on HEADER_MAP
                Object.keys(row).forEach(header => {
                    const dbKey = HEADER_MAP[header];
                    if (dbKey && row[header] !== '') {
                        const val = row[header];
                        // Auto-detect numbers for cost, year, mileage
                        if (['purchase_value', 'exchange_rate', 'equivalent_in_usd', 'warranty_period', 'year', 'mileage'].includes(dbKey)) {
                            part[dbKey] = Number(val);
                        } else {
                            part[dbKey] = val;
                        }
                    }
                });

                // Map relation IDs
                part.group_id = lookup.groups.get(row['Group']?.toLowerCase());
                part.location_id = lookup.locations.get(row['Location']?.toLowerCase());
                part.department_id = lookup.departments.get(row['Department']?.toLowerCase());
                part.project_id = lookup.projects.get(row['Project']?.toLowerCase());
                part.floor_id = lookup.floors.get(row['Floor']?.toLowerCase());
                part.type_id = lookup.types.get(row['Type']?.toLowerCase());
                part.color_id = lookup.colors.get(row['Color']?.toLowerCase());
                part.category_id = lookup.categories.get(row['Category']?.toLowerCase());

                return part;
            }).filter(p => p.item_code || p.serial_number);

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
            Import your current inventory from a CSV file. Relations (Locations, Departments, etc.) will be created automatically.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          <div className="bg-muted/30 p-4 rounded-lg border border-dashed border-primary/20">
            <h4 className="text-sm font-semibold mb-1">Step 1: Download Template</h4>
            <p className="text-xs text-muted-foreground mb-3">Use the specific column layout required for your data.</p>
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
          <Button onClick={handleImport} disabled={!file || isImporting} className="min-w-[160px]">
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
