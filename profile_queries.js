const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function profile() {
  console.time('fetchParts');
  const { data, error } = await supabase
    .from('asset_parts')
    .select(`
      *,
      image_url,
      groups (
        id,
        name,
        useful_life,
        category_id,
        categories (
          id,
          name,
          code
        )
      ),
      locations (name),
      types (name),
      departments (name),
      colors (name),
      projects(name),
      floors(name)
    `)
    .order('created_at', { ascending: false });
  console.timeEnd('fetchParts');
  
  if (error) console.error(error);
  else console.log('Total asset_parts rows:', data?.length);

  console.time('fetchLookups');
  await Promise.all([
    supabase.from('locations').select('id,name').order('name'),
    supabase.from('projects').select('id,name').order('name'),
    supabase.from('categories').select('id,name').order('name'),
    supabase.from('groups').select('id,name').order('name'),
  ]);
  console.timeEnd('fetchLookups');
}

profile();
