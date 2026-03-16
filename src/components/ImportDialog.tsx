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
import { Loader2, Download, Upload, FileDown, CheckCircle2, Info, ChevronRight, X } from 'lucide-react';
import { addMonths, isValid, format, parse } from 'date-fns';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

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
  'storage_size', 'screen_size', 'operating_system', 'equivalent_in_usd', 'exchange_rate', 'unit_of_measure', 'owner'
];

const NUMERIC_COLUMNS = [
  'purchase_value', 'exchange_rate', 'equivalent_in_usd', 'warranty_period', 'year', 'mileage', 'useful_life', 'opening_balance_quantity', 'opening_balance_value', 'unit_price_usd'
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
  'screen_size', 'operating_system', 'location_details', 'useful_life', 'opening_balance_quantity', 'opening_balance_value', 'unit_price_usd', 'owner'
];

const HEADER_MAP: { [key: string]: string } = {
  'category': 'category_name',
  'group': 'group_name',
  'location': 'location_name',
  'project': 'project_name',
  'department': 'department_name',
  'floor': 'floor_name',
  'type': 'type_name',
  'color': 'color_name',
  'uom': 'unit_of_measure',
  'unit_of_measure': 'unit_of_measure',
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
  'life': 'useful_life',
  'open_value': 'opening_balance_value',
  'opening_value': 'opening_balance_value',
  'unit_cost': 'unit_price_usd',
  'unit_price': 'unit_price_usd',
  'open_qty': 'opening_balance_quantity',
  'opening_qty': 'opening_balance_quantity',
  'opening_balance': 'opening_balance_quantity',
  'custodian': 'owner',
  'assigned_to': 'owner'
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

  const generateUniqueCode = (name: string, existingCodes: Set<string>) => {
    if (!name) return 'UNK';
    let base = name.substring(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
    if (base.length < 3) base = base.padEnd(3, 'X');
    let code = base;
    let counter = 1;
    while (existingCodes.has(code.toLowerCase())) {
        code = `${base}${counter}`;
        counter++;
    }
    existingCodes.add(code.toLowerCase());
    return code;
  };

  const handleImport = async () => {
    if (!file) {
      toast({ title: 'No file selected', description: 'Please select a CSV file to import.', variant: 'destructive' });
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
                if (!row) return null;
                const normalized: any = {};
                Object.keys(row).forEach(key => {
                    const normalizedKey = key.toLowerCase().trim().replace(/\s+/g, '_');
                    const dbKey = HEADER_MAP[normalizedKey] || normalizedKey;
                    normalized[dbKey] = row[key];
                });
                return normalized;
            }).filter(Boolean);

            const [
                { data: cats },
                { data: grps },
                { data: locs },
                { data: depts },
                { data: projs },
                { data: flrs },
                { data: typs },
                { data: clrs },
                { data: uoms }
            ] = await Promise.all([
                supabase.from('categories').select('id, name, code'),
                supabase.from('groups').select('id, name, code'),
                supabase.from('locations').select('id, name, code'),
                supabase.from('departments').select('id, name, code'),
                supabase.from('projects').select('id, name, code'),
                supabase.from('floors').select('id, name, code'),
                supabase.from('types').select('id, name, code'),
                supabase.from('colors').select('id, name, code'),
                supabase.from('uom').select('id, name, code')
            ]);

            const lookup = {
                categories: new Map(cats?.filter(c => c.name).map(c => [c.name.toLowerCase(), c.id]) || []),
                groups: new Map(grps?.filter(g => g.name).map(g => [g.name.toLowerCase(), g.id]) || []),
                locations: new Map(locs?.filter(l => l.name).map(l => [l.name.toLowerCase(), l.id]) || []),
                departments: new Map(depts?.filter(d => d.name).map(d => [d.name.toLowerCase(), d.id]) || []),
                projects: new Map(projs?.filter(p => p.name).map(p => [p.name.toLowerCase(), p.id]) || []),
                floors: new Map(flrs?.filter(f => f.name).map(f => [f.name.toLowerCase(), f.id]) || []),
                types: new Map(typs?.filter(t => t.name).map(t => [t.name.toLowerCase(), t.id]) || []),
                colors: new Map(clrs?.filter(c => c.name).map(c => [c.name.toLowerCase(), c.id]) || []),
                uom: new Map(uoms?.filter(u => u.name).map(u => [u.name.toLowerCase(), u.id]) || [])
            };

            const existingCodes = {
                categories: new Set(cats?.filter(c => c.code).map(c => c.code.toLowerCase()) || []),
                locations: new Set(locs?.filter(l => l.code).map(l => l.code.toLowerCase()) || []),
                departments: new Set(depts?.filter(d => d.code).map(d => d.code.toLowerCase()) || []),
                projects: new Set(projs?.filter(p => p.code).map(p => p.code.toLowerCase()) || []),
                floors: new Set(flrs?.filter(f => f.code).map(f => f.code.toLowerCase()) || []),
                types: new Set(typs?.filter(t => t.code).map(t => t.code.toLowerCase()) || []),
                colors: new Set(clrs?.filter(c => c.code).map(c => c.code.toLowerCase()) || [])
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
                if (!row) return;
                const catName = row['category_name'];
                if (catName && !lookup.categories.has(catName.toLowerCase()) && !entitiesToCreate.categories.has(catName.toLowerCase())) {
                    let code = row['category_code'];
                    if (!code || existingCodes.categories.has(code.toLowerCase())) {
                        code = generateUniqueCode(catName, existingCodes.categories);
                    } else {
                        existingCodes.categories.add(code.toLowerCase());
                    }
                    entitiesToCreate.categories.set(catName.toLowerCase(), { name: catName, code, user_id: user.id, module: tableName });
                }
                
                const locName = row['location_name'];
                if (locName && !lookup.locations.has(locName.toLowerCase()) && !entitiesToCreate.locations.has(locName.toLowerCase())) {
                    let code = row['location_code'];
                    if (!code || existingCodes.locations.has(code.toLowerCase())) {
                        code = generateUniqueCode(locName, existingCodes.locations);
                    } else {
                        existingCodes.locations.add(code.toLowerCase());
                    }
                    entitiesToCreate.locations.set(locName.toLowerCase(), { name: locName, code, user_id: user.id });
                }

                if (tableName === 'asset_parts') {
                  const deptName = row['department_name'];
                  if (deptName && !lookup.departments.has(deptName.toLowerCase()) && !entitiesToCreate.departments.has(deptName.toLowerCase())) {
                      const code = row['department_code'] || generateUniqueCode(deptName, existingCodes.departments);
                      entitiesToCreate.departments.set(deptName.toLowerCase(), { name: deptName, code, user_id: user.id });
                  }
                  const floorName = row['floor_name'];
                  if (floorName && !lookup.floors.has(floorName.toLowerCase()) && !entitiesToCreate.floors.has(floorName.toLowerCase())) {
                      const code = row['floor_code'] || generateUniqueCode(floorName, existingCodes.floors);
                      entitiesToCreate.floors.set(floorName.toLowerCase(), { name: floorName, code, user_id: user.id });
                  }
                  const typeName = row['type_name'];
                  if (typeName && !lookup.types.has(typeName.toLowerCase()) && !entitiesToCreate.types.has(typeName.toLowerCase())) {
                      const code = row['type_code'] || generateUniqueCode(typeName, existingCodes.types);
                      entitiesToCreate.types.set(typeName.toLowerCase(), { name: typeName, code, user_id: user.id, category: 'A-TYPE' });
                  }
                  const colorName = row['color_name'];
                  if (colorName && !lookup.colors.has(colorName.toLowerCase()) && !entitiesToCreate.colors.has(colorName.toLowerCase())) {
                      const code = row['color_code'] || generateUniqueCode(colorName, existingCodes.colors);
                      entitiesToCreate.colors.set(colorName.toLowerCase(), { name: colorName, code });
                  }
                }

                const projName = row['project_name'];
                if (projName && !lookup.projects.has(projName.toLowerCase()) && !entitiesToCreate.projects.has(projName.toLowerCase())) {
                    const code = row['project_code'] || generateUniqueCode(projName, existingCodes.projects);
                    entitiesToCreate.projects.set(projName.toLowerCase(), { name: projName, code, user_id: user.id });
                }
            });

            const insertBatch = async (table: string, items: any[], map: Map<string, string>) => {
                if (items.length === 0) return;
                const { data, error } = await supabase.from(table).insert(items).select('id, name');
                if (error) throw error;
                data?.forEach(item => {
                    if (item.name) map.set(item.name.toLowerCase(), item.id);
                });
            };

            await Promise.all([
                insertBatch('categories', Array.from(entitiesToCreate.categories.values()), lookup.categories),
                insertBatch('locations', Array.from(entitiesToCreate.locations.values()), lookup.locations),
                insertBatch('departments', Array.from(entitiesToCreate.departments.values()), lookup.departments),
                insertBatch('projects', Array.from(entitiesToCreate.projects.values()), lookup.projects),
                insertBatch('floors', Array.from(entitiesToCreate.floors.values()), lookup.floors),
                insertBatch('types', Array.from(entitiesToCreate.types.values()), lookup.types),
                insertBatch('colors', Array.from(entitiesToCreate.colors.values()), lookup.colors),
            ]);

            const newGroups: any[] = [];
            const groupExistingCodes = new Set(grps?.filter(g => g.code).map(g => g.code.toLowerCase()) || []);
            parsedData.forEach(row => {
                if (!row) return;
                const groupName = row['group_name'];
                if (groupName && !lookup.groups.has(groupName.toLowerCase())) {
                    const code = row['group_code'] || generateUniqueCode(groupName, groupExistingCodes);
                    newGroups.push({ 
                        name: groupName, 
                        code,
                        category_id: lookup.categories.get(row['category_name']?.toLowerCase()),
                        user_id: user.id
                    });
                    lookup.groups.set(groupName.toLowerCase(), 'pending');
                }
            });
            if (newGroups.length > 0) {
                const { data, error } = await supabase.from('groups').insert(newGroups).select('id, name');
                if (error) throw error;
                data?.forEach(g => {
                    if (g.name) lookup.groups.set(g.name.toLowerCase(), g.id);
                });
            }

            const partsToImport = parsedData.map(row => {
                if (!row) return null;
                const part: any = { user_id: user.id };
                PRIMITIVE_DB_COLUMNS.forEach(dbKey => {
                    const csvKey = dbKey.toLowerCase();
                    if (row[csvKey] !== undefined && row[csvKey] !== '') {
                        const val = row[csvKey];
                        if (NUMERIC_COLUMNS.includes(dbKey)) part[dbKey] = cleanNumericValue(val);
                        else if (DATE_COLUMNS.includes(dbKey)) {
                            const d = parseFlexibleDate(val);
                            part[dbKey] = d ? format(d, 'yyyy-MM-dd') : null;
                        } else part[dbKey] = val;
                    }
                });
                if (!part.warranty_expiry && part.receive_date && part.warranty_period > 0) {
                  const receiveDate = parseFlexibleDate(part.receive_date);
                  if (receiveDate && isValid(receiveDate)) {
                    const expiry = addMonths(receiveDate, part.warranty_period);
                    part.warranty_expiry = format(expiry, 'yyyy-MM-dd');
                  }
                }
                if (!part.status) part.status = 'Ready to Deploy';
                
                const groupNameLower = row['group_name']?.toLowerCase();
                const locationNameLower = row['location_name']?.toLowerCase();
                const projectNameLower = row['project_name']?.toLowerCase();
                const categoryNameLower = row['category_name']?.toLowerCase();
                const uomNameLower = row['unit_of_measure']?.toLowerCase();

                part.group_id = groupNameLower ? lookup.groups.get(groupNameLower) : null;
                part.location_id = locationNameLower ? lookup.locations.get(locationNameLower) : null;
                part.project_id = projectNameLower ? lookup.projects.get(projectNameLower) : null;
                part.category_id = categoryNameLower ? lookup.categories.get(categoryNameLower) : null;
                if (uomNameLower) part.uom_id = lookup.uom.get(uomNameLower);
                
                if (tableName === 'asset_parts') {
                  const deptNameLower = row['department_name']?.toLowerCase();
                  const floorNameLower = row['floor_name']?.toLowerCase();
                  const typeNameLower = row['type_name']?.toLowerCase();
                  const colorNameLower = row['color_name']?.toLowerCase();

                  part.department_id = deptNameLower ? lookup.departments.get(deptNameLower) : null;
                  part.floor_id = floorNameLower ? lookup.floors.get(floorNameLower) : null;
                  part.type_id = typeNameLower ? lookup.types.get(typeNameLower) : null;
                  part.color_id = colorNameLower ? lookup.colors.get(colorNameLower) : null;
                  part.owner = row['owner'];
                }
                return part;
            }).filter(p => p && (p.item_code || p.serial_number));

            if (partsToImport.length === 0) throw new Error("No valid records found to import.");
            const conflictCols = tableName === 'asset_parts' ? 'item_code,location_id' : 'id';
            const { error: importError } = await supabase.from(tableName).upsert(partsToImport, { onConflict: conflictCols });
            if (importError) throw importError;

            toast({ title: 'Import Successful', description: `Processed ${partsToImport.length} records.` });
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
      <DialogContent className="max-w-xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
        <div className="bg-slate-50 p-4 border-b border-slate-100 shrink-0">
          <DialogHeader>
            <div className="flex items-center gap-2 mb-1">
              <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <Upload className="h-5 w-5 text-primary" />
              </div>
              <DialogTitle className="text-3xl font-serif font-bold text-slate-900">
                Bulk Import {tableName === 'asset_parts' ? 'Assets' : 'Parts'}
              </DialogTitle>
            </div>
            <DialogDescription className="text-slate-500 font-medium pl-1">
              Onboard multiple records efficiently via structured data ingestion.
            </DialogDescription>
          </DialogHeader>
        </div>
        
        <div className="p-6 space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md">Step 01</Badge>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Preparation</span>
            </div>
            <div className="rounded-2xl border bg-card text-card-foreground shadow-sm bg-white border-slate-100 overflow-hidden group hover:border-primary/20 transition-colors">
              <div className="p-0">
                <div className="flex items-center justify-between p-5 bg-slate-50/50">
                  <div className="flex items-center gap-4">
                    <div className="size-12 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center">
                      <FileDown className="h-6 w-6 text-primary/60" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-slate-900">Schema Template</p>
                      <p className="text-[11px] text-slate-500 font-medium">Download the required structure for import.</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="rounded-xl h-10 border-slate-200 bg-white font-bold text-[10px] uppercase tracking-widest px-5 hover:bg-primary hover:text-white hover:border-primary transition-all shadow-sm">
                    Download CSV
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md">Step 02</Badge>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Ingestion</span>
            </div>
            <div className="space-y-3">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Source CSV File</Label>
              <div className="relative group">
                <Input 
                  id="csv-file" 
                  type="file" 
                  accept=".csv" 
                  onChange={handleFileChange} 
                  className="rounded-2xl h-14 bg-slate-50 border-slate-100 shadow-inner cursor-pointer file:bg-slate-900 file:text-white file:font-bold file:text-xs file:uppercase file:tracking-widest file:rounded-xl file:mr-4 file:px-6 file:h-10 file:border-none file:mt-1 file:transition-all file:active:scale-95 group-hover:bg-white transition-colors" 
                />
                {!file && (
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2 text-[10px] font-bold text-slate-300 uppercase pointer-events-none">
                    <Info className="h-3.5 w-3.5" />
                    Select File
                  </div>
                )}
              </div>
            </div>
          </div>

          {file && (
            <div className="p-4 rounded-2xl bg-success/5 border border-success/10 flex items-center justify-between animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-success" />
                <span className="text-sm font-bold text-slate-900 truncate max-w-[240px]">{file.name}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setFile(null)} className="h-8 w-8 text-slate-400 hover:text-destructive">
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 p-6 pt-3 bg-slate-50/50 border-t border-slate-100">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="rounded-xl font-bold text-xs uppercase tracking-widest h-12 px-8">
            Cancel
          </Button>
          <Button onClick={handleImport} disabled={!file || isImporting} className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold px-10 shadow-lg active:scale-95 transition-all text-xs uppercase tracking-widest h-12 min-w-[180px]">
            {isImporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            {isImporting ? 'Processing Data...' : 'Begin Data Ingestion'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}