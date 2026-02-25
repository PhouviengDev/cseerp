'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Barcode } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function ScanBarcodePage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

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
  }, [router]);

  if (loading || !session) {
    return <AppLayout session={session}><div className="p-8">Loading...</div></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <h1 className="text-2xl font-bold mb-4 flex items-center gap-2">
          <Barcode className="h-6 w-6" />
          Scan Barcode
        </h1>
        <Card className="max-w-md">
            <CardHeader>
                <CardTitle>Feature Coming Soon</CardTitle>
                <CardDescription>The barcode scanning functionality is currently under development.</CardDescription>
            </CardHeader>
            <CardContent>
                <p className="text-muted-foreground">This feature will allow you to quickly look up assets by scanning their barcodes using your device's camera.</p>
            </CardContent>
            <CardContent>
                <Button disabled>Start Scanning</Button>
            </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
