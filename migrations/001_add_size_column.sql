--This script adds a size column to your asset_parts table.

ALTER TABLE asset_parts
ADD COLUMN size TEXT;
