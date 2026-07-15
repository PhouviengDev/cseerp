-- Create inspection_batches table
CREATE TABLE IF NOT EXISTS inspection_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ DEFAULT now(),
    user_id UUID REFERENCES auth.users(id)
);

-- Enable Row Level Security (RLS)
ALTER TABLE inspection_batches ENABLE ROW LEVEL SECURITY;

-- Create Policies
CREATE POLICY "Allow authenticated users to read inspection_batches"
    ON inspection_batches FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow authenticated users to insert inspection_batches"
    ON inspection_batches FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Allow authenticated users to update inspection_batches"
    ON inspection_batches FOR UPDATE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Allow authenticated users to delete inspection_batches"
    ON inspection_batches FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Pre-populate with default campaigns so existing data is preserved
INSERT INTO inspection_batches (id, name) VALUES
    ('00000000-0000-0000-0000-000000002024', 'Annual Physical Inspection 2024'),
    ('00000000-0000-0000-0000-000000002025', 'Annual Physical Inspection 2025'),
    ('00000000-0000-0000-0000-000000002026', 'Annual Physical Inspection 2026'),
    ('00000000-0000-0000-0000-000000002027', 'Annual Physical Inspection 2027'),
    ('00000000-0000-0000-0000-000000002028', 'Annual Physical Inspection 2028'),
    ('00000000-0000-0000-0000-000000002029', 'Annual Physical Inspection 2029'),
    ('00000000-0000-0000-0000-000000002030', 'Annual Physical Inspection 2030')
ON CONFLICT (id) DO NOTHING;
