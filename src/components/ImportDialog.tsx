'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';
import { Loader2, Upload, FileDown, FileSpreadsheet, X } from 'lucide-react';
import { format, isValid, parse } from 'date-fns';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

interface ImportDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onImported: () => void;
  tableName: 'spare_parts' | 'inventory_parts' | 'asset_parts';
  templateFileName: string;
  columns: { id: string; label: string }[];
}

const ASSET_IMPORT_HEADERS = [
  'item_code', 'item_name', 'asset_description', 'additional_information',
  'category_name', 'group_name', 'type_name', 
  'location_name', 'location_details', 'department_name', 'project_name', 
  'floor_name', 'color_name', 'purchase_value', 'original_currency', 'purchase_date', 
  'receive_date', 'warranty_period', 'status', 'condition', 'size', 'notes', 
  'asset_po_number', 'equivalent_in_usd', 'exchange_rate', 'owner', 'useful_life'
];

const NUMERIC_COLUMNS = [
  'purchase_value', 'exchange_rate', 'equivalent_in_usd', 'warranty_period', 'useful_life', 'opening_balance_quantity', 'opening_balance_value', 'unit_price_usd'
];

const DATE_COLUMNS = [
  'purchase_date', 'receive_date', 'warranty_expiry', 'end_of_life_date', 'record_date'
];

const PRIMITIVE_DB_COLUMNS = [
  'item_code', 'item_name', 'asset_name', 'serial_number', 'manufacturer', 'model_number',
  'purchase_value', 'original_currency', 'exchange_rate', 'equivalent_in_usd', 'purchase_date', 
  'receive_date', 'warranty_period', 'warranty_expiry', 'status', 'condition', 'size', 'notes', 
  'asset_po_number', 'order_number', 'location_details', 'useful_life', 'opening_balance_quantity', 'opening_balance_value', 'unit_price_usd', 'owner',
  'asset_description', 'additional_information'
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
  'po_date': 'purchase_date',
  'order_num': 'order_number',
  'location_detail': 'location_details',
  'remark': 'notes',
  'remarks': 'notes',
  'useful_life_years': 'useful_life',
  'unit_cost': 'unit_price_usd',
  'custodian': 'owner',
  'assigned_to': 'owner',
  'additional_infomation': 'additional_information',
  'description': 'asset_description',

  // Lao Headers
  'ໂຄງການ': 'project_name',
  'ລະຫັດອາໄຫຼ່': 'item_code',
  'ລະຫັດຊັບສິນ': 'item_code',
  'ຊື່ອາໄຫຼ່': 'item_name',
  'ຊື່ຊັບສິນ': 'item_name',
  'ສະຖານະ': 'status',
  'ລາຍລະອຽດຊັບສິນ': 'asset_description',
  'ລາຍລະອຽດ': 'asset_description',
  'ຂໍ້ມູນເພີ່ມເຕີມ': 'additional_information',
  'ລະຫັດໝວດ': 'category_code',
  'ໝວດ': 'category_name',
  'ໝວດຊັບສິນ': 'category_name',
  'ລະຫັດກຸ່ມ': 'group_code',
  'ກຸ່ມ': 'group_name',
  'ກຸ່ມຊັບສິນ': 'group_name',
  'ປະເພດ': 'type_name',
  'ປະເພດຊັບສິນ': 'type_name',
  'ສະຖານທີ່': 'location_name',
  'ລາຍລະອຽດສະຖານທີ່': 'location_details',
  'ພະແນກ': 'department_name',
  'ຊັ້ນ': 'floor_name',
  'ສີ': 'color_name',
  'ມູນຄ່າຊື້': 'purchase_value',
  'ສະກຸນເງິນ': 'original_currency',
  'ວັນທີໄດ້ຮັບ': 'receive_date',
  'ໄລຍະປະກັນໄພ': 'warranty_period',
  'ສະພາບ': 'condition',
  'ຂະໜາດ': 'size',
  'ເລກທີ_po_ຊັບສິນ': 'asset_po_number',
  'ເລກທີ_po': 'asset_po_number',
  'ວັນທີ_po': 'purchase_date',
  'ມູນຄ່າທຽບເທົ່າ_usd': 'equivalent_in_usd',
  'ອັດຕາແລກປ່ຽນ': 'exchange_rate',
  'ຜູ້ຮັບຜິດຊອບ': 'owner',
  'ອາຍຸການນຳໃຊ້': 'useful_life',
  'ໝາຍເຫດ': 'notes',
  'ວັນໝົດປະກັນ': 'warranty_expiry'
};

