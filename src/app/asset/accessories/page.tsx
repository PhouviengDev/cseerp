'use client';

import { AppLayout } from '@/components/AppLayout';
import { CreateAccessoryForm } from '@/components/CreateAccessoryForm';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';

export default function AccessoriesPage() {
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

  const handleAccessoryCreated = () => {
    // For now, we can just show a toast, which is handled inside the form.
    // In the future, we could redirect to a list of accessories.
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <Card className="max-w-4xl mx-auto">
            <CardHeader>
                <CardTitle>Create Accessory</CardTitle>
                <CardDescription>
                    Fill out the form below to add a new accessory.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <CreateAccessoryForm onAccessoryCreated={handleAccessoryCreated} />
            </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
