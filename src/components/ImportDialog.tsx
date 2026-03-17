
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
import { Loader2, Upload, FileDown } from 'lucide-react';
import { format } from 'date-fns';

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
  'purchase_date', 'receive_date', 'warranty_expiry', 'end_of_life_date', 'record_date'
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
  'cost_usd': 'equivalent_in_usd',
  'warranty_period_months': 'warranty_period',
  'serial': 'serial_number',
  'asset_po': 'asset_po_number',
  'po_number': 'asset_po_number',
  'order_num': 'order_number',
  'location_detail': 'location_details',
  'remark': 'notes',
  'remarks': 'notes',
  'useful_life_years': 'useful_life',
  'unit_cost': 'unit_price_usd',
  'custodian': 'owner',
  'assigned_to': 'owner'
};

export function ImportDialog({ isOpen, onOpenChange, onImported, tableName, templateFileName, columns }: ImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast();

  const parseCSVDate = (dateStr: any) => {
    if (!dateStr) return null;
    const str = String(dateStr).trim();
    if (!str) return null;

    // Handle DD/MM/YYYY or DD-MM-YYYY
    const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, '0');
      const month = dmyMatch[2].padStart(2, '0');
      const year = dmyMatch[3];
      return `${year}-${month}-${day}`;
    }

    // Handle ISO formats YYYY/MM/DD
    const isoMatch = str.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
    if (isoMatch) {
      const year = isoMatch[1];
      const month = isoMatch[2].padStart(2, '0');
      const day = isoMatch[3].padStart(2, '0');
      return `${year}-${month}-${day}`;
    }

    return str;
  };

  const handleDownloadTemplate = () => {
    const headers = tableName === 'asset_parts' ? ASSET_IMPORT_HEADERS : columns.map(c => c.label);
    const csvHeader = Papa.unparse([headers]);
    const bom = '\uFEFF';
    const blob = new Blob([bom + csvHeader], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', templateFileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImport = async () => {
    if (!file) {
      toast({ title: 'No file selected', description: 'Please select a CSV file.', variant: 'destructive' });
      return;
    }

    setIsImporting(true);
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");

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
                        const k = String(key).toLowerCase().trim().replace(/\s+/g, '_');
                        const dbKey = HEADER_MAP[k] || k;
                        normalized[dbKey] = row[key];
                    });
                    return normalized;
                });

                const [
                    { data: cats }, { data: grps }, { data: locs },
                    { data: depts }, { data: projs }, { data: flrs },
                    { data: typs }, { data: clrs }, { data: uoms }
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
                    categories: new Map(cats?.map(c => [c.name!.toLowerCase(), c.id])),
                    groups: new Map(grps?.map(g => [g.name!.toLowerCase(), g.id])),
                    locations: new Map(locs?.map(l => [l.name!.toLowerCase(), l.id])),
                    departments: new Map(depts?.map(d => [d.name!.toLowerCase(), d.id])),
                    projects: new Map(projs?.map(p => [p.name!.toLowerCase(), p.id])),
                    floors: new Map(flrs?.map(f => [f.name!.toLowerCase(), f.id])),
                    types: new Map(typs?.map(t => [t.name!.toLowerCase(), t.id])),
                    colors: new Map(clrs?.map(c => [c.name!.toLowerCase(), c.id])),
                    uom: new Map(uoms?.map(u => [u.name!.toLowerCase(), u.id]))
                };

                const entitiesToCreate = {
                    categories: new Map(), locations: new Map(), departments: new Map(), floors: new Map()
                };

                parsedData.forEach(row => {
                    const checkAndPlan = (entityKey: string, dbMap: Map<string, string>, createMap: Map<string, any>) => {
                        const name = row[entityKey];
                        const nameLower = name ? String(name).toLowerCase() : null;
                        if (nameLower && !dbMap.has(nameLower) && !createMap.has(nameLower)) {
                            const code = row[entityKey.replace('_name', '_code')] || name.substring(0, 3).toUpperCase();
                            createMap.set(nameLower, { name, code, user_id: user.id, ...(entityKey === 'category_name' ? { module: tableName } : {}) });
                        }
                    };
                    checkAndPlan('category_name', lookup.categories, entitiesToCreate.categories);
                    checkAndPlan('location_name', lookup.locations, entitiesToCreate.locations);
                    checkAndPlan('department_name', lookup.departments, entitiesToCreate.departments);
                    checkAndPlan('floor_name', lookup.floors, entitiesToCreate.floors);
                });

                if (entitiesToCreate.categories.size > 0) {
                    const { data: nCats } = await supabase.from('categories').insert(Array.from(entitiesToCreate.categories.values())).select('id, name');
                    nCats?.forEach(c => lookup.categories.set(c.name.toLowerCase(), c.id));
                }
                if (entitiesToCreate.locations.size > 0) {
                    const { data: nLocs } = await supabase.from('locations').insert(Array.from(entitiesToCreate.locations.values())).select('id, name');
                    nLocs?.forEach(l => lookup.locations.set(l.name.toLowerCase(), l.id));
                }
                if (entitiesToCreate.departments.size > 0) {
                    const { data: nDepts } = await supabase.from('departments').insert(Array.from(entitiesToCreate.departments.values())).select('id, name');
                    nDepts?.forEach(d => lookup.departments.set(d.name.toLowerCase(), d.id));
                }
                if (entitiesToCreate.floors.size > 0) {
                    const { data: nFlrs } = await supabase.from('floors').insert(Array.from(entitiesToCreate.floors.values())).select('id, name');
                    nFlrs?.forEach(f => lookup.floors.set(f.name.toLowerCase(), f.id));
                }

                const finalData = parsedData.map(row => {
                    const part: any = { user_id: user.id };
                    PRIMITIVE_DB_COLUMNS.forEach(dbKey => {
                        const val = row[dbKey.toLowerCase()];
                        if (val !== undefined && val !== '') {
                            if (NUMERIC_COLUMNS.includes(dbKey)) {
                                const cleaned = String(val).replace(/[$,]/g, '').trim();
                                part[dbKey] = parseFloat(cleaned) || 0;
                            } else if (DATE_COLUMNS.includes(dbKey)) {
                                part[dbKey] = parseCSVDate(val);
                            } else part[dbKey] = val;
                        }
                    });
                    
                    const getLookupId = (key: string, map: Map<string, string>) => {
                        const name = row[key];
                        return name ? map.get(String(name).toLowerCase()) : null;
                    };

                    const catId = getLookupId('category_name', lookup.categories);
                    if (catId) part.category_id = catId;
                    const grpId = getLookupId('group_name', lookup.groups);
                    if (grpId) part.group_id = grpId;
                    const typId = getLookupId('type_name', lookup.types);
                    if (typId) part.type_id = typId;
                    const locId = getLookupId('location_name', lookup.locations);
                    if (locId) part.location_id = locId;
                    const deptId = getLookupId('department_name', lookup.departments);
                    if (deptId) part.department_id = deptId;
                    const projId = getLookupId('project_name', lookup.projects);
                    if (projId) part.project_id = projId;
                    const flrId = getLookupId('floor_name', lookup.floors);
                    if (flrId) part.floor_id = flrId;
                    const colId = getLookupId('color_name', lookup.colors);
                    if (colId) part.color_id = colId;
                    const uomId = getLookupId('unit_of_measure', lookup.uom);
                    if (uomId) part.uom_id = uomId;
                    
                    return part;
                }).filter(p => p.item_code || p.serial_number);

                const conflictCols = tableName === 'asset_parts' ? 'item_code,location_id' : 'id';
                const { error } = await supabase.from(tableName).upsert(finalData, { onConflict: conflictCols });
                if (error) throw error;

                toast({ title: 'Import Successful', description: `Processed ${finalData.length} records.` });
                onImported();
                onOpenChange(false);
            } catch (error) {
                toast({ title: 'Import Error', description: (error as Error).message, variant: 'destructive' });
            } finally {
                setIsImporting(false);
            }
          }
        });
    } catch (err) {
        toast({ title: 'Auth Error', description: (err as Error).message, variant: 'destructive' });
        setIsImporting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl rounded-[2.5rem] border-none shadow-2xl p-0 overflow-hidden">
        <div className="bg-slate-50 p-4 border-b border-slate-100 shrink-0">
          <DialogHeader>
            <div className="flex items-center gap-2 mb-1">
              <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center"><Upload className="h-5 w-5 text-primary" /></div>
              <DialogTitle className="text-3xl font-serif font-bold text-slate-900">Bulk Import</DialogTitle>
            </div>
            <DialogDescription className="text-slate-500 font-medium">Onboard multiple records via CSV ingestion.</DialogDescription>
          </DialogHeader>
        </div>
        <div className="p-6 space-y-6">
          <div className="p-5 bg-slate-50/50 rounded-2xl border border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <FileDown className="h-6 w-6 text-primary/60" />
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900">Schema Template</p>
                <p className="text-[11px] text-slate-500 font-medium">Download the required structure.</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="rounded-xl h-10 border-slate-200 bg-white font-bold text-[10px] uppercase tracking-widest px-5 hover:bg-primary transition-all shadow-sm">Download CSV</Button>
          </div>
          <div className="space-y-3">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-1">Source CSV File</Label>
            <Input type="file" accept=".csv" onChange={(e) => setFile(e.target.files?.[0] || null)} className="rounded-2xl h-14 bg-slate-50 border-slate-100 cursor-pointer file:bg-slate-900 file:text-white file:font-bold file:text-xs file:uppercase file:tracking-widest file:rounded-xl file:mr-4 file:px-6 file:h-10 file:border-none file:mt-1 shadow-inner" />
          </div>
        </div>
        <DialogFooter className="gap-2 p-6 pt-3 bg-slate-50/50 border-t border-slate-100">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="rounded-xl font-bold text-xs uppercase tracking-widest h-12 px-8">Cancel</Button>
          <Button onClick={handleImport} disabled={!file || isImporting} className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold px-10 shadow-lg h-12 min-w-[180px] uppercase text-xs tracking-widest">
            {isImporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            {isImporting ? 'Processing...' : 'Begin Import'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
