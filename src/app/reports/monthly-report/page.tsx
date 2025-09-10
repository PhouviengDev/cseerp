
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';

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
    // Placeholder for report generation logic
    await new Promise(resolve => setTimeout(resolve, 2000));
    toast({
        title: 'Report Ready',
        description: 'Your monthly report has been generated.',
    });
    setIsGenerating(false);
  }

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
