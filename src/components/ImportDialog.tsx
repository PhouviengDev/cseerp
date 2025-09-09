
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
}

export function ImportDialog({ isOpen, onOpenChange, onImported }: ImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast();
  
  const orderedHeaders = [
    "category_code", "category_name", "group_code", "group_name", "item_code", "item_name",
    "image_url", "location_code", "location_name", "stock_name", "stock_code",
    "opening_balance_quantity", "opening_balance_value", "received_quantity", "total_quantity",
    "unit_of_measure", "original_currency", "monthly_received_value", "cumulative_received_value",
    "exchange_rate", "equivalent_in_usd", "unit_price_usd", "issued_quantity", "issued_value_usd",
    "remaining_quantity", "remaining_value_usd", "status", "item_barcode", "recorded_by", "record_date"
  ];

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };
  
  const handleDownloadTemplate = () => {
    // Create a CSV header row from the ordered headers
    const csvHeader = Papa.unparse([orderedHeaders]);
    // Create a BOM (Byte Order Mark) for UTF-8 to help Excel open it correctly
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
        const parsedData = results.data as any[];

        const numericFields = [
          'opening_balance_quantity', 'opening_balance_value', 'received_quantity', 'total_quantity',
          'monthly_received_value', 'cumulative_received_value', 'exchange_rate', 'equivalent_in_usd',
          'unit_price_usd', 'issued_quantity', 'issued_value_usd', 'remaining_quantity', 'remaining_value_usd'
        ];
        const dateFields = ['record_date'];

        const cleanData = parsedData.map(row => {
            const newRow: Partial<SparePart> = { user_id: user.id };
            for (const key in row) {
                const trimmedKey = key.trim() as keyof SparePart;
                if (orderedHeaders.includes(trimmedKey) && row[trimmedKey] !== null && row[trimmedKey] !== '' && row[trimmedKey] !== undefined) {
                    if (numericFields.includes(trimmedKey)) {
                        const num = Number(row[trimmedKey]);
                        if (!isNaN(num)) (newRow as any)[trimmedKey] = num;
                    } else if (dateFields.includes(trimmedKey)) {
                         const date = new Date(row[trimmedKey]);
                         if (!isNaN(date.getTime())) (newRow as any)[trimmedKey] = date.toISOString();
                    } else {
                        (newRow as any)[trimmedKey] = row[trimmedKey];
                    }
                }
            }
            return newRow;
        });


        const { error } = await supabase.from('spare_parts').insert(cleanData);

        if (error) {
          toast({
            title: 'Import Error',
            description: error.message,
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'Import Successful',
            description: `${parsedData.length} parts have been imported.`,
          });
          onImported();
          onOpenChange(false);
          setFile(null);
        }
        setIsImporting(false);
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
            Upload a CSV file to add multiple spare parts to the catalog at once.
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
