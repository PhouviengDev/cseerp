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
import { addMonths, isValid, format, parse } from 'date-fns';

interface ImportDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onImported: () => void;
  tableName: 'spare_parts' | 'inventory_parts' | 'asset_parts';
  templateFileName: string;
  columns: { id: string; label: string }[];
}

const ASSET_IMPORT_HEADERS = [
  'item_code', 'item_name', 'asset_name', 'serial_number', 'manufacturer', 'model_number', 
  'category_code', 'category_name', 'group_code', 'group_name', 'type_code', 'type_name', 
  'location_code', 'location_name', 'location_details', 'department_code', 'department_name', 'project_code', 
  'project_name', 'floor_code', 'floor_name', 'color_code', 'color_name', 'purchase_value', 
  'original_currency', 'purchase_date', 'receive_date', 'warranty_period', 'status', 
  'condition', 'size', 'notes', 'asset_po_number', 'order_number', 'brand', 'vehicle_model', 
  'license_plate', 'engine_no', 'vin', 'year', 'mileage', 'cpu', 'gpu', 'ram', 
  'storage_size', 'screen_size', 'operating_system', 'equivalent_in_usd', 'exchange_rate'
];

const NUMERIC_COLUMNS = [
  'purchase_value', 'exchange_rate', 'equivalent_in_usd', 'warranty_period', 'year', 'mileage', 'useful_life'
];

const DATE_COLUMNS = [
  'purchase_date', 'receive_date', 'warranty_expiry', 'end_of_life_date'
];

const PRIMITIVE_DB_COLUMNS = [
  'item_code', 'item_name', 'asset_name', 'serial_number', 'manufacturer', 'model_number',
  'purchase_value', 'original_currency', 'exchange_rate', 'equivalent_in_usd', 'purchase_date', 
  'receive_date', 'warranty_period', 'warranty_expiry', 'status', 'condition', 'size', 'notes', 
  'asset_po_number', 'order_number', 'brand', 'vehicle_model', 'license_plate', 
  'engine_no', 'vin', 'year', 'mileage', 'cpu', 'gpu', 'ram', 'storage_size', 
  'screen_size', 'operating_system', 'location_details', 'useful_life'
];

