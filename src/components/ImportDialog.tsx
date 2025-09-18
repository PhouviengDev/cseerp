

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
import type { SparePart } from '@/types';

interface ImportDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onImported: () => void;
  tableName: 'spare_parts' | 'consumable_parts' | 'asset_parts';
  templateFileName: string;
}

export function ImportDialog({ isOpen, onOpenChange, onImported, tableName, templateFileName }: ImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast();
  
  const baseHeaders = [
    "item_code", "item_name", "image_url",
    "category_code", "category_name", 
    "group_code", "group_name", 
    "location_code", "location_name", 
    "stock_code", "stock_name",
    "uom_code", "uom_name",
    "opening_balance_quantity", "opening_balance_value", 
    "received_quantity", "issued_quantity",
    "original_currency", "monthly_received_value", "cumulative_received_value",
    "exchange_rate", "equivalent_in_usd", "unit_price_usd", "issued_value_usd",
    "remaining_value_usd", "status", "item_barcode", "recorded_by", "record_date"
  ];

  const assetHeaders = ["type_code", "type_name", "color", "department", "owner"];

  const orderedHeaders = tableName === 'asset_parts' ? [...baseHeaders, ...assetHeaders] : baseHeaders;


  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };
  
  const handleDownloadTemplate = () => {
    const csvHeader = Papa.unparse([orderedHeaders]);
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
            let skippedRowCount = 0;

            const [
                { data: existingCategoriesData, error: catErr },
                { data: existingGroupsData, error: grpErr },
                { data: existingLocationsData, error: locErr },
                { data: existingStocksData, error: stkErr },
                { data: existingTypesData, error: typeErr },
                { data: existingUomsData, error: uomErr },
            ] = await Promise.all([
                supabase.from('categories').select('id,code'),
                supabase.from('groups').select('id,code'),
                supabase.from('locations').select('id,code'),
                supabase.from('stocks').select('id,code'),
                supabase.from('types').select('id,code'),
                supabase.from('uom').select('id,code'),
            ]);

            if (catErr || grpErr || locErr || stkErr || typeErr || uomErr) throw catErr || grpErr || locErr || stkErr || typeErr || uomErr;

            const categoriesMap = new Map(existingCategoriesData!.map(c => [c.code, c.id]));
            const groupsMap = new Map(existingGroupsData!.map(g => [g.code, g.id]));
            const locationsMap = new Map(existingLocationsData!.map(l => [l.code, l.id]));
            const stocksMap = new Map(existingStocksData!.map(s => [s.code, s.id]));
            const typesMap = new Map(existingTypesData!.map(t => [t.code, t.id]));
            const uomsMap = new Map(existingUomsData!.map(u => [u.code, u.id]));
            
            const newCategories = new Map<string, {code: string, name: string, user_id: string}>();
            const newGroups = new Map<string, {code: string, name: string, user_id: string, category_code?: string}>();
            const newLocations = new Map<string, {code: string, name: string, user_id: string}>();
            const newStocks = new Map<string, {code: string, name: string, user_id: string}>();
            const newTypes = new Map<string, {code: string, name: string, user_id: string}>();
            const newUoms = new Map<string, {code: string, name: string, user_id: string}>();

            for (const row of parsedData) {
                if (row.category_code && !categoriesMap.has(row.category_code)) newCategories.set(row.category_code, { code: row.category_code, name: row.category_name || row.category_code, user_id: user.id });
                if (row.group_code && !groupsMap.has(row.group_code)) newGroups.set(row.group_code, { code: row.group_code, name: row.group_name || row.group_code, user_id: user.id, category_code: row.category_code });
                if (row.location_code && !locationsMap.has(row.location_code)) newLocations.set(row.location_code, { code: row.location_code, name: row.location_name || row.location_code, user_id: user.id });
                if (row.stock_code && !stocksMap.has(row.stock_code)) newStocks.set(row.stock_code, { code: row.stock_code, name: row.stock_name || row.stock_code, user_id: user.id });
                if (row.uom_code && !uomsMap.has(row.uom_code)) newUoms.set(row.uom_code, { code: row.uom_code, name: row.uom_name || row.uom_code, user_id: user.id });
                if (tableName === 'asset_parts' && row.type_code && !typesMap.has(row.type_code)) newTypes.set(row.type_code, { code: row.type_code, name: row.type_name || row.type_code, user_id: user.id });
            }

            if (newCategories.size > 0) {
                const { data, error } = await supabase.from('categories').insert(Array.from(newCategories.values())).select('id,code');
                if (error) throw error;
                data.forEach(c => categoriesMap.set(c.code, c.id));
            }
             if (newGroups.size > 0) {
                const groupsToInsert = Array.from(newGroups.values()).map(g => ({ code: g.code, name: g.name, user_id: g.user_id, category_id: categoriesMap.get(g.category_code!) })).filter(g => g.category_id); 
                if (groupsToInsert.length > 0) {
                    const { data, error } = await supabase.from('groups').insert(groupsToInsert).select('id,code');
                    if (error) throw error;
                    data.forEach(g => groupsMap.set(g.code, g.id));
                }
            }
            if (newLocations.size > 0) {
                const { data, error } = await supabase.from('locations').insert(Array.from(newLocations.values())).select('id,code');
                if (error) throw error;
                data.forEach(l => locationsMap.set(l.code, l.id));
            }
            if (newStocks.size > 0) {
                const { data, error } = await supabase.from('stocks').insert(Array.from(newStocks.values())).select('id,code');
                if (error) throw error;
                data.forEach(s => stocksMap.set(s.code, s.id));
            }
            if (newUoms.size > 0) {
                const { data, error } = await supabase.from('uom').insert(Array.from(newUoms.values())).select('id,code');
                if (error) throw error;
                data.forEach(u => uomsMap.set(u.code, u.id));
            }
             if (newTypes.size > 0) {
                const { data, error } = await supabase.from('types').insert(Array.from(newTypes.values())).select('id,code');
                if (error) throw error;
                data.forEach(t => typesMap.set(t.code, t.id));
            }
            
            const aggregatedParts = new Map<string, any>();

            for (const row of parsedData) {
                if (!row.item_code || !row.location_code) {
                    skippedRowCount++;
                    continue;
                }
                const compositeKey = `${row.item_code}|${row.location_code}`;

                if (aggregatedParts.has(compositeKey)) {
                    // If part already exists in map, aggregate numeric values
                    const existingPart = aggregatedParts.get(compositeKey);
                    Object.keys(row).forEach(key => {
                        const value = Number(row[key]);
                        if (!isNaN(value) && typeof existingPart[key] === 'number') {
                            existingPart[key] += value;
                        }
                    });
                } else {
                    // If part is new, create a new entry
                    const partData: any = { user_id: user.id };
                    for (const key of orderedHeaders) {
                        if (row[key] !== null && row[key] !== undefined && row[key] !== '') {
                            const numValue = Number(row[key]);
                            partData[key] = isNaN(numValue) || key === 'item_code' || key === 'item_barcode' ? row[key] : numValue;
                        }
                    }
                     partData.group_id = groupsMap.get(row.group_code);
                     partData.location_id = locationsMap.get(row.location_code);
                     partData.stock_id = stocksMap.get(row.stock_code);
                     partData.uom_id = uomsMap.get(row.uom_code);
                     if (tableName === 'asset_parts') {
                         partData.type_id = typesMap.get(row.type_code);
                     }
                    partData.total_quantity = (Number(partData.opening_balance_quantity) || 0) + (Number(partData.received_quantity) || 0);
                    partData.remaining_quantity = partData.total_quantity - (Number(partData.issued_quantity) || 0);

                    aggregatedParts.set(compositeKey, partData);
                }
            }

            const partsToUpsert = Array.from(aggregatedParts.values()).map(part => {
                const {category_code, category_name, group_code, group_name, location_code, location_name, stock_code, stock_name, type_code, type_name, uom_code, uom_name, ...dbData} = part;
                return dbData;
            });
            
            if (partsToUpsert.length > 0) {
                const { error } = await supabase.from(tableName).upsert(partsToUpsert, { onConflict: 'item_code,location_id' });
                if (error) throw error;
            }


            toast({
                title: 'Import Successful',
                description: `${partsToUpsert.length} part records were imported/updated. ${skippedRowCount > 0 ? `${skippedRowCount} rows were skipped due to missing item_code or location_code.` : ''}`,
            });
            onImported();
            onOpenChange(false);
            setFile(null);
        } catch(error) {
             toast({
                title: 'Import Error',
                description: (error as Error).message,
                variant: 'destructive',
            });
        } finally {
            setIsImporting(false);
        }
      },
      error: (error) => {
        toast({
          title: 'Parsing Error',
          description: error.message,
          variant: 'destructive',
        });
        setIsImporting(false);
      },
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import Parts</DialogTitle>
          <DialogDescription>
            Upload a CSV file to add or update parts. A part is uniquely identified by the combination of 'item_code' and 'location_code'.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <Alert>
            <AlertTitle>Download Template</AlertTitle>
            <AlertDescription>
                Download the CSV template to ensure your data is in the correct format for import.
            </AlertDescription>
            <Button variant="link" onClick={handleDownloadTemplate} className="p-0 h-auto mt-2">Download Template</Button>
          </Alert>
          <div className="space-y-2">
            <Label htmlFor="file-upload">Upload CSV File</Label>
            <Input id="file-upload" type="file" accept=".csv" onChange={handleFileChange} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleImport} disabled={!file || isImporting}>
            {isImporting ? 'Importing...' : 'Import Parts'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
    

    

      