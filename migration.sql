-- =================================================================
-- Step 1: Create new tables for Categories, Groups, Locations, and Stocks
-- =================================================================

-- Create the 'categories' table to store unique categories
CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    user_id uuid REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);
COMMENT ON TABLE public.categories IS 'Stores spare part categories.';

-- Create the 'groups' table to store unique groups, linked to categories
CREATE TABLE public.groups (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
    user_id uuid REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);
COMMENT ON TABLE public.groups IS 'Stores spare part groups, which belong to a category.';

-- Create the 'locations' table to store unique warehouse/storage locations
CREATE TABLE public.locations (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    user_id uuid REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);
COMMENT ON TABLE public.locations IS 'Stores physical locations of spare parts.';

-- Create the 'stocks' table to store unique stock types
CREATE TABLE public.stocks (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    code TEXT UNIQUE,
    name TEXT NOT NULL,
    user_id uuid REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);
COMMENT ON TABLE public.stocks IS 'Stores stock-keeping units or types.';


-- =================================================================
-- Step 2: Populate the new tables with data from the existing 'spare_parts' table
-- =================================================================

-- Populate 'categories' with distinct category data from 'spare_parts'
INSERT INTO public.categories (code, name, user_id)
SELECT DISTINCT category_code, category_name, user_id
FROM public.spare_parts
WHERE category_code IS NOT NULL AND category_name IS NOT NULL
ON CONFLICT (code) DO NOTHING;

-- Populate 'groups' with distinct group data, linking to the new categories
INSERT INTO public.groups (code, name, category_id, user_id)
SELECT DISTINCT sp.group_code, sp.group_name, c.id, sp.user_id
FROM public.spare_parts sp
JOIN public.categories c ON sp.category_code = c.code
WHERE sp.group_code IS NOT NULL AND sp.group_name IS NOT NULL
ON CONFLICT (code) DO NOTHING;

-- Populate 'locations' with distinct location data
INSERT INTO public.locations (code, name, user_id)
SELECT DISTINCT location_code, location_name, user_id
FROM public.spare_parts
WHERE location_code IS NOT NULL AND location_name IS NOT NULL
ON CONFLICT (code) DO NOTHING;

-- Populate 'stocks' with distinct stock data
INSERT INTO public.stocks (code, name, user_id)
SELECT DISTINCT stock_code, stock_name, user_id
FROM public.spare_parts
WHERE stock_code IS NOT NULL AND stock_name IS NOT NULL
ON CONFLICT (code) DO NOTHING;


-- =================================================================
-- Step 3: Alter the 'spare_parts' table to use foreign keys
-- =================================================================

-- Add new foreign key columns to the 'spare_parts' table
ALTER TABLE public.spare_parts
ADD COLUMN group_id uuid REFERENCES public.groups(id) ON DELETE SET NULL,
ADD COLUMN location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL,
ADD COLUMN stock_id uuid REFERENCES public.stocks(id) ON DELETE SET NULL;


-- =================================================================
-- Step 4: Update the new foreign key columns in 'spare_parts'
-- =================================================================

-- Update the new 'group_id' column with the correct IDs from the 'groups' table
UPDATE public.spare_parts
SET group_id = g.id
FROM public.groups g
WHERE public.spare_parts.group_code = g.code;

-- Update the new 'location_id' column
UPDATE public.spare_parts
SET location_id = l.id
FROM public.locations l
WHERE public.spare_parts.location_code = l.code;

-- Update the new 'stock_id' column
UPDATE public.spare_parts
SET stock_id = s.id
FROM public.stocks s
WHERE public.spare_parts.stock_code = s.code;


-- =================================================================
-- Step 5: (Optional but Recommended) Remove the old, redundant columns
-- =================================================================
-- After verifying the data migration, you can remove the old columns to clean up the schema.
-- It's a good idea to back up your data before this step.

/*
ALTER TABLE public.spare_parts
DROP COLUMN category_code,
DROP COLUMN category_name,
DROP COLUMN group_code,
DROP COLUMN group_name,
DROP COLUMN location_code,
DROP COLUMN location_name,
DROP COLUMN stock_code,
DROP COLUMN stock_name;
*/

-- =================================================================
-- Step 6: Update RLS policies for new tables
-- =================================================================
-- Enable RLS and set policies for the new tables to ensure users can only access their own data.

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated user to access their own categories" ON public.categories FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Allow authenticated user to access their own groups" ON public.groups FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Allow authenticated user to access their own locations" ON public.locations FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Allow authenticated user to access their own stocks" ON public.stocks FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);


-- =================================================================
-- Migration Complete
-- =================================================================
-- The database schema is now normalized.
-- Remember to run the 'DROP COLUMN' script from Step 5 after you've confirmed the migration was successful.

