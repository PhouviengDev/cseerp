
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import type { ReceivedPart, IssuedPart } from '@/types';

// Extend jsPDF with autoTable
interface jsPDFWithAutoTable extends jsPDF {
  autoTable: (options: any) => jsPDF;
}


export default function MonthlyReportPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    const getSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
      }
      setLoading(false);
    };

    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        if (!session) {
          router.push('/login');
        }
      }
    );

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [router]);

  const handleGenerateReport = async () => {
    setIsGenerating(true);
    toast({
        title: 'Generating Report',
        description: 'Please wait while we compile your monthly report.',
    });
    
    try {
        const now = new Date();
        const startDate = format(startOfMonth(now), 'yyyy-MM-dd HH:mm:ss');
        const endDate = format(endOfMonth(now), 'yyyy-MM-dd HH:mm:ss');
        const monthName = format(now, 'MMMM yyyy');

        // Fetch received parts
        const { data: receivedParts, error: receivedError } = await supabase
            .from('received_parts')
            .select('*')
            .gte('receiving_datetime', startDate)
            .lte('receiving_datetime', endDate);

        if (receivedError) throw receivedError;

        // Fetch issued parts
        const { data: issuedParts, error: issuedError } = await supabase
            .from('issued_parts')
            .select('*')
            .gte('issue_date', format(startOfMonth(now), 'yyyy-MM-dd'))
            .lte('issue_date', format(endOfMonth(now), 'yyyy-MM-dd'));

        if (issuedError) throw issuedError;

        generatePDF(receivedParts, issuedParts, monthName);

        toast({
            title: 'Report Ready',
            description: 'Your monthly report has been generated and downloaded.',
        });
    } catch (error) {
        toast({
            title: 'Error Generating Report',
            description: (error as Error).message,
            variant: 'destructive'
        });
    } finally {
        setIsGenerating(false);
    }
  };

  const generatePDF = (receivedData: ReceivedPart[], issuedData: IssuedPart[], monthName: string) => {
    const doc = new jsPDF() as jsPDFWithAutoTable;
    
    // Add header
    doc.setFontSize(18);
    doc.text('Monthly Spare Parts Report', 14, 22);
    doc.setFontSize(12);
    doc.text(`For the month of: ${monthName}`, 14, 30);
    
    // Add Received Parts Table
    doc.setFontSize(14);
    doc.text('Received Parts', 14, 45);
    doc.autoTable({
        startY: 50,
        head: [['Item Name', 'Quantity', 'Unit Price', 'Received By', 'Date']],
        body: receivedData.map(p => [
            p.item_name || 'N/A',
            p.received_quantity || 0,
            p.unit_price || 0,
            p.received_by || 'N/A',
            p.receiving_datetime ? format(new Date(p.receiving_datetime), 'PPP') : 'N/A'
        ]),
    });

    // Add Issued Parts Table
    const finalY = doc.autoTable.previous.finalY;
    doc.setFontSize(14);
    doc.text('Issued Parts', 14, finalY + 15);
    doc.autoTable({
        startY: finalY + 20,
        head: [['Item Name', 'Quantity', 'Unit Price', 'Requested By', 'Date']],
        body: issuedData.map(p => [
            p.item_name || 'N/A',
            p.issued_quantity || 0,
            p.unit_price || 0,
            p.requested_by || 'N/A',
            p.issue_date ? format(new Date(p.issue_date), 'PPP') : 'N/A'
        ]),
    });

    // Save the PDF
    doc.save(`Monthly_Report_${monthName.replace(' ', '_')}.pdf`);
  };

  if (loading || !session) {
    return <AppLayout session={session}><div className="p-8">Loading...</div></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <h1 className="text-2xl font-bold mb-4">Monthly Report</h1>
        <Card className="max-w-md">
            <CardHeader>
                <CardTitle>Generate Monthly Report</CardTitle>
                <CardDescription>
                    Click the button below to generate a comprehensive monthly summary of your spare parts inventory, including received and issued items.
                </CardDescription>
            </CardHeader>
            <CardFooter>
                 <Button onClick={handleGenerateReport} disabled={isGenerating}>
                    {isGenerating ? 'Generating...' : 'Generate Report'}
                </Button>
            </CardFooter>
        </Card>
      </div>
    </AppLayout>
  );
}
