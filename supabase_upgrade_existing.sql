-- OPMS compatibility upgrade for the earlier simplified employees/profiles tables.
-- Run this BEFORE supabase_schema.sql in Supabase SQL Editor.
-- This keeps existing rows and adds the columns the current OPMS code expects.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure the basic employee table exists, then expand it safely.
CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT,
  email TEXT UNIQUE,
  department TEXT,
  position TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS employee_code TEXT;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '';
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE RESTRICT;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS designation TEXT;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS joining_date DATE DEFAULT CURRENT_DATE;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS basic_salary NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS allowances NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS bank_name TEXT DEFAULT '';
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS bank_account_number TEXT DEFAULT '';
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS bank_ifsc TEXT DEFAULT '';
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS employment_status TEXT DEFAULT 'Active';
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Carry forward names and job titles from the earlier schema, when those columns exist.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='employees' AND column_name='full_name') THEN
    EXECUTE 'UPDATE public.employees SET name = COALESCE(name, full_name)';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='employees' AND column_name='position') THEN
    EXECUTE 'UPDATE public.employees SET designation = COALESCE(designation, position)';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='employees' AND column_name='department') THEN
    EXECUTE 'INSERT INTO public.departments(name, code) SELECT DISTINCT trim(department), upper(''D'' || substr(md5(trim(department)), 1, 7)) FROM public.employees WHERE department IS NOT NULL AND trim(department) <> '''' ON CONFLICT (name) DO NOTHING';
    EXECUTE 'UPDATE public.employees e SET department_id=d.id FROM public.departments d WHERE e.department_id IS NULL AND lower(trim(e.department))=lower(d.name)';
  END IF;
END $$;

UPDATE public.employees SET name = COALESCE(name, 'Employee');
UPDATE public.employees SET designation = COALESCE(designation, 'Employee');
UPDATE public.employees SET email = COALESCE(NULLIF(trim(email), ''), 'employee-' || left(id::text, 8) || '@example.invalid');
WITH numbered AS (SELECT id, row_number() OVER (ORDER BY created_at, id) AS rn FROM public.employees WHERE employee_code IS NULL) UPDATE public.employees e SET employee_code = 'EMP-' || lpad(numbered.rn::text, 4, '0') FROM numbered WHERE e.id = numbered.id;

ALTER TABLE public.employees ALTER COLUMN name SET NOT NULL;
ALTER TABLE public.employees ALTER COLUMN email SET NOT NULL;
ALTER TABLE public.employees ALTER COLUMN employee_code SET NOT NULL;
ALTER TABLE public.employees ALTER COLUMN phone SET DEFAULT '';
ALTER TABLE public.employees ALTER COLUMN designation SET NOT NULL;
ALTER TABLE public.employees ALTER COLUMN joining_date SET DEFAULT CURRENT_DATE;
ALTER TABLE public.employees ALTER COLUMN basic_salary SET DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_employees_employee_code_unique ON public.employees(employee_code);

-- Keep the profiles table compatible with the app and the employee foreign key.
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'employee',
  employee_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS employee_id UUID;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='profiles_employee_id_fkey') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_employee_id_fkey
      FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Remove the older signup trigger/policies that can conflict with the current schema.
DROP TRIGGER IF EXISTS trg_create_profile ON auth.users;
DROP FUNCTION IF EXISTS public.create_profile_on_signup();
DROP POLICY IF EXISTS profile_self_read ON public.profiles;
DROP POLICY IF EXISTS profile_self_update ON public.profiles;
DROP POLICY IF EXISTS admin_read ON public.profiles;
DROP POLICY IF EXISTS admin_insert ON public.profiles;
DROP POLICY IF EXISTS admin_update ON public.profiles;
DROP POLICY IF EXISTS admin_delete ON public.profiles;

-- Next, run supabase_schema.sql to create the remaining OPMS tables, policies,
-- functions, triggers, and demo seed data.
