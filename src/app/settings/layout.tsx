'use client';

import { AppLayout } from '@/components/AppLayout';
import { AuthSession } from '@supabase/supabase-js';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';

import { useLanguage } from '@/contexts/LanguageContext';

import { useRole } from '@/contexts/RoleContext';
import { Loader2 } from 'lucide-react';

function SettingsSidebar() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const navItems = [
    { href: '/settings/branding', label: t('Branding') },
    { href: '/settings/sidebar', label: t('Navigation Menu') },
    { href: '/settings/email-notifications', label: t('Email Notifications') },
    { href: '/settings/user-management', label: t('User Management') },
  ];

  return (
    <Card>
        <nav className="flex flex-col gap-1 p-2">
        {navItems.map((item) => (
            <Link
                key={item.href}
                href={item.href}
                className={cn(
                    'px-3 py-2 rounded-md text-sm font-medium',
                    pathname === item.href
                        ? 'bg-muted text-foreground'
                        : 'hover:bg-muted/50'
                )}
            >
                {item.label}
            </Link>
        ))}
        </nav>
    </Card>
  );
}

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const { isAdmin, loading: roleLoading } = useRole();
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

  useEffect(() => {
    if (!loading && !roleLoading) {
      if (session && !isAdmin) {
        router.push('/');
      }
    }
  }, [loading, roleLoading, session, isAdmin, router]);

  if (loading || roleLoading) {
    return (
      <AppLayout session={session}>
        <div className="p-8 flex items-center justify-center min-h-[50vh]">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </AppLayout>
    );
  }

  if (!session || !isAdmin) {
    return null;
  }

  return (
    <AppLayout session={session}>
      <div className="p-4 sm:p-8">
        <h1 className="text-2xl font-bold mb-6">{t('Settings')}</h1>
        <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-8">
          <div className="md:col-span-1">
            <SettingsSidebar />
          </div>
          <div className="md:col-span-3 lg:col-span-4">
            {children}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

