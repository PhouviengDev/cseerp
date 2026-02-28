
'use client';

import { AppLayout } from '@/components/AppLayout';
import { MaintenanceForm } from '@/components/MaintenanceForm';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Card, CardContent } from '@/components/ui/card';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NewMaintenancePage() {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const handleFormSubmitted = () => {
    router.push('/asset/maintenances');
  };

  if (loading || !session) {
    return <AppLayout session={session}><div className="p-8">Loading...</div></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-4">
        <div className="flex justify-between items-center">
            <div>
                <div className="text-sm text-muted-foreground">
                    <Link href="/asset/maintenances" className="hover:underline">Maintenances</Link>
                    <span className="mx-2">/</span>
                    <span>New Maintenance</span>
                </div>
                <h1 className="text-3xl font-bold">New Maintenance</h1>
            </div>
            <Button variant="outline" disabled>Import</Button>
        </div>
        <Card>
            <CardContent className="pt-6">
                <MaintenanceForm maintenance={null} onFormSubmitted={handleFormSubmitted} />
            </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
