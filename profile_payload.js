const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function test() {
  console.time('fetch');
  const { data } = await supabase.from('asset_parts').select('*').order('created_at', { ascending: false });
  console.timeEnd('fetch');
  const str = JSON.stringify(data);
  console.log('Raw JSON size (bytes):', str.length);
  console.log('Size in MB:', (str.length / 1024 / 1024).toFixed(2));
}
test();
