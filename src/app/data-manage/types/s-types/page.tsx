'use client';

import { AppLayout } from '@/components/AppLayout';
import { TypeManagement } from '@/components/TypeManagement';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function ManageSTypesPage() {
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
      <TypeManagement title="Manage S-Types (Spare Parts)" category="S-TYPE" />
    </AppLayout>
  );
}
