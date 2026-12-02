-- ============================================================================
-- OPMS COMPLETE ONE-SHOT FIX
-- Run this ENTIRE file in Supabase SQL Editor → New query → Paste → Run
-- This fixes ALL RLS errors, creates all missing tables, and sets up your
-- admin account. Safe to run even if you already ran other scripts.
-- ============================================================================

-- ===== EXTENSIONS =====
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- STEP 1: DROP ALL OLD CONFLICTING POLICIES AND TRIGGERS
-- ============================================================================

-- Drop old trigger that referenced auth.users (caused "permission denied" error)
DROP TRIGGER IF EXISTS trg_create_profile ON auth.users;
DROP FUNCTION IF EXISTS public.create_profile_on_signup() CASCADE;

-- Drop ALL old profile policies (the ones that queried auth.users directly)
DROP POLICY IF EXISTS profile_self_read       ON public.profiles;
DROP POLICY IF EXISTS profile_self_update     ON public.profiles;
DROP POLICY IF EXISTS admin_read              ON public.profiles;
DROP POLICY IF EXISTS admin_insert            ON public.profiles;
DROP POLICY IF EXISTS admin_update            ON public.profiles;
DROP POLICY IF EXISTS admin_delete            ON public.profiles;

-- Drop current schema policies so we can recreate them cleanly
DROP POLICY IF EXISTS "profiles_select_own_or_admin"  ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_own_or_admin"  ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own_or_admin"  ON public.profiles;
DROP POLICY IF EXISTS "departments_select_authenticated" ON public.departments;
DROP POLICY IF EXISTS "departments_admin_all"          ON public.departments;
DROP POLICY IF EXISTS "employees_select_own_or_admin" ON public.employees;
DROP POLICY IF EXISTS "employees_admin_insert"         ON public.employees;
DROP POLICY IF EXISTS "employees_admin_update"         ON public.employees;
DROP POLICY IF EXISTS "employees_admin_delete"         ON public.employees;
DROP POLICY IF EXISTS "attendance_select_own_or_admin" ON public.attendance;
DROP POLICY IF EXISTS "attendance_admin_write"         ON public.attendance;
DROP POLICY IF EXISTS "leaves_select_own_or_admin"    ON public.leave_requests;
DROP POLICY IF EXISTS "leaves_insert_own_or_admin"    ON public.leave_requests;
DROP POLICY IF EXISTS "leaves_admin_update_delete"    ON public.leave_requests;
DROP POLICY IF EXISTS "leaves_admin_delete"           ON public.leave_requests;
DROP POLICY IF EXISTS "payroll_config_select_authenticated" ON public.payroll_configurations;
DROP POLICY IF EXISTS "payroll_config_admin_write"    ON public.payroll_configurations;
DROP POLICY IF EXISTS "payroll_records_select_own_or_admin" ON public.payroll_records;
DROP POLICY IF EXISTS "payroll_records_admin_write"   ON public.payroll_records;
DROP POLICY IF EXISTS "payments_select_own_or_admin"  ON public.payments;
DROP POLICY IF EXISTS "payments_admin_write"          ON public.payments;

-- ============================================================================
-- STEP 2: CREATE TABLES (all with IF NOT EXISTS - safe to re-run)
-- ============================================================================

-- Departments
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Employees
CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  department_id UUID REFERENCES public.departments(id) ON DELETE RESTRICT,
  designation TEXT NOT NULL DEFAULT 'Employee',
  joining_date DATE NOT NULL DEFAULT CURRENT_DATE,
  basic_salary NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (basic_salary >= 0),
  allowances NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  bank_name TEXT NOT NULL DEFAULT '',
  bank_account_number TEXT NOT NULL DEFAULT '',
  bank_ifsc TEXT NOT NULL DEFAULT '',
  employment_status TEXT NOT NULL DEFAULT 'Active'
    CHECK (employment_status IN ('Active','Inactive','On Leave','Terminated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Profiles (linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin','employee')),
  employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Attendance
