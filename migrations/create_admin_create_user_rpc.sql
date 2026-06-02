-- =============================================================
-- Admin Create User RPC Function
-- Run this in your Supabase SQL Editor to allow Admins to
-- create users directly from the settings panel.
-- =============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION admin_create_user(
  new_email TEXT,
  new_password TEXT,
  new_role TEXT,
  new_display_name TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER -- Runs with postgres permissions to insert into auth.users/auth.identities
SET search_path = public, extensions
AS $$
DECLARE
  new_user_id UUID := gen_random_uuid();
BEGIN
  -- 1. Security Check: Only admins are allowed to run this function
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Access Denied: Only administrators can create users.';
  END IF;

  -- 2. Validate email uniqueness in auth.users
  IF EXISTS (
    SELECT 1 FROM auth.users WHERE email = new_email
  ) THEN
    RAISE EXCEPTION 'User with this email already exists.';
  END IF;

  -- 3. Insert into auth.users
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    recovery_sent_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    new_user_id,
    'authenticated',
    'authenticated',
    new_email,
    crypt(new_password, gen_salt('bf')),
    now(), -- Auto-confirms email so user can sign in immediately
    null,
    null,
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    jsonb_build_object('display_name', new_display_name),
    now(),
    now(),
    '',
    '',
    '',
    ''
  );

  -- 4. Insert into auth.identities
  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    new_user_id,
    jsonb_build_object('sub', new_user_id, 'email', new_email),
    'email',
    new_user_id::text,
    null,
    now(),
    now()
  );

  -- 5. Insert into public.user_roles
  INSERT INTO public.user_roles (
    user_id,
    email,
    display_name,
    role,
    is_active
  ) VALUES (
    new_user_id,
    new_email,
    new_display_name,
    new_role,
    true
  );
END;
$$;
