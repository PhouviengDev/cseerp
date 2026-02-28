
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { useRouter, useParams } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { Kit } from '@/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Copy, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import { EditKitForm } from '@/components/EditKitForm';

function EditKitSkeleton() {
  return (
    <div className="p-4 sm:p-8 space-y-6">
      <Skeleton className="h-8 w-64" />
      <div className="flex justify-end gap-2">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-24" />
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

export default function EditKitPage() {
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
    if (!session || !kitId) return;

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
  }, [session, kitId, toast]);

  const handleKitUpdated = () => {
    toast({ title: 'Kit Updated Successfully'});
    router.push('/data-manage/kits');
    router.refresh();
  }

  if (!session || loading) {
    return (
      <AppLayout session={session}>
        <EditKitSkeleton />
      </AppLayout>
    );
  }
  
  if (!kit) {
    return (
      <AppLayout session={session}>
        <div className="p-8 text-center">
            <h2 className="text-2xl font-bold mb-4">Kit Not Found</h2>
            <p>The kit you are trying to edit does not exist.</p>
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
                <span>Edit Kit</span>
            </div>

            <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                <h1 className="text-3xl font-bold">{kit.name}</h1>
                <div className="flex items-center gap-2">
                    <Button variant="outline"><Copy className="mr-2 h-4 w-4" /> Clone</Button>
                    <Button variant="destructive"><Trash2 className="mr-2 h-4 w-4" /> Delete</Button>
                </div>
            </div>

            <EditKitForm kit={kit} onKitUpdated={handleKitUpdated} />
        </div>
    </AppLayout>
  );
}
