-- =============================================================
-- RBAC Tables Migration
-- Run this in your Supabase SQL Editor
-- =============================================================

-- 1. user_roles: maps auth.users to an app role
CREATE TABLE IF NOT EXISTS user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL,
    email TEXT NOT NULL,
    display_name TEXT DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'manager', 'asset', 'audit', 'accountant', 'user', 'it')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. role_permissions: which menu/submenu paths a role can access
CREATE TABLE IF NOT EXISTS role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'asset', 'audit', 'accountant', 'user', 'it')),
    menu_key TEXT NOT NULL,
    sub_menu_href TEXT,
    can_access BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(role, menu_key, sub_menu_href)
);

-- =============================================================
-- Row Level Security
-- =============================================================

ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;

-- user_roles: Admin can do everything
CREATE POLICY "admin_full_access_user_roles"
    ON user_roles
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
        )
    );

-- user_roles: Non-admin can read own row only
CREATE POLICY "users_read_own_role"
    ON user_roles
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- role_permissions: Admin can do everything
CREATE POLICY "admin_full_access_role_permissions"
    ON role_permissions
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles ur
            WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
        )
    );

-- role_permissions: Non-admin can read permissions for their own role
CREATE POLICY "users_read_own_role_permissions"
    ON role_permissions
    FOR SELECT
    TO authenticated
    USING (
        role = (
            SELECT ur.role FROM user_roles ur
            WHERE ur.user_id = auth.uid()
            LIMIT 1
        )
    );

-- =============================================================
-- IMPORTANT: After running this migration, manually set yourself
-- as admin by running:
--
-- INSERT INTO user_roles (user_id, email, role)
-- VALUES (
--   '<YOUR_SUPABASE_AUTH_USER_ID>',
--   '<YOUR_EMAIL>',
--   'admin'
-- );
--
-- You can find your user_id in the Supabase Auth dashboard.
-- =============================================================
