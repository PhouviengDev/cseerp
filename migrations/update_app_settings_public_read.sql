-- =============================================================
-- Update App Settings Read Policy to Public
-- Run this in your Supabase SQL Editor to allow even unauthenticated
-- visitors (like those on the login page) to load the dynamic favicon
-- and logo branding.
-- =============================================================

-- Drop the old authenticated-only select policy
DROP POLICY IF EXISTS "Allow authenticated users to read app_settings" ON app_settings;

-- Create the new public select policy
CREATE POLICY "Allow all users (public) to read app_settings"
    ON app_settings FOR SELECT TO public USING (true);
