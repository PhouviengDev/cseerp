
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Kit } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { CheckoutKitForm } from '@/components/CheckoutKitForm';
import { useToast } from '@/hooks/use-toast';

function CheckoutKitSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-6">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-10 w-full" />
      <div className="space-y-4">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

export default function CheckoutKitPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [kit, setKit] = useState<Kit | null>(null);
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const kitId = params.id as string;

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        router.push('/login');
      }
    };
    getSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  useEffect(() => {
    if (!session) return;
    if (!kitId) {
        toast({ title: 'Error', description: 'No Kit ID provided.', variant: 'destructive'});
        router.push('/data-manage/kits');
        return;
    }

    const fetchKit = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('kits')
                .select('*, kit_items(*)')
                .eq('id', kitId)
                .single();

            if(error) throw error;
            if(!data) throw new Error('Kit not found');
            setKit(data as Kit);
        } catch (error) {
            toast({ title: 'Error fetching kit', description: (error as Error).message, variant: 'destructive'});
            setKit(null);
        } finally {
            setLoading(false);
        }
    }

    fetchKit();
  }, [session, kitId, toast, router]);
  
  const handleCheckoutComplete = () => {
    toast({ title: 'Kit Checkout Successful', description: 'All items in the kit have been checked out.'});
    router.push('/data-manage/kits');
  }


  if (!session || loading) {
    return (
      <AppLayout session={session}>
        <CheckoutKitSkeleton />
      </AppLayout>
    );
  }
  
  if (!kit) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
            <h2 className="text-2xl font-bold mb-4">Kit Not Found</h2>
            <p>The kit you are trying to check out does not exist.</p>
            <Button asChild className="mt-4">
                <Link href="/data-manage/kits">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Kits
                </Link>
            </Button>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout session={session}>
        <div className="p-4 sm:p-6 space-y-4">
            <div className="text-sm text-muted-foreground">
                <Link href="/data-manage/kits" className="hover:underline">Kits</Link>
                <span className="mx-2">/</span>
                <span>Checkout Kit</span>
            </div>

            <h1 className="text-3xl font-bold">{kit.name}</h1>

            <CheckoutKitForm kit={kit} onCheckoutComplete={handleCheckoutComplete} />
        </div>
    </AppLayout>
  );
}
