'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

/**
 * @fileOverview Redirector for the legacy scan route to the new unified Inspections hub.
 */

function Redirector() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    // Legacy /inspections/scan route now resolves to the consolidated /inspections hub
    const params = searchParams.toString();
    const target = params ? `/inspections?${params}` : '/inspections';
    router.replace(target);
  }, [router, searchParams]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F2ED]">
      <div className="text-center space-y-4">
        <Loader2 className="h-10 w-10 animate-spin mx-auto text-primary/40" />
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
          Resolving Audit Hub...
        </p>
      </div>
    </div>
  );
}

export default function ScanRedirectPage() {
  return (
    <Suspense fallback={null}>
      <Redirector />
    </Suspense>
  );
}
