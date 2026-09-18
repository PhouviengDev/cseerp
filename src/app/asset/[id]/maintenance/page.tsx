'use client';

import { AppLayout } from '@/components/AppLayout';
import { MaintenanceForm } from '@/components/MaintenanceForm';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { ChevronRight, ArrowLeft, Wrench } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

export default function AssetNewMaintenancePage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const params = useParams();
  const assetId = params?.id as string;
  const sessionRef = useRef<AuthSession | null>(null);
  const { language } = useLanguage();

  useEffect(() => {
    const getSession = async () => {
      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession();
      if (currentSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = currentSession;
        setSession(currentSession);
      }
      if (!currentSession) {
        router.push('/login');
      }
      setLoading(false);
    };

    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (newSession?.user.id !== sessionRef.current?.user.id) {
        sessionRef.current = newSession;
        setSession(newSession);
      }
    });

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, [router]);

  const handleFormSubmitted = () => {
    router.push(`/asset/${assetId}`);
  };

  if (loading || !session) {
    return (
      <AppLayout session={null}>
        <div className="p-4 sm:p-8 space-y-8 bg-[#F5F2ED] min-h-full">
          <div className="space-y-4">
            <div className="h-4 w-48 bg-slate-200 animate-pulse rounded" />
            <div className="h-10 w-64 bg-slate-200 animate-pulse rounded-xl" />
          </div>
          <div className="h-[600px] w-full bg-slate-200 animate-pulse rounded-[2.5rem]" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8 space-y-6 bg-[#F5F2ED] min-h-full">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">
            <Link href={`/asset/${assetId}`} className="hover:text-primary transition-colors">
              {language === 'lo' ? 'ລາຍລະອຽດຊັບສິນ' : 'Asset Detail'}
            </Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-primary">{language === 'lo' ? 'ບັນທຶກສ້ອມແປງໃໝ່' : 'New Maintenance'}</span>
          </div>
          
          <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" className="bg-white rounded-xl h-10 w-10 shadow-sm border-slate-200" asChild>
              <Link href={`/asset/${assetId}`}>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div className="space-y-0.5">
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 tracking-tight flex items-center gap-3">
                <div className="size-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <Wrench className="h-5 w-5 text-primary" />
                </div>
                {language === 'lo' ? 'ບັນທຶກການສ້ອມແປງ' : 'Authorize Maintenance'}
              </h1>
              <p className="text-slate-500 text-xs font-medium pl-1">
                {language === 'lo' ? 'ບັນທຶກປະຫວັດການສ້ອມແປງ ຫຼື ບຳລຸງຮັກສາສຳລັບຊັບສິນນີ້' : 'Initiating a new technical maintenance or repair record.'}
              </p>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto w-full pb-12">
          <MaintenanceForm maintenance={null} defaultAssetId={assetId} onFormSubmitted={handleFormSubmitted} />
        </div>
      </div>
    </AppLayout>
  );
}
