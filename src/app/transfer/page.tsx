
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { TransferForm } from '@/components/TransferForm';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';

export default function TransferPage() {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  if (loading || !session) {
    return <AppLayout session={session}><div className="p-8">Loading...</div></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <Card className="max-w-4xl mx-auto">
            <CardHeader>
                <CardTitle>Transfer Inventory</CardTitle>
                <CardDescription>
                    Move parts between locations. Select a part, a destination, and a quantity to transfer.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <TransferForm />
            </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
