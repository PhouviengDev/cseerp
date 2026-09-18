-- =============================================================
-- Migration: 002_enterprise_rbac_supabase.sql
-- Enterprise RBAC Tables & Policies for CS Energy ERP
-- Run this in your Supabase SQL Editor:
-- https://spb-hisa.cselao.la
-- =============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Ensure user_roles table exists with complete role enum support
CREATE TABLE IF NOT EXISTS public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL,
    email TEXT NOT NULL,
    username TEXT DEFAULT '',
    display_name TEXT DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Ensure username column exists if table was already created
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS username TEXT DEFAULT '';

-- Update constraint to support all 7 ERP roles
ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_role_check;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_role_check 
    CHECK (role IN ('admin', 'manager', 'asset', 'audit', 'accountant', 'it', 'user'));

-- 2. Ensure role_permissions table exists
CREATE TABLE IF NOT EXISTS public.role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role TEXT NOT NULL,
    menu_key TEXT NOT NULL,
    sub_menu_href TEXT,
    can_access BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(role, menu_key, sub_menu_href)
);

-- Update constraint on role_permissions
ALTER TABLE public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_role_check;
ALTER TABLE public.role_permissions ADD CONSTRAINT role_permissions_role_check 
    CHECK (role IN ('admin', 'manager', 'asset', 'audit', 'accountant', 'it', 'user'));

-- 3. Row Level Security configuration
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

-- Allow Service Role to have absolute access (bypasses RLS automatically in Supabase)
-- Allow authenticated users to read permissions
DROP POLICY IF EXISTS "allow_read_role_permissions" ON public.role_permissions;
CREATE POLICY "allow_read_role_permissions"
    ON public.role_permissions
    FOR SELECT
    TO authenticated
    USING (true);

-- Allow authenticated users to read their own role info
DROP POLICY IF EXISTS "allow_read_own_user_roles" ON public.user_roles;
CREATE POLICY "allow_read_own_user_roles"
    ON public.user_roles
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid() OR EXISTS (
        SELECT 1 FROM public.user_roles ur 
        WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
    ));

-- Allow Admins full write access
DROP POLICY IF EXISTS "allow_admin_write_user_roles" ON public.user_roles;
CREATE POLICY "allow_admin_write_user_roles"
    ON public.user_roles
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur 
            WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.user_roles ur 
            WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
        )
    );

DROP POLICY IF EXISTS "allow_admin_write_role_permissions" ON public.role_permissions;
CREATE POLICY "allow_admin_write_role_permissions"
    ON public.role_permissions
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur 
            WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.user_roles ur 
            WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
        )
    );