CREATE TABLE IF NOT EXISTS public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Present','Absent','On Leave')),
  overtime_hours NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0 AND overtime_hours <= 24),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_attendance_employee_date UNIQUE (employee_id, date)
);

-- Leave Requests
CREATE TABLE IF NOT EXISTS public.leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL CHECK (leave_type IN ('Sick','Casual','Annual','Unpaid')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days INTEGER NOT NULL CHECK (total_days > 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  admin_comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_leave_dates CHECK (end_date >= start_date)
);

-- Payroll Configurations
CREATE TABLE IF NOT EXISTS public.payroll_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT NOT NULL DEFAULT 'OPMS Technologies Pvt. Ltd.',
  tax_percentage NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (tax_percentage >= 0 AND tax_percentage <= 100),
  pf_percentage NUMERIC(5,2) NOT NULL DEFAULT 12.00 CHECK (pf_percentage >= 0 AND pf_percentage <= 100),
  default_allowances NUMERIC(12,2) NOT NULL DEFAULT 3000.00 CHECK (default_allowances >= 0),
  other_deductions NUMERIC(12,2) NOT NULL DEFAULT 500.00 CHECK (other_deductions >= 0),
  overtime_rate NUMERIC(10,2) NOT NULL DEFAULT 350.00 CHECK (overtime_rate >= 0),
  working_days_per_month INTEGER NOT NULL DEFAULT 22 CHECK (working_days_per_month > 0 AND working_days_per_month <= 31),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Payroll Records
CREATE TABLE IF NOT EXISTS public.payroll_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  payroll_month TEXT NOT NULL CHECK (payroll_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  working_days INTEGER NOT NULL CHECK (working_days > 0),
  present_days INTEGER NOT NULL DEFAULT 0 CHECK (present_days >= 0),
  absent_days INTEGER NOT NULL DEFAULT 0 CHECK (absent_days >= 0),
  paid_leave_days INTEGER NOT NULL DEFAULT 0 CHECK (paid_leave_days >= 0),
  unpaid_leave_days INTEGER NOT NULL DEFAULT 0 CHECK (unpaid_leave_days >= 0),
  overtime_hours NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0),
  basic_salary NUMERIC(12,2) NOT NULL CHECK (basic_salary >= 0),
  allowances NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  overtime_pay NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (overtime_pay >= 0),
  gross_salary NUMERIC(12,2) NOT NULL CHECK (gross_salary >= 0),
  tax_deduction NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_deduction >= 0),
  pf_deduction NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (pf_deduction >= 0),
  other_deductions NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (other_deductions >= 0),
  unpaid_leave_deduction NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unpaid_leave_deduction >= 0),
  total_deductions NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_deductions >= 0),
  net_salary NUMERIC(12,2) NOT NULL CHECK (net_salary >= 0),
  status TEXT NOT NULL DEFAULT 'Processed' CHECK (status IN ('Processed','Approved','Paid')),
  processed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_payroll_employee_month UNIQUE (employee_id, payroll_month)
);

-- Payments
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_record_id UUID NOT NULL UNIQUE REFERENCES public.payroll_records(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  payroll_month TEXT NOT NULL CHECK (payroll_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  payment_method TEXT NOT NULL DEFAULT 'Bank Transfer',
  transaction_ref TEXT,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Paid','Failed')),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- STEP 3: INDEXES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_employees_department ON public.employees(department_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance(date);
CREATE INDEX IF NOT EXISTS idx_attendance_emp_date ON public.attendance(employee_id, date);
CREATE INDEX IF NOT EXISTS idx_leaves_status ON public.leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_leaves_employee ON public.leave_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_payroll_month ON public.payroll_records(payroll_month);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);

-- ============================================================================
-- STEP 4: HELPER FUNCTIONS
-- ============================================================================

-- Updated-at timestamp trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Triggers for updated_at
DROP TRIGGER IF EXISTS trg_employees_updated_at ON public.employees;
CREATE TRIGGER trg_employees_updated_at BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_attendance_updated_at ON public.attendance;
CREATE TRIGGER trg_attendance_updated_at BEFORE UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_leaves_updated_at ON public.leave_requests;
CREATE TRIGGER trg_leaves_updated_at BEFORE UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payroll_updated_at ON public.payroll_records;
CREATE TRIGGER trg_payroll_updated_at BEFORE UPDATE ON public.payroll_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payments_updated_at ON public.payments;
CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- KEY FUNCTION: is_admin()
-- Uses SECURITY DEFINER so it can read profiles without hitting RLS recursion.
-- Does NOT query auth.users (which caused "permission denied for table users").
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- ============================================================================
-- KEY FUNCTION: current_employee_id()
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_employee_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT employee_id FROM public.profiles WHERE id = auth.uid() LIMIT 1),
    (SELECT id FROM public.employees WHERE lower(email) = lower(coalesce(auth.jwt()->>'email','')) LIMIT 1)
  );
