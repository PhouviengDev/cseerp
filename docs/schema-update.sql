-- This SQL adds the necessary columns to your `asset_parts` table to store vehicle specifications.
-- Please run these commands in your Supabase SQL Editor to update your database schema.

ALTER TABLE public.asset_parts
ADD COLUMN IF NOT EXISTS license_plate TEXT,
ADD COLUMN IF NOT EXISTS engine_no TEXT,
ADD COLUMN IF NOT EXISTS vin TEXT,
ADD COLUMN IF NOT EXISTS brand TEXT,
ADD COLUMN IF NOT EXISTS vehicle_model TEXT,
ADD COLUMN IF NOT EXISTS "year" INTEGER,
ADD COLUMN IF NOT EXISTS mileage INTEGER;