export function ImportDialog({ isOpen, onOpenChange, onImported, tableName, templateFileName, columns }: ImportDialogProps) {
  const { t, language } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const parseCSVDate = (dateStr: any) => {
    if (!dateStr) return null;
    const str = String(dateStr).trim();
    if (!str) return null;

    // Try common formats
    const formats = ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd', 'dd-MM-yyyy', 'yyyy/MM/dd'];
    for (const f of formats) {
        const parsed = parse(str, f, new Date());
        if (isValid(parsed)) return format(parsed, 'yyyy-MM-dd');
    }

    return str; // Fallback to raw string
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
                    projects: new Map([
                      ...(projs?.map(p => [p.name!.toLowerCase(), p.id]) || []),
                      ...(projs?.filter(p => p.code).map(p => [p.code!.toLowerCase(), p.id]) || [])
                    ]),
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
                    const projId = getLookupId('project_name', lookup.projects) || getLookupId('project_code', lookup.projects);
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

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && (droppedFile.name.endsWith('.csv') || droppedFile.type === 'text/csv')) {
      setFile(droppedFile);
    } else {
      toast({
        title: language === 'lo' ? 'ໄຟລ໌ບໍ່ຖືກຕ້ອງ' : 'Invalid File',
        description: language === 'lo' ? 'ກະລຸນາເລືອກໄຟລ໌ປະເພດ .CSV ເທົ່ານັ້ນ' : 'Please upload a valid .csv file.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl rounded-3xl border border-slate-200/80 shadow-2xl p-0 overflow-hidden bg-white">
        {/* Header */}
        <div className="p-6 pb-4 bg-white border-b border-slate-100">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="size-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100/80 shadow-xs">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold tracking-tight text-slate-900">
                  {language === 'lo' ? 'ນຳເຂົ້າຂໍ້ມູນຫຼາຍລາຍການ' : 'Bulk Import'}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  {language === 'lo' ? 'ນຳເຂົ້າຂໍ້ມູນຫຼາຍລາຍການຜ່ານໄຟລ໌ CSV ເຂົ້າສູ່ລະບົບ.' : 'Onboard multiple records via CSV ingestion.'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          {/* Schema Template Card */}
          <div className="p-4 bg-slate-50/80 hover:bg-slate-50 border border-slate-200/80 rounded-2xl flex items-center justify-between transition-colors">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100/60">
                <FileDown className="h-5 w-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-slate-800">
                  {language === 'lo' ? 'ໄຟລ໌ຮູບແບບມາດຕະຖານ' : 'Schema Template'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {language === 'lo' ? 'ດາວໂຫຼດໂຄງສ້າງໄຟລ໌ທີ່ຖືກຕ້ອງເພື່ອຕື່ມຂໍ້ມູນ.' : 'Download the required CSV structure.'}
                </p>
              </div>
            </div>
            <Button 
              type="button"
              variant="outline" 
              size="sm" 
              onClick={handleDownloadTemplate} 
              className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 font-semibold text-xs shadow-xs transition-all active:scale-95 flex items-center gap-1.5"
            >
              <FileDown className="h-3.5 w-3.5 text-blue-600" />
              <span>{language === 'lo' ? 'ດາວໂຫຼດ CSV' : 'Download CSV'}</span>
            </Button>
          </div>

          {/* Upload Area */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-slate-600 ml-0.5">
              {language === 'lo' ? 'ໄຟລ໌ CSV ຕົ້ນສະບັບ' : 'Source CSV File'}
            </Label>

            <input 
              ref={fileInputRef}
              type="file" 
              accept=".csv" 
              onChange={(e) => setFile(e.target.files?.[0] || null)} 
              className="hidden" 
            />

            {file ? (
              <div className="p-4 bg-blue-50/40 border border-blue-200/80 rounded-2xl flex items-center justify-between transition-all">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate max-w-[280px]">
                      {file.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {(file.size / 1024).toFixed(1)} KB • CSV Ready
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="size-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Remove file"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={cn(
                  "border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all group",
                  isDragging 
                    ? "border-blue-500 bg-blue-50/50 scale-[1.01]" 
                    : "border-slate-200 hover:border-blue-400 bg-slate-50/40 hover:bg-blue-50/20"
                )}
              >
                <div className="size-12 rounded-2xl bg-blue-50 group-hover:bg-blue-100 text-blue-600 flex items-center justify-center mb-2.5 transition-colors">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold text-slate-800 mb-0.5">
                  {language === 'lo' ? 'ກົດເພື່ອເລືອກໄຟລ໌ ຫຼື ລາກໄຟລ໌ມາທີ່ນີ້' : 'Click to browse or drag and drop CSV here'}
                </p>
                <p className="text-[11px] text-slate-400">
                  {language === 'lo' ? 'ຮອງຮັບໄຟລ໌ .CSV (UTF-8)' : 'Supports .csv format (UTF-8 encoded)'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-4 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <Button 
            type="button"
            variant="ghost" 
            onClick={() => onOpenChange(false)} 
            className="h-10 px-5 rounded-xl font-semibold text-xs text-slate-600 hover:bg-slate-100 transition-colors"
          >
            {language === 'lo' ? 'ຍົກເລີກ' : 'Cancel'}
          </Button>
          <Button 
            type="button"
            onClick={handleImport} 
            disabled={!file || isImporting} 
            className="h-10 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-xs shadow-md shadow-blue-500/20 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 disabled:pointer-events-none disabled:shadow-none"
          >
            {isImporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span>
              {isImporting 
                ? (language === 'lo' ? 'ກຳລັງປະມວນຜົນ...' : 'Processing...') 
                : (language === 'lo' ? 'ເລີ່ມນຳເຂົ້າຂໍ້ມູນ' : 'Begin Import')
              }
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
