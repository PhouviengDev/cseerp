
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
import { Upload } from 'lucide-react';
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

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };
  
  const handleDownloadTemplate = () => {
    const headers = [
      "stock_code", "stock_name", "spare_part_type_code", "spare_part_type_name", "group_code", "group_name",
      "category_code", "category_name", "pr_code", "received_quantity", "unit_of_measure",
      "unit_price", "total_price", "total_price_lak", "currency", "exchange_input",
      "exchange_multiplier", "equivalent_in_usd", "received_by", "receiving_type",
      "location_code", "receiving_date_time", "status", "approver_email",
      "approval_date", "exchange_id", "remarks", "image_url"
    ];
    const csv = Papa.unparse([headers]);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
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
      complete: async (results) => {
        const parsedData = results.data as any[];

        const cleanData = parsedData.map(row => {
            const newRow: Partial<SparePart> = { user_id: user.id };
            for (const key in row) {
                const trimmedKey = key.trim() as keyof SparePart;
                if(row[trimmedKey] !== null && row[trimmedKey] !== '' && row[trimmedKey] !== undefined) {
                    if (['received_quantity', 'unit_price', 'total_price', 'total_price_lak', 'exchange_input', 'exchange_multiplier', 'equivalent_in_usd'].includes(trimmedKey)) {
                        const num = Number(row[trimmedKey]);
                        if(!isNaN(num)) (newRow as any)[trimmedKey] = num;
                    } else if (['receiving_date_time', 'approval_date'].includes(trimmedKey)) {
                         const date = new Date(row[trimmedKey]);
                         if (!isNaN(date.getTime())) (newRow as any)[trimmedKey] = date.toISOString();
                    }
                    else {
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
