-- Create app_settings table for branding customization
CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    app_name TEXT DEFAULT 'ISA SYSTEM',
    app_subtitle TEXT DEFAULT 'Enterprise',
    logo_url TEXT DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT single_row CHECK (id = 1)
);

-- Insert default row
INSERT INTO app_settings (id, app_name, app_subtitle, logo_url)
VALUES (1, 'ISA SYSTEM', 'Enterprise', '')
ON CONFLICT (id) DO NOTHING;

-- Enable RLS but allow all authenticated users to read and write
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read app_settings"
    ON app_settings FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow authenticated users to update app_settings"
    ON app_settings FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Allow authenticated users to insert app_settings"
    ON app_settings FOR INSERT TO authenticated WITH CHECK (true);
