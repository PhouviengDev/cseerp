
'use client';

import { supabase } from '@/lib/supabase';
import { AuthSession } from '@supabase/supabase-js';
import { CheckSquare, LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from './ui/button';

interface HeaderProps {
  session: AuthSession | null;
}

export function Header({ session }: HeaderProps) {
  const router = useRouter();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <header className="flex items-center justify-between">
      <div>
        <div className="flex items-center gap-3">
          <CheckSquare className="h-10 w-10 text-primary" />
          <h1 className="text-4xl font-bold text-foreground font-headline">TaskScribe</h1>
        </div>
        <p className="text-muted-foreground mt-2">
          A simple and elegant way to keep track of your tasks.
        </p>
      </div>
      {session && (
        <Button variant="outline" onClick={handleSignOut}>
          <LogOut className="mr-2 h-4 w-4" />
          Sign Out
        </Button>
      )}
    </header>
  );
}
