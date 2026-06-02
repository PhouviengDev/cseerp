-- =========================================================================
-- SQL Migration: Add 'it' Role to Database Check Constraints
-- Run this in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- =========================================================================

-- 1. Update check constraint on user_roles table
ALTER TABLE user_roles DROP CONSTRAINT IF EXISTS user_roles_role_check;
ALTER TABLE user_roles ADD CONSTRAINT user_roles_role_check 
    CHECK (role IN ('admin', 'manager', 'asset', 'audit', 'accountant', 'user', 'it'));

-- 2. Update check constraint on role_permissions table
ALTER TABLE role_permissions DROP CONSTRAINT IF EXISTS role_permissions_role_check;
ALTER TABLE role_permissions ADD CONSTRAINT role_permissions_role_check 
    CHECK (role IN ('admin', 'manager', 'asset', 'audit', 'accountant', 'user', 'it'));

-- 3. Confirm success
SELECT DISTINCT role FROM user_roles;