$$;

-- ============================================================================
-- KEY FUNCTION: handle_new_user()
-- Auto-creates profile when a new user signs up. Does NOT query auth.users.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  matched_emp_id UUID;
BEGIN
  SELECT id INTO matched_emp_id
  FROM public.employees
  WHERE lower(email) = lower(NEW.email)
  LIMIT 1;

  INSERT INTO public.profiles (id, full_name, email, role, employee_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)),
    NEW.email,
    'employee',
    matched_emp_id
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = EXCLUDED.email,
    employee_id = COALESCE(public.profiles.employee_id, EXCLUDED.employee_id);

  IF matched_emp_id IS NOT NULL THEN
    UPDATE public.employees SET user_id = NEW.id
    WHERE id = matched_emp_id AND user_id IS NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to link employee to profile when employee is added after user registered
CREATE OR REPLACE FUNCTION public.link_employee_to_profile()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  matched_profile_id UUID;
BEGIN
  SELECT id INTO matched_profile_id
  FROM public.profiles
  WHERE lower(email) = lower(NEW.email)
  LIMIT 1;

  IF matched_profile_id IS NOT NULL THEN
    IF NEW.user_id IS NULL THEN
      UPDATE public.employees SET user_id = matched_profile_id WHERE id = NEW.id;
    END IF;
    UPDATE public.profiles SET employee_id = NEW.id
    WHERE id = matched_profile_id AND employee_id IS NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_link_employee_profile ON public.employees;
CREATE TRIGGER trg_link_employee_profile
  AFTER INSERT ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.link_employee_to_profile();

-- Role escalation prevention
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Only administrators can change user roles.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_escalation();

-- ============================================================================
-- STEP 5: ENABLE RLS ON ALL TABLES
-- ============================================================================
ALTER TABLE public.departments         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_records     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments            ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- STEP 6: CREATE CORRECT RLS POLICIES
-- (is_admin() uses SECURITY DEFINER - no recursive RLS, no auth.users query)
-- ============================================================================

-- PROFILES
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "profiles_insert_own_or_admin" ON public.profiles
  FOR INSERT WITH CHECK (
    (auth.uid() = id AND role = 'employee') OR public.is_admin()
  );

CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- DEPARTMENTS — any authenticated user can read; only admin can write
CREATE POLICY "departments_select_authenticated" ON public.departments
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "departments_admin_all" ON public.departments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- EMPLOYEES — admin sees all; employees see own record
CREATE POLICY "employees_select_own_or_admin" ON public.employees
  FOR SELECT USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR id = public.current_employee_id()
    OR lower(email) = lower(coalesce(auth.jwt()->>'email',''))
  );

CREATE POLICY "employees_admin_insert" ON public.employees
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY "employees_admin_update" ON public.employees
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "employees_admin_delete" ON public.employees
  FOR DELETE USING (public.is_admin());

-- ATTENDANCE — admin sees all; employees see own records
CREATE POLICY "attendance_select_own_or_admin" ON public.attendance
  FOR SELECT USING (
    public.is_admin() OR employee_id = public.current_employee_id()
  );

