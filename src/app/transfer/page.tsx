
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { TransferForm } from '@/components/TransferForm';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Compass, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';

export default function TransferPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const { t } = useLanguage();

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
      <div className="p-4 sm:p-8 space-y-4 bg-[#F5F2ED] min-h-full font-body">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
          <Link href="/" className="hover:text-primary transition-colors">{t('Dashboard')}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary">{t('Operational Flow')}</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-primary opacity-60">{t('Site Transfer')}</span>
        </div>

        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h1 className="text-4xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Compass className="h-8 w-8 text-primary" />
            {t('Site Transfer')}
          </h1>
        </div>

        {/* Main Card */}
        <Card className="rounded-[2.5rem] border-none shadow-xl bg-white max-w-4xl mx-auto p-6 md:p-8 mt-4">
          <CardHeader className="px-0 pt-0">
            <CardTitle className="text-2xl font-serif font-bold text-slate-900 tracking-tight">{t('Transfer Inventory')}</CardTitle>
            <CardDescription className="text-xs text-slate-400">
              {t('Move parts between locations. Select a part, a destination, and a quantity to transfer.')}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            <TransferForm />
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
