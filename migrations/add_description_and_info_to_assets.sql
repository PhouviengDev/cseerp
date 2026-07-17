-- Migration to add asset_description and additional_information columns to asset_parts, spare_parts, and inventory_parts tables

ALTER TABLE public.asset_parts ADD COLUMN IF NOT EXISTS asset_description TEXT;
ALTER TABLE public.asset_parts ADD COLUMN IF NOT EXISTS additional_information TEXT;

ALTER TABLE public.spare_parts ADD COLUMN IF NOT EXISTS asset_description TEXT;
ALTER TABLE public.spare_parts ADD COLUMN IF NOT EXISTS additional_information TEXT;

ALTER TABLE public.inventory_parts ADD COLUMN IF NOT EXISTS asset_description TEXT;
ALTER TABLE public.inventory_parts ADD COLUMN IF NOT EXISTS additional_information TEXT;
