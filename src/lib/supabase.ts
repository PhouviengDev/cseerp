
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let supabase: ReturnType<typeof createClient>;

if (supabaseUrl && supabaseAnonKey) {
  supabase = createClient(supabaseUrl, supabaseAnonKey);
} else {
  console.warn(
    'Supabase environment variables not set. Supabase client could not be initialized.'
  );
  // Provide a mock client to prevent the app from crashing.
  // The functions will return empty data and log warnings.
  supabase = {
    from: (table: string) => {
      console.warn(
        `Supabase is not configured. Mocking call to table "${table}".`
      );
      return {
        select: async () => ({ data: [], error: null }),
        insert: async () => ({ data: [], error: null }),
        update: async () => ({ data: [], error: null }),
        delete: async () => ({ data: [], error: null }),
        auth: {},
      };
    },
  } as any;
}

export { supabase };
