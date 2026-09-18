import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let supabase: ReturnType<typeof createClient>;

if (supabaseUrl && supabaseAnonKey) {
  supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  if (typeof window !== 'undefined') {
    // Utility to clean broken or stale auth tokens from localStorage
    const clearCorruptAuthStorage = () => {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && (key.startsWith('sb-') && key.endsWith('-auth-token'))) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach((k) => localStorage.removeItem(k));
      } catch (_) {}
    };

    // Global listener for unhandled refresh token rejections
    window.addEventListener('unhandledrejection', (event) => {
      const msg = String(event.reason?.message || event.reason || '').toLowerCase();
      if (msg.includes('invalid refresh token') || msg.includes('refresh token not found')) {
        event.preventDefault(); // Suppress the red development console error modal
        console.warn('[Supabase Auth] Automatically handled stale refresh token.');
        clearCorruptAuthStorage();
        supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      }
    });

    // Deduplicate concurrent getSession() calls and catch invalid refresh token errors
    const rawGetSession = supabase.auth.getSession.bind(supabase.auth);
    let pendingSessionPromise: Promise<any> | null = null;

    supabase.auth.getSession = async () => {
      if (pendingSessionPromise) {
        return pendingSessionPromise;
      }

      pendingSessionPromise = (async () => {
        try {
          const res = await rawGetSession();
          if (res.error) {
            const errStr = (res.error.message || '').toLowerCase();
            if (errStr.includes('invalid refresh token') || errStr.includes('refresh token not found')) {
              console.warn('[Supabase Auth] Expired/invalid refresh token detected. Purging local session.');
              clearCorruptAuthStorage();
              await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
              return { data: { session: null }, error: null };
            }
          }
          return res;
        } catch (err: any) {
          const errStr = String(err?.message || '').toLowerCase();
          if (errStr.includes('invalid refresh token') || errStr.includes('refresh token not found')) {
            clearCorruptAuthStorage();
            await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
            return { data: { session: null }, error: null };
          }
          throw err;
        } finally {
          pendingSessionPromise = null;
        }
      })();

      return pendingSessionPromise;
    };
  }
} else {
  console.warn(
    'Supabase environment variables not set. Supabase client could not be initialized.'
  );
  const noopSubscription = { unsubscribe: () => {} };
  supabase = {
    from: (table: string) => {
      console.warn(`Supabase is not configured. Mocking call to table "${table}".`);
      return {
        select: async () => ({ data: [], error: null }),
        insert: async () => ({ data: [], error: null }),
        update: async () => ({ data: [], error: null }),
        delete: async () => ({ data: [], error: null }),
      };
    },
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: null }, error: null }),
      onAuthStateChange: () => ({
        data: { subscription: noopSubscription },
      }),
      signInWithPassword: async () => ({ data: null, error: new Error('Supabase not configured') }),
      signUp: async () => ({ data: null, error: new Error('Supabase not configured') }),
      signOut: async () => ({ error: null }),
    },
  } as any;
}

export { supabase };
