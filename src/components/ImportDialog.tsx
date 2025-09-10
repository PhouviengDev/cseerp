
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
import type { SparePart, Category, Group, Location, Stock } from '@/types';

interface ImportDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onImported: () => void;
}

export function ImportDialog({ isOpen, onOpenChange, onImported }: ImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast();
  
   const orderedHeaders = [
    "item_code", "item_name", "image_url",
    "category_code", "category_name", 
    "group_code", "group_name", 
    "location_code", "location_name", 
    "stock_code", "stock_name",
    "opening_balance_quantity", "opening_balance_value", 
    "received_quantity", "issued_quantity",
    "unit_of_measure", "original_currency", "monthly_received_value", "cumulative_received_value",
    "exchange_rate", "equivalent_in_usd", "unit_price_usd", "issued_value_usd",
    "remaining_value_usd", "status", "item_barcode", "recorded_by", "record_date"
  ];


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
    link.setAttribute('download', 'spare_parts_template.csv');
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

            const getOrCreate = async (tableName: string, code: string, name: string, extraData: object = {}) => {
                if (!code || !name) return null;
                let { data, error } = await supabase.from(tableName).select('id').eq('code', code).single();
                if (error && error.code !== 'PGRST116') throw error; // PGRST116 is 'not found'
                if (data) return data.id;

                const { data: newData, error: insertError } = await supabase
                    .from(tableName)
                    .insert({ code, name, user_id: user.id, ...extraData })
                    .select('id')
                    .single();
                if (insertError) throw insertError;
                return newData.id;
            };

            const processedParts: Omit<SparePart, 'id' | 'created_at' | 'groups' | 'locations' | 'stocks'>[] = [];
            for (const row of parsedData) {
                const category_id = await getOrCreate('categories', row.category_code, row.category_name);
                if (!category_id) {
                    console.warn(`Skipping row due to missing category:`, row);
                    continue; // Skip if no category
                }
                const group_id = await getOrCreate('groups', row.group_code, row.group_name, { category_id });
                const location_id = await getOrCreate('locations', row.location_code, row.location_name);
                const stock_id = await getOrCreate('stocks', row.stock_code, row.stock_name);

                const numericFields = [
                    'opening_balance_quantity', 'opening_balance_value', 'received_quantity',
                    'monthly_received_value', 'cumulative_received_value', 'exchange_rate', 'equivalent_in_usd',
                    'unit_price_usd', 'issued_quantity', 'issued_value_usd', 'remaining_value_usd'
                ];
                const dateFields = ['record_date'];
                
                const partData: any = { user_id: user.id, group_id, location_id, stock_id };

                for (const key in row) {
                    const trimmedKey = key.trim();
                    if (orderedHeaders.includes(trimmedKey) && row[trimmedKey] !== null && row[trimmedKey] !== '' && row[trimmedKey] !== undefined) {
                        if (numericFields.includes(trimmedKey)) {
                            const num = Number(row[trimmedKey]);
                            if (!isNaN(num)) partData[trimmedKey] = num;
                        } else if (dateFields.includes(trimmedKey)) {
                            const date = new Date(row[trimmedKey]);
                            if (!isNaN(date.getTime())) partData[trimmedKey] = date.toISOString();
                        } else if (!['category_code', 'category_name', 'group_code', 'group_name', 'location_code', 'location_name', 'stock_code', 'stock_name'].includes(trimmedKey)) {
                           partData[trimmedKey] = row[trimmedKey];
                        }
                    }
                }
                
                // Auto-calculate derived fields
                partData.total_quantity = (partData.opening_balance_quantity || 0) + (partData.received_quantity || 0);
                partData.remaining_quantity = partData.total_quantity - (partData.issued_quantity || 0);

                processedParts.push(partData);
            }

            if (processedParts.length > 0) {
                const { error } = await supabase.from('spare_parts').upsert(processedParts, { onConflict: 'item_code' });
                if (error) throw error;
            }

            toast({
                title: 'Import Successful',
                description: `${processedParts.length} parts have been imported/updated.`,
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
          <DialogTitle>Import Spare Parts</DialogTitle>
          <DialogDescription>
            Upload a CSV file to add or update spare parts in the catalog. Parts are matched by 'item_code'.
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
