const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
async function test() {
  const { data } = await supabase.from('asset_parts').select('*');
  const sizeMap = {};
  for (const row of data) {
      for (const k in row) {
          if (!sizeMap[k]) sizeMap[k] = 0;
          sizeMap[k] += String(row[k] || '').length;
      }
  }
  const sorted = Object.entries(sizeMap).sort((a,b) => b[1] - a[1]);
  for (const [k, size] of sorted.slice(0, 10)) {
      console.log(`${k}: ${(size / 1024).toFixed(1)} KB (Avg: ${(size / data.length).toFixed(0)} chars)`);
  }
}
test();
