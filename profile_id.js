const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
async function test() {
  console.time('fetchId');
  const { data, error } = await supabase.from('asset_parts').select('id').order('created_at', { ascending: false });
  console.timeEnd('fetchId');
  if(error) console.error(error);
}
test();
