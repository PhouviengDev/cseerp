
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
import type { Supplier } from '@/types';

interface SupplierImportDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onImported: () => void;
}

export function SupplierImportDialog({ isOpen, onOpenChange, onImported }: SupplierImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast();
  
  const orderedHeaders = [
    "supplier_company_name", "score", "grade", "coordinator_name", 
    "phone_number", "email", "location", "office_address", 
    "department", "remarks"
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
    link.setAttribute('download', 'suppliers_template.csv');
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
        toast({ title: 'Not authenticated', description: 'You must be logged in to import suppliers.', variant: 'destructive' });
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

            const suppliersToUpsert = new Map<string, Omit<Supplier, 'id' | 'created_at'>>();

            for (const row of parsedData) {
                if (!row.supplier_company_name && !row.email) {
                    skippedRowCount++;
                    continue; 
                }

                const supplierData: any = { user_id: user.id };
                
                const numericFields = ['score'];

                for (const key of orderedHeaders) {
                    const trimmedKey = key.trim();
                     if (row[trimmedKey] !== null && row[trimmedKey] !== '' && row[trimmedKey] !== undefined) {
                        if (numericFields.includes(trimmedKey)) {
                            const num = Number(row[trimmedKey]);
                            if (!isNaN(num)) supplierData[trimmedKey] = num;
                        } else {
                           supplierData[trimmedKey] = row[trimmedKey];
                        }
                    }
                }
                
                // Use email as a unique key for upserting, or company name if email is absent
                const uniqueKey = row.email || row.supplier_company_name;
                suppliersToUpsert.set(uniqueKey, supplierData);
            }
            
            const processedSuppliers = Array.from(suppliersToUpsert.values());

            if (processedSuppliers.length > 0) {
                const { error } = await supabase.from('suppliers').upsert(processedSuppliers, { onConflict: 'email', ignoreDuplicates: false });
                if (error) throw error;
            }

            toast({
                title: 'Import Successful',
                description: `${processedSuppliers.length} suppliers were imported/updated. ${skippedRowCount > 0 ? `${skippedRowCount} rows were skipped due to missing identifiers.` : ''}`,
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
          <DialogTitle>Import Suppliers</DialogTitle>
          <DialogDescription>
            Upload a CSV file to add or update suppliers. Existing suppliers are matched by 'email' if provided, otherwise by 'supplier_company_name'.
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
            {isImporting ? 'Importing...' : 'Import Suppliers'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
