
-- SQL Script to add missing currency and exchange rate columns
-- Run these commands in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)

-- Update asset_parts table
ALTER TABLE asset_parts ADD COLUMN IF NOT EXISTS original_currency TEXT DEFAULT 'USD';
ALTER TABLE asset_parts ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC DEFAULT 1;
ALTER TABLE asset_parts ADD COLUMN IF NOT EXISTS equivalent_in_usd NUMERIC;

-- Update spare_parts table for consistency
ALTER TABLE spare_parts ADD COLUMN IF NOT EXISTS original_currency TEXT DEFAULT 'USD';
ALTER TABLE spare_parts ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC DEFAULT 1;
ALTER TABLE spare_parts ADD COLUMN IF NOT EXISTS equivalent_in_usd NUMERIC;

-- Update inventory_parts table for consistency
ALTER TABLE inventory_parts ADD COLUMN IF NOT EXISTS original_currency TEXT DEFAULT 'USD';
ALTER TABLE inventory_parts ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC DEFAULT 1;
ALTER TABLE inventory_parts ADD COLUMN IF NOT EXISTS equivalent_in_usd NUMERIC;
