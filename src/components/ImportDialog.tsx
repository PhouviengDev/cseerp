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
  'item_code', 'item_name', 'asset_name', 'serial_number', 'manufacturer', 'model_number', 
  'category_code', 'category_name', 'group_code', 'group_name', 'type_code', 'type_name', 
  'location_code', 'location_name', 'department_code', 'department_name', 'project_code', 
  'project_name', 'floor_code', 'floor_name', 'color_code', 'color_name', 'purchase_value', 
  'original_currency', 'exchange_rate', 'equivalent_in_usd', 'purchase_date', 'receive_date', 
  'warranty_period', 'status', 'condition', 'notes', 'asset_po_number', 'order_number', 
  'brand', 'vehicle_model', 'license_plate', 'engine_no', 'vin', 'year', 'mileage', 
  'cpu', 'gpu', 'ram', 'storage_size', 'screen_size', 'operating_system'
];

const PRIMITIVE_DB_COLUMNS = [
  'item_code', 'item_name', 'asset_name', 'serial_number', 'manufacturer', 'model_number',
  'purchase_value', 'original_currency', 'exchange_rate', 'equivalent_in_usd', 'purchase_date', 
  'receive_date', 'warranty_period', 'status', 'condition', 'notes', 'asset_po_number', 
  'order_number', 'brand', 'vehicle_model', 'license_plate', 'engine_no', 'vin', 'year', 
  'mileage', 'cpu', 'gpu', 'ram', 'storage_size', 'screen_size', 'operating_system'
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
            const rawData = results.data as any[];
            if (rawData.length === 0) throw new Error("The CSV file is empty.");

            // Normalize row keys to lowercase and trim them to ensure mapping works regardless of CSV header casing/spacing
            const parsedData = rawData.map(row => {
                const normalized: any = {};
                Object.keys(row).forEach(key => {
                    normalized[key.toLowerCase().trim().replace(/\s+/g, '_')] = row[key];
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
                { data: cols }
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
                colors: new Map(cols?.map(c => [c.name.toLowerCase(), c.id]))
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
                const catCode = row['category_code'];
                if (catName && !lookup.categories.has(catName.toLowerCase())) {
                    entitiesToCreate.categories.set(catName.toLowerCase(), { 
                        name: catName, 
                        code: catCode || catName.substring(0, 3).toUpperCase(), 
                        user_id: user.id 
                    });
                }
                
                const locName = row['location_name'];
                const locCode = row['location_code'];
                if (locName && !lookup.locations.has(locName.toLowerCase())) {
                    entitiesToCreate.locations.set(locName.toLowerCase(), { 
                        name: locName, 
                        code: locCode || locName.substring(0, 3).toUpperCase(), 
                        user_id: user.id 
                    });
                }

                const deptName = row['department_name'];
                const deptCode = row['department_code'];
                if (deptName && !lookup.departments.has(deptName.toLowerCase())) {
                    entitiesToCreate.departments.set(deptName.toLowerCase(), { 
                        name: deptName, 
                        code: deptCode || deptName.substring(0, 3).toUpperCase(), 
                        user_id: user.id 
                    });
                }

                const projName = row['project_name'];
                const projCode = row['project_code'];
                if (projName && !lookup.projects.has(projName.toLowerCase())) {
                    entitiesToCreate.projects.set(projName.toLowerCase(), { 
                        name: projName, 
                        code: projCode || projName.substring(0, 3).toUpperCase(), 
                        user_id: user.id 
                    });
                }

                const floorName = row['floor_name'];
                const floorCode = row['floor_code'];
                if (floorName && !lookup.floors.has(floorName.toLowerCase())) {
                    entitiesToCreate.floors.set(floorName.toLowerCase(), { 
                        name: floorName, 
                        code: floorCode || floorName.substring(0, 3).toUpperCase(), 
                        user_id: user.id 
                    });
                }

                const typeName = row['type_name'];
                const typeCode = row['type_code'];
                if (typeName && !lookup.types.has(typeName.toLowerCase())) {
                    entitiesToCreate.types.set(typeName.toLowerCase(), { 
                        name: typeName, 
                        code: typeCode || typeName.substring(0, 3).toUpperCase(), 
                        user_id: user.id, 
                        category: 'A-TYPE' 
                    });
                }

                const colorName = row['color_name'];
                const colorCode = row['color_code'];
                if (colorName && !lookup.colors.has(colorName.toLowerCase())) {
                    entitiesToCreate.colors.set(colorName.toLowerCase(), {
                        name: colorName,
                        code: colorCode || colorName.substring(0, 2).toUpperCase()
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
                const groupCode = row['group_code'];
                const categoryName = row['category_name'];
                if (groupName && !lookup.groups.has(groupName.toLowerCase())) {
                    newGroups.push({ 
                        name: groupName, 
                        code: groupCode || groupName.substring(0, 3).toUpperCase(),
                        category_id: lookup.categories.get(categoryName?.toLowerCase()),
                        user_id: user.id,
                        useful_life: null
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
                        if (['purchase_value', 'exchange_rate', 'equivalent_in_usd', 'warranty_period', 'year', 'mileage'].includes(dbKey)) {
                            part[dbKey] = Number(val);
                        } else {
                            part[dbKey] = val;
                        }
                    }
                });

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

            if (partsToImport.length === 0) throw new Error("No valid records found to import. Check if your CSV headers match the template.");

            const conflictCols = tableName === 'asset_parts' ? 'item_code' : 'item_code,location_id';
            
            const { error: importError } = await supabase
                .from(tableName)
                .upsert(partsToImport, { onConflict: conflictCols });

            if (importError) throw importError;

            const categoryLabel = tableName === 'asset_parts' ? 'Assets' : tableName === 'spare_parts' ? 'Spare Parts' : 'Inventory';
            
            toast({ 
              title: 'Import Successful', 
              description: `Successfully imported ${partsToImport.length} records into ${categoryLabel}.`,
              variant: 'default'
            });
            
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