const HEADER_MAP: { [key: string]: string } = {
  'equivalent_in_use': 'equivalent_in_usd',
  'cost_usd': 'equivalent_in_usd',
  'warranty_period_months': 'warranty_period',
  'serial': 'serial_number',
  'code': 'item_code',
  'asset_tag': 'item_code',
  'asset_po': 'asset_po_number',
  'po_number': 'asset_po_number',
  'po': 'asset_po_number',
  'order_num': 'order_number',
  'asset_po_num': 'asset_po_number',
  'location_detail': 'location_details',
  'room': 'location_details',
  'shelf': 'location_details',
  'remark': 'notes',
  'remarks': 'notes',
  'comment': 'notes',
  'comments': 'notes',
  'useful_life_years': 'useful_life',
  'life': 'useful_life'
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

  const parseFlexibleDate = (dateStr: string): Date | null => {
    if (!dateStr) return null;
    const formats = ['yyyy-MM-dd', 'MM/dd/yyyy', 'dd/MM/yyyy', 'PPP'];
    for (const f of formats) {
      try {
        const d = parse(dateStr, f, new Date());
        if (isValid(d)) return d;
      } catch (e) {}
    }
    const d = new Date(dateStr);
    return isValid(d) ? d : null;
  };

  const cleanNumericValue = (val: any): number => {
    if (val === undefined || val === null || val === '') return 0;
    const cleaned = String(val).replace(/[$,]/g, '').trim();
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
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
        toast({ title: 'Not authenticated', variant: 'destructive' });
        setIsImporting(false);
        return;
    }

     Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      encoding: "UTF-8",
      complete: async (results) => {
        try {
            const rawData = results.data as any[];
            if (rawData.length === 0) throw new Error("The CSV file is empty.");

            const parsedData = rawData.map(row => {
                const normalized: any = {};
                Object.keys(row).forEach(key => {
                    const normalizedKey = key.toLowerCase().trim().replace(/\s+/g, '_');
                    const dbKey = HEADER_MAP[normalizedKey] || normalizedKey;
                    normalized[dbKey] = row[key];
                });
                return normalized;
            });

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
                const catName = row['category_name'];
                if (catName && !lookup.categories.has(catName.toLowerCase())) {
                    entitiesToCreate.categories.set(catName.toLowerCase(), { 
                        name: catName, 
                        code: row['category_code'] || catName.substring(0, 3).toUpperCase(), 
                        user_id: user.id 
                    });
                }
                
                const locName = row['location_name'];
                if (locName && !lookup.locations.has(locName.toLowerCase())) {
                    entitiesToCreate.locations.set(locName.toLowerCase(), { 
                        name: locName, 
                        code: row['location_code'] || locName.substring(0, 3).toUpperCase(), 
                        user_id: user.id 
                    });
                }

                const deptName = row['department_name'];
                if (deptName && !lookup.departments.has(deptName.toLowerCase())) {
                    entitiesToCreate.departments.set(deptName.toLowerCase(), { 
                        name: deptName, 
                        code: row['department_code'] || deptName.substring(0, 3).toUpperCase(), 
                        user_id: user.id 
                    });
                }

                const projName = row['project_name'];
                if (projName && !lookup.projects.has(projName.toLowerCase())) {
                    entitiesToCreate.projects.set(projName.toLowerCase(), { 
                        name: projName, 
                        code: row['project_code'] || projName.substring(0, 3).toUpperCase(), 
                        user_id: user.id 
                    });
                }

                const floorName = row['floor_name'];
                if (floorName && !lookup.floors.has(floorName.toLowerCase())) {
                    entitiesToCreate.floors.set(floorName.toLowerCase(), { 
                        name: floorName, 
                        code: row['floor_code'] || floorName.substring(0, 3).toUpperCase(), 
                        user_id: user.id 
                    });
                }

                const typeName = row['type_name'];
                if (typeName && !lookup.types.has(typeName.toLowerCase())) {
                    entitiesToCreate.types.set(typeName.toLowerCase(), { 
                        name: typeName, 
                        code: row['type_code'] || typeName.substring(0, 3).toUpperCase(), 
                        user_id: user.id, 
                        category: 'A-TYPE' 
                    });
                }

                const colorName = row['color_name'];
                if (colorName && !lookup.colors.has(colorName.toLowerCase())) {
                    entitiesToCreate.colors.set(colorName.toLowerCase(), {
                        name: colorName,
                        code: row['color_code'] || colorName.substring(0, 2).toUpperCase()
                    });
                }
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

            const newGroups: any[] = [];
            parsedData.forEach(row => {
                const groupName = row['group_name'];
                if (groupName && !lookup.groups.has(groupName.toLowerCase())) {
                    newGroups.push({ 
                        name: groupName, 
                        code: row['group_code'] || groupName.substring(0, 3).toUpperCase(),
                        category_id: lookup.categories.get(row['category_name']?.toLowerCase()),
                        user_id: user.id
                    });
                }
            });
            if (newGroups.length > 0) {
                const { data, error } = await supabase.from('groups').insert(newGroups).select('id, name');
                if (error) throw error;
                data?.forEach(g => lookup.groups.set(g.name.toLowerCase(), g.id));
            }

            const partsToImport = parsedData.map(row => {
                const part: any = { user_id: user.id };
                
                PRIMITIVE_DB_COLUMNS.forEach(dbKey => {
                    const csvKey = dbKey.toLowerCase();
                    if (row[csvKey] !== undefined && row[csvKey] !== '') {
                        const val = row[csvKey];
                        if (NUMERIC_COLUMNS.includes(dbKey)) {
                            part[dbKey] = cleanNumericValue(val);
                        } else if (DATE_COLUMNS.includes(dbKey)) {
                            const d = parseFlexibleDate(val);
                            part[dbKey] = d ? format(d, 'yyyy-MM-dd') : null;
                        } else {
                            part[dbKey] = val;
                        }
                    }
                });

                // Auto-calculate warranty expiry if period and receive date exist
                if (!part.warranty_expiry && part.receive_date && part.warranty_period > 0) {
                  const receiveDate = parseFlexibleDate(part.receive_date);
                  if (receiveDate && isValid(receiveDate)) {
                    const expiry = addMonths(receiveDate, part.warranty_period);
                    part.warranty_expiry = format(expiry, 'yyyy-MM-dd');
                  }
                }

                part.group_id = lookup.groups.get(row['group_name']?.toLowerCase());
                part.location_id = lookup.locations.get(row['location_name']?.toLowerCase());
                part.department_id = lookup.departments.get(row['department_name']?.toLowerCase());
                part.project_id = lookup.projects.get(row['project_name']?.toLowerCase());
                part.floor_id = lookup.floors.get(row['floor_name']?.toLowerCase());
                part.type_id = lookup.types.get(row['type_name']?.toLowerCase());
                part.category_id = lookup.categories.get(row['category_name']?.toLowerCase());
                part.color_id = lookup.colors.get(row['color_name']?.toLowerCase());

                return part;
            }).filter(p => p.item_code || p.serial_number);

            if (partsToImport.length === 0) throw new Error("No valid records found to import.");

            // Use composite unique constraint if available, otherwise fallback to id
            const conflictCols = tableName === 'asset_parts' ? 'item_code,location_id' : 'id';
            
            const { error: importError } = await supabase
                .from(tableName)
                .upsert(partsToImport, { onConflict: conflictCols });

            if (importError) throw importError;

            toast({ title: 'Import Successful', description: `Imported ${partsToImport.length} records into ${tableName === 'asset_parts' ? 'Assets' : 'Inventory'}.` });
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
            Import your data from a CSV file. The system automatically handles codes and names for related fields.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          <div className="bg-muted/30 p-4 rounded-lg border border-dashed border-primary/20">
            <h4 className="text-sm font-semibold mb-1">Step 1: Download Template</h4>
            <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="w-full">
              <Download className="mr-2 h-4 w-4" />
              Download CSV Template
            </Button>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold">Step 2: Upload File</h4>
            <div className="grid w-full items-center gap-1.5">
              <Label htmlFor="csv-file">Select CSV file</Label>
              <Input id="csv-file" type="file" accept=".csv" onChange={handleFileChange} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleImport} disabled={!file || isImporting}>
            {isImporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Start Import'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
