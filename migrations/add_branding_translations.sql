-- Add Lao translation columns for branding
ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS app_name_lo TEXT DEFAULT '';
ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS app_subtitle_lo TEXT DEFAULT '';
