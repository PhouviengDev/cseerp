-- Add sidebar layout/visibility columns to app_settings table
ALTER TABLE app_settings 
ADD COLUMN IF NOT EXISTS show_intelligence BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS label_intelligence TEXT DEFAULT 'Intelligence',
ADD COLUMN IF NOT EXISTS show_inventory BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS label_inventory TEXT DEFAULT 'Inventory',
ADD COLUMN IF NOT EXISTS show_operational_flow BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS label_operational_flow TEXT DEFAULT 'Operational Flow',
ADD COLUMN IF NOT EXISTS show_system_governance BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS label_system_governance TEXT DEFAULT 'System Governance';
