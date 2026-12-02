-- Migration: Create profiles table and related policies/triggers
-- This file can be run in the Supabase SQL editor.

-- Enable uuid generation if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -------------------------------------------------
-- 1️⃣  Create the `profiles` table (one‑to‑one with auth.users)
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin','employee')),
  employee_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------
-- 2️⃣  Keep `updated_at` in sync via a trigger
-- -------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -------------------------------------------------
-- 3️⃣  Row‑Level Security (RLS)
-- -------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Users can read / update *their own* profile
CREATE POLICY "profile_self_read"
  ON public.profiles FOR SELECT USING (auth.uid() = id);

CREATE POLICY "profile_self_update"
  ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Admins (role = 'admin') can read / write any profile
CREATE POLICY "admin_read"
  ON public.profiles FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM auth.users WHERE id = auth.uid() AND raw_app_meta_data ->> 'role' = 'admin'
    )
  );

-- Admins can insert profiles
CREATE POLICY "admin_insert"
ON public.profiles
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = auth.uid()
      AND raw_app_meta_data ->> 'role' = 'admin'
  )
);

-- Admins can update profiles
CREATE POLICY "admin_update"
ON public.profiles
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = auth.uid()
      AND raw_app_meta_data ->> 'role' = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = auth.uid()
      AND raw_app_meta_data ->> 'role' = 'admin'
  )
);

-- Admins can delete profiles
CREATE POLICY "admin_delete"
ON public.profiles
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = auth.uid()
      AND raw_app_meta_data ->> 'role' = 'admin'
  )
);

-- -------------------------------------------------
-- 4️⃣  Auto‑create a profile when a new auth user signs up
-- -------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_profile_on_signup()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data ->> 'role', 'employee'));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_create_profile ON auth.users;
CREATE TRIGGER trg_create_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_profile_on_signup();

-- -------------------------------------------------
-- 5️⃣  Grant RLS policies to the public role (required for client access)
-- -------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO anon, authenticated;

-- End of migration
