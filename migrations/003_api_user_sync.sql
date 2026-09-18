-- =============================================================
-- Migration: 003_api_user_sync.sql
-- Synchronize full API user profile fields to user_roles table in Supabase
-- Run this in your Supabase SQL Editor: https://spb-hisa.cselao.la
-- =============================================================

-- 1. Add extended columns to user_roles table to preserve full external API profiles
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '';
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS department TEXT DEFAULT '';
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS position TEXT DEFAULT '';
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS branch TEXT DEFAULT '';
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS emp_id TEXT DEFAULT '';
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS raw_data JSONB DEFAULT '{}'::jsonb;

-- 2. Add helpful comments
COMMENT ON TABLE public.user_roles IS 'Enterprise RBAC and profile records synchronized from external SSO API and Supabase Auth';
COMMENT ON COLUMN public.user_roles.raw_data IS 'Complete payload from external user authentication API';
