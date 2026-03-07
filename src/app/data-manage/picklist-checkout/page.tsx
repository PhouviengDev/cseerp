'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { PicklistCheckoutForm } from '@/components/PicklistCheckoutForm';
import { ChevronRight, ClipboardList } from 'lucide-react';
import Link from 'next/link';

export default function PicklistCheckoutPage() {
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
  }, []);

  if (loading || !session) {
    return <AppLayout session={session}><div className="p-8">Loading...</div></AppLayout>;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href="/data-manage" className="hover:text-primary transition-colors">Data Manage</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">Bulk Deployment</span>
          </div>
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
              <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <ClipboardList className="h-5 w-5 text-primary" />
              </div>
              Picklist Checkout
            </h1>
          </div>
        </div>
        
        <div className="max-w-5xl">
          <PicklistCheckoutForm />
        </div>
      </div>
    </AppLayout>
  );
}