CREATE POLICY "attendance_admin_write" ON public.attendance
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- LEAVE REQUESTS — admin sees all; employees see/submit own
CREATE POLICY "leaves_select_own_or_admin" ON public.leave_requests
  FOR SELECT USING (
    public.is_admin() OR employee_id = public.current_employee_id()
  );

CREATE POLICY "leaves_insert_own_or_admin" ON public.leave_requests
  FOR INSERT WITH CHECK (
    public.is_admin()
    OR (employee_id = public.current_employee_id() AND status = 'Pending')
  );

CREATE POLICY "leaves_admin_update" ON public.leave_requests
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "leaves_admin_delete" ON public.leave_requests
  FOR DELETE USING (public.is_admin());

-- PAYROLL CONFIGURATIONS — authenticated users read; admin writes
CREATE POLICY "payroll_config_select_authenticated" ON public.payroll_configurations
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "payroll_config_admin_write" ON public.payroll_configurations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- PAYROLL RECORDS — admin sees all; employees see own
CREATE POLICY "payroll_records_select_own_or_admin" ON public.payroll_records
  FOR SELECT USING (
    public.is_admin() OR employee_id = public.current_employee_id()
  );

CREATE POLICY "payroll_records_admin_write" ON public.payroll_records
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- PAYMENTS — admin sees all; employees see own
CREATE POLICY "payments_select_own_or_admin" ON public.payments
  FOR SELECT USING (
    public.is_admin() OR employee_id = public.current_employee_id()
  );

CREATE POLICY "payments_admin_write" ON public.payments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- STEP 7: CREATE YOUR ADMIN PROFILE
-- Creates a profile for your existing Supabase Auth account and sets role=admin.
-- ============================================================================
INSERT INTO public.profiles (id, full_name, email, role, employee_id)
SELECT
  id,
  COALESCE(raw_user_meta_data->>'full_name', split_part(email,'@',1)),
  email,
  'admin',
  NULL
FROM auth.users
WHERE email = 'sreejeta923@gmail.com'
ON CONFLICT (id) DO UPDATE
  SET role = 'admin',
      full_name = EXCLUDED.full_name,
      email = EXCLUDED.email;

-- ============================================================================
-- STEP 8: SEED DEFAULT PAYROLL CONFIGURATION (only if none exists)
-- ============================================================================
INSERT INTO public.payroll_configurations (
  company_name, tax_percentage, pf_percentage, default_allowances,
  other_deductions, overtime_rate, working_days_per_month
)
SELECT
  'OPMS Technologies Pvt. Ltd.', 10.00, 12.00, 3500.00, 500.00, 400.00, 22
WHERE NOT EXISTS (SELECT 1 FROM public.payroll_configurations LIMIT 1);

-- ============================================================================
-- STEP 9: SEED DEPARTMENTS (only if none exist)
-- ============================================================================
INSERT INTO public.departments (name, code, description)
SELECT name, code, description FROM (VALUES
  ('Engineering',      'ENG', 'Software engineering and infrastructure'),
  ('Human Resources',  'HR',  'People operations and payroll'),
  ('Finance',          'FIN', 'Accounting and compliance'),
  ('Marketing',        'MKT', 'Brand and growth'),
  ('Operations',       'OPS', 'Business operations')
) AS d(name, code, description)
WHERE NOT EXISTS (SELECT 1 FROM public.departments LIMIT 1)
ON CONFLICT (code) DO NOTHING;

-- ============================================================================
-- VERIFICATION: Show what was created
-- ============================================================================
SELECT 'profiles'              AS tbl, COUNT(*) FROM public.profiles UNION ALL
SELECT 'departments'           AS tbl, COUNT(*) FROM public.departments UNION ALL
SELECT 'employees'             AS tbl, COUNT(*) FROM public.employees UNION ALL
SELECT 'payroll_configurations' AS tbl, COUNT(*) FROM public.payroll_configurations;

-- ============================================================================
-- SUCCESS. Now go back to http://localhost:5174 and refresh.
-- Your account sreejeta923@gmail.com is now an Admin.
-- ============================================================================
