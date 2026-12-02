-- ============================================================================
-- Online Payroll Management System (OPMS) - Complete Supabase Schema & Seed
-- ============================================================================
-- Instructions:
-- 1. Open your Supabase Project -> SQL Editor -> New Query.
-- 2. Paste this entire file and click "Run".
-- 3. After creating your demo Admin account in Authentication -> Users (or via
--    the Register page), promote that user to Admin with:
--      UPDATE public.profiles SET role = 'admin' WHERE email = 'admin@opms.com';
-- ============================================================================

-- Enable UUID generation helper
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLES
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
  phone TEXT NOT NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE RESTRICT,
  designation TEXT NOT NULL,
  joining_date DATE NOT NULL,
  basic_salary NUMERIC(12, 2) NOT NULL CHECK (basic_salary >= 0),
  allowances NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  bank_name TEXT NOT NULL DEFAULT '',
  bank_account_number TEXT NOT NULL DEFAULT '',
  bank_ifsc TEXT NOT NULL DEFAULT '',
  employment_status TEXT NOT NULL DEFAULT 'Active'
    CHECK (employment_status IN ('Active', 'Inactive', 'On Leave', 'Terminated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User Profiles (linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin', 'employee')),
  employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Attendance
CREATE TABLE IF NOT EXISTS public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Present', 'Absent', 'On Leave')),
  overtime_hours NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0 AND overtime_hours <= 24),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_attendance_employee_date UNIQUE (employee_id, date)
);

-- Leave Requests
CREATE TABLE IF NOT EXISTS public.leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL CHECK (leave_type IN ('Sick', 'Casual', 'Annual', 'Unpaid')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days INTEGER NOT NULL CHECK (total_days > 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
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
  tax_percentage NUMERIC(5, 2) NOT NULL DEFAULT 10.00 CHECK (tax_percentage >= 0 AND tax_percentage <= 100),
  pf_percentage NUMERIC(5, 2) NOT NULL DEFAULT 12.00 CHECK (pf_percentage >= 0 AND pf_percentage <= 100),
  default_allowances NUMERIC(12, 2) NOT NULL DEFAULT 3000.00 CHECK (default_allowances >= 0),
  other_deductions NUMERIC(12, 2) NOT NULL DEFAULT 500.00 CHECK (other_deductions >= 0),
  overtime_rate NUMERIC(10, 2) NOT NULL DEFAULT 350.00 CHECK (overtime_rate >= 0),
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
  overtime_hours NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0),
  basic_salary NUMERIC(12, 2) NOT NULL CHECK (basic_salary >= 0),
  allowances NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  overtime_pay NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (overtime_pay >= 0),
  gross_salary NUMERIC(12, 2) NOT NULL CHECK (gross_salary >= 0),
  tax_deduction NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_deduction >= 0),
  pf_deduction NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (pf_deduction >= 0),
  other_deductions NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (other_deductions >= 0),
  unpaid_leave_deduction NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (unpaid_leave_deduction >= 0),
  total_deductions NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_deductions >= 0),
  net_salary NUMERIC(12, 2) NOT NULL CHECK (net_salary >= 0),
  status TEXT NOT NULL DEFAULT 'Processed' CHECK (status IN ('Processed', 'Approved', 'Paid')),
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
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  payment_method TEXT NOT NULL DEFAULT 'Bank Transfer',
  transaction_ref TEXT,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Paid', 'Failed')),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_employees_department ON public.employees(department_id);
CREATE INDEX IF NOT EXISTS idx_employees_email ON public.employees(lower(email));
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance(date);
CREATE INDEX IF NOT EXISTS idx_attendance_emp_date ON public.attendance(employee_id, date);
CREATE INDEX IF NOT EXISTS idx_leaves_status ON public.leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_leaves_employee ON public.leave_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_payroll_month ON public.payroll_records(payroll_month);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);

-- ============================================================================
-- 2. HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

-- Updated-at timestamp helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_employees_updated_at ON public.employees;
CREATE TRIGGER trg_employees_updated_at
  BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_attendance_updated_at ON public.attendance;
CREATE TRIGGER trg_attendance_updated_at
  BEFORE UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_leaves_updated_at ON public.leave_requests;
CREATE TRIGGER trg_leaves_updated_at
  BEFORE UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payroll_updated_at ON public.payroll_records;
CREATE TRIGGER trg_payroll_updated_at
  BEFORE UPDATE ON public.payroll_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payments_updated_at ON public.payments;
CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Check if current authenticated user is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Get current authenticated user's linked employee_id
CREATE OR REPLACE FUNCTION public.current_employee_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT employee_id FROM public.profiles WHERE id = auth.uid() LIMIT 1),
    (SELECT id FROM public.employees WHERE user_id = auth.uid() LIMIT 1),
    (SELECT id FROM public.employees WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) LIMIT 1)
  );
$$;

-- Prevent non-admin users from self-escalating their role in profiles
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

-- Automatically create profile & link matching employee record on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    'employee',
    matched_emp_id
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      employee_id = COALESCE(public.profiles.employee_id, EXCLUDED.employee_id);

  IF matched_emp_id IS NOT NULL THEN
    UPDATE public.employees
    SET user_id = NEW.id
    WHERE id = matched_emp_id AND user_id IS NULL;
  END IF;

  RETURN NEW;
END;
$$;

-- Remove the earlier simplified signup trigger if this project was upgraded.
DROP TRIGGER IF EXISTS trg_create_profile ON auth.users;
DROP FUNCTION IF EXISTS public.create_profile_on_signup();

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Link profile automatically if an employee record is created after user registration
CREATE OR REPLACE FUNCTION public.link_employee_to_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
    UPDATE public.profiles
    SET employee_id = NEW.id
    WHERE id = matched_profile_id AND employee_id IS NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_link_employee_profile ON public.employees;
CREATE TRIGGER trg_link_employee_profile
  AFTER INSERT ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.link_employee_to_profile();

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Remove legacy profile policies from the earlier migration.
DROP POLICY IF EXISTS profile_self_read ON public.profiles;
DROP POLICY IF EXISTS profile_self_update ON public.profiles;
DROP POLICY IF EXISTS admin_read ON public.profiles;
DROP POLICY IF EXISTS admin_insert ON public.profiles;
DROP POLICY IF EXISTS admin_update ON public.profiles;
DROP POLICY IF EXISTS admin_delete ON public.profiles;

-- Profiles policies
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "profiles_insert_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_insert_own_or_admin" ON public.profiles
  FOR INSERT WITH CHECK (
    (auth.uid() = id AND role = 'employee')
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- Departments policies
DROP POLICY IF EXISTS "departments_select_authenticated" ON public.departments;
CREATE POLICY "departments_select_authenticated" ON public.departments
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "departments_admin_all" ON public.departments;
CREATE POLICY "departments_admin_all" ON public.departments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Employees policies
DROP POLICY IF EXISTS "employees_select_own_or_admin" ON public.employees;
CREATE POLICY "employees_select_own_or_admin" ON public.employees
  FOR SELECT USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR id = public.current_employee_id()
    OR lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

DROP POLICY IF EXISTS "employees_admin_insert" ON public.employees;
CREATE POLICY "employees_admin_insert" ON public.employees
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "employees_admin_update" ON public.employees;
CREATE POLICY "employees_admin_update" ON public.employees
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "employees_admin_delete" ON public.employees;
CREATE POLICY "employees_admin_delete" ON public.employees
  FOR DELETE USING (public.is_admin());

-- Attendance policies
DROP POLICY IF EXISTS "attendance_select_own_or_admin" ON public.attendance;
CREATE POLICY "attendance_select_own_or_admin" ON public.attendance
  FOR SELECT USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
  );

DROP POLICY IF EXISTS "attendance_admin_write" ON public.attendance;
CREATE POLICY "attendance_admin_write" ON public.attendance
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Leave Requests policies
DROP POLICY IF EXISTS "leaves_select_own_or_admin" ON public.leave_requests;
CREATE POLICY "leaves_select_own_or_admin" ON public.leave_requests
  FOR SELECT USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
  );

DROP POLICY IF EXISTS "leaves_insert_own_or_admin" ON public.leave_requests;
CREATE POLICY "leaves_insert_own_or_admin" ON public.leave_requests
  FOR INSERT WITH CHECK (
    public.is_admin()
    OR (employee_id = public.current_employee_id() AND status = 'Pending')
  );

DROP POLICY IF EXISTS "leaves_admin_update_delete" ON public.leave_requests;
CREATE POLICY "leaves_admin_update_delete" ON public.leave_requests
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "leaves_admin_delete" ON public.leave_requests;
CREATE POLICY "leaves_admin_delete" ON public.leave_requests
  FOR DELETE USING (public.is_admin());

-- Payroll Configurations policies
DROP POLICY IF EXISTS "payroll_config_select_authenticated" ON public.payroll_configurations;
CREATE POLICY "payroll_config_select_authenticated" ON public.payroll_configurations
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "payroll_config_admin_write" ON public.payroll_configurations;
CREATE POLICY "payroll_config_admin_write" ON public.payroll_configurations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Payroll Records policies
DROP POLICY IF EXISTS "payroll_records_select_own_or_admin" ON public.payroll_records;
CREATE POLICY "payroll_records_select_own_or_admin" ON public.payroll_records
  FOR SELECT USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
  );

DROP POLICY IF EXISTS "payroll_records_admin_write" ON public.payroll_records;
CREATE POLICY "payroll_records_admin_write" ON public.payroll_records
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Payments policies
DROP POLICY IF EXISTS "payments_select_own_or_admin" ON public.payments;
CREATE POLICY "payments_select_own_or_admin" ON public.payments
  FOR SELECT USING (
    public.is_admin()
    OR employee_id = public.current_employee_id()
  );

DROP POLICY IF EXISTS "payments_admin_write" ON public.payments;
CREATE POLICY "payments_admin_write" ON public.payments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- 4. SEED DATA (Realistic Initial Data for OPMS Demonstration)
-- ============================================================================

-- Departments
INSERT INTO public.departments (id, name, code, description) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Engineering', 'ENG', 'Software engineering and infrastructure'),
  ('11111111-1111-1111-1111-111111111102', 'Human Resources', 'HR', 'People operations, talent acquisition, and payroll'),
  ('11111111-1111-1111-1111-111111111103', 'Finance', 'FIN', 'Accounting, compliance, and budgeting'),
  ('11111111-1111-1111-1111-111111111104', 'Marketing', 'MKT', 'Brand, growth, and communications'),
  ('11111111-1111-1111-1111-111111111105', 'Operations', 'OPS', 'Business operations and customer support')
ON CONFLICT (code) DO NOTHING;

-- Default Payroll Configuration
INSERT INTO public.payroll_configurations (
  id, company_name, tax_percentage, pf_percentage, default_allowances, other_deductions, overtime_rate, working_days_per_month
) VALUES (
  '22222222-2222-2222-2222-222222222201',
  'OPMS Technologies Pvt. Ltd.',
  10.00,
  12.00,
  3500.00,
  500.00,
  400.00,
  22
)
ON CONFLICT (id) DO NOTHING;

-- Sample Employees (Note: employee@opms.com is pre-configured to auto-link with the demo employee account)
INSERT INTO public.employees (
  id, employee_code, name, email, phone, department_id, designation, joining_date,
  basic_salary, allowances, bank_name, bank_account_number, bank_ifsc, employment_status
) VALUES
  (
    '33333333-3333-3333-3333-333333333301', 'EMP-1001', 'Aarav Mehta', 'aarav.mehta@opms.com', '+91 98765 43210',
    '11111111-1111-1111-1111-111111111101', 'Senior Software Engineer', '2023-03-15',
    75000.00, 8000.00, 'HDFC Bank', '50100482910451', 'HDFC0001204', 'Active'
  ),
  (
    '33333333-3333-3333-3333-333333333302', 'EMP-1002', 'Priya Sharma', 'employee@opms.com', '+91 98231 11209',
    '11111111-1111-1111-1111-111111111101', 'Full-Stack Developer', '2024-01-10',
    62000.00, 6000.00, 'ICICI Bank', '004901528371', 'ICIC0000049', 'Active'
  ),
  (
    '33333333-3333-3333-3333-333333333303', 'EMP-1003', 'Rohan Kapoor', 'rohan.kapoor@opms.com', '+91 99104 77812',
    '11111111-1111-1111-1111-111111111102', 'HR Specialist', '2023-07-01',
    48000.00, 4500.00, 'State Bank of India', '30918472615', 'SBIN0004120', 'Active'
  ),
  (
    '33333333-3333-3333-3333-333333333304', 'EMP-1004', 'Neha Verma', 'neha.verma@opms.com', '+91 97654 22890',
    '11111111-1111-1111-1111-111111111103', 'Financial Analyst', '2022-11-20',
    58000.00, 5500.00, 'Axis Bank', '918010034829101', 'UTIB0000312', 'Active'
  ),
  (
    '33333333-3333-3333-3333-333333333305', 'EMP-1005', 'Kabir Nair', 'kabir.nair@opms.com', '+91 98112 66403',
    '11111111-1111-1111-1111-111111111104', 'Growth Marketing Lead', '2024-04-05',
    52000.00, 5000.00, 'Kotak Mahindra Bank', '7412985012', 'KKBK0000642', 'Active'
  ),
  (
    '33333333-3333-3333-3333-333333333306', 'EMP-1006', 'Ananya Iyer', 'ananya.iyer@opms.com', '+91 99450 88211',
    '11111111-1111-1111-1111-111111111105', 'Operations Coordinator', '2024-06-18',
    42000.00, 4000.00, 'HDFC Bank', '50100991244510', 'HDFC0000511', 'Active'
  )
ON CONFLICT (employee_code) DO NOTHING;

-- Sample Attendance (Last 5 days relative to today for realistic dashboard overview)
INSERT INTO public.attendance (employee_id, date, status, overtime_hours, notes) VALUES
  ('33333333-3333-3333-3333-333333333301', CURRENT_DATE - 4, 'Present', 2.0, 'Release deployment'),
  ('33333333-3333-3333-3333-333333333302', CURRENT_DATE - 4, 'Present', 1.5, 'API integration'),
  ('33333333-3333-3333-3333-333333333303', CURRENT_DATE - 4, 'Present', 0, NULL),
  ('33333333-3333-3333-3333-333333333304', CURRENT_DATE - 4, 'Present', 0, NULL),
  ('33333333-3333-3333-3333-333333333305', CURRENT_DATE - 4, 'On Leave', 0, 'Approved casual leave'),
  ('33333333-3333-3333-3333-333333333306', CURRENT_DATE - 4, 'Present', 1.0, NULL),

  ('33333333-3333-3333-3333-333333333301', CURRENT_DATE - 3, 'Present', 1.0, NULL),
  ('33333333-3333-3333-3333-333333333302', CURRENT_DATE - 3, 'Present', 2.0, 'Sprint tasks'),
  ('33333333-3333-3333-3333-333333333303', CURRENT_DATE - 3, 'Present', 0, NULL),
  ('33333333-3333-3333-3333-333333333304', CURRENT_DATE - 3, 'Absent', 0, 'Unplanned absence'),
  ('33333333-3333-3333-3333-333333333305', CURRENT_DATE - 3, 'Present', 0, NULL),
  ('33333333-3333-3333-3333-333333333306', CURRENT_DATE - 3, 'Present', 0, NULL),

  ('33333333-3333-3333-3333-333333333301', CURRENT_DATE - 2, 'Present', 0, NULL),
  ('33333333-3333-3333-3333-333333333302', CURRENT_DATE - 2, 'Present', 0, NULL),
  ('33333333-3333-3333-3333-333333333303', CURRENT_DATE - 2, 'On Leave', 0, 'Sick leave'),
  ('33333333-3333-3333-3333-333333333304', CURRENT_DATE - 2, 'Present', 1.5, 'Audit prep'),
  ('33333333-3333-3333-3333-333333333305', CURRENT_DATE - 2, 'Present', 0, NULL),
  ('33333333-3333-3333-3333-333333333306', CURRENT_DATE - 2, 'Present', 0, NULL),

  ('33333333-3333-3333-3333-333333333301', CURRENT_DATE - 1, 'Present', 1.5, NULL),
  ('33333333-3333-3333-3333-333333333302', CURRENT_DATE - 1, 'Present', 0, NULL),
  ('33333333-3333-3333-3333-333333333303', CURRENT_DATE - 1, 'Present', 0, NULL),
  ('33333333-3333-3333-3333-333333333304', CURRENT_DATE - 1, 'Present', 0, NULL),
  ('33333333-3333-3333-3333-333333333305', CURRENT_DATE - 1, 'Present', 2.0, 'Campaign launch'),
  ('33333333-3333-3333-3333-333333333306', CURRENT_DATE - 1, 'Absent', 0, NULL)
ON CONFLICT (employee_id, date) DO NOTHING;

-- Sample Leave Requests
INSERT INTO public.leave_requests (
  id, employee_id, leave_type, start_date, end_date, total_days, reason, status, admin_comment
) VALUES
  (
    '44444444-4444-4444-4444-444444444401', '33333333-3333-3333-3333-333333333302',
    'Casual', CURRENT_DATE + 3, CURRENT_DATE + 4, 2, 'Family function out of town', 'Pending', NULL
  ),
  (
    '44444444-4444-4444-4444-444444444402', '33333333-3333-3333-3333-333333333305',
    'Annual', CURRENT_DATE + 7, CURRENT_DATE + 9, 3, 'Planned family vacation', 'Pending', NULL
  ),
  (
    '44444444-4444-4444-4444-444444444403', '33333333-3333-3333-3333-333333333303',
    'Sick', CURRENT_DATE - 2, CURRENT_DATE - 2, 1, 'Seasonal fever and rest', 'Approved', 'Approved by HR'
  ),
  (
    '44444444-4444-4444-4444-444444444404', '33333333-3333-3333-3333-333333333306',
    'Unpaid', CURRENT_DATE - 10, CURRENT_DATE - 10, 1, 'Personal errand', 'Approved', 'Approved as unpaid leave'
  )
ON CONFLICT (id) DO NOTHING;

-- Sample Historical Payroll Records (Previous 2 Months so charts and payslips are populated)
INSERT INTO public.payroll_records (
  id, employee_id, payroll_month, working_days, present_days, absent_days, paid_leave_days, unpaid_leave_days,
  overtime_hours, basic_salary, allowances, overtime_pay, gross_salary,
  tax_deduction, pf_deduction, other_deductions, unpaid_leave_deduction, total_deductions, net_salary, status
) VALUES
  (
    '55555555-5555-5555-5555-555555555501', '33333333-3333-3333-3333-333333333301',
    to_char(CURRENT_DATE - INTERVAL '2 months', 'YYYY-MM'),
    22, 22, 0, 0, 0, 4.0, 75000, 8000, 1600, 84600, 8460, 9000, 500, 0, 17960, 66640, 'Paid'
  ),
  (
    '55555555-5555-5555-5555-555555555502', '33333333-3333-3333-3333-333333333302',
    to_char(CURRENT_DATE - INTERVAL '2 months', 'YYYY-MM'),
    22, 21, 0, 1, 0, 3.0, 62000, 6000, 1200, 69200, 6920, 7440, 500, 0, 14860, 54340, 'Paid'
  ),
  (
    '55555555-5555-5555-5555-555555555503', '33333333-3333-3333-3333-333333333301',
    to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    22, 22, 0, 0, 0, 5.0, 75000, 8000, 2000, 85000, 8500, 9000, 500, 0, 18000, 67000, 'Paid'
  ),
  (
    '55555555-5555-5555-5555-555555555504', '33333333-3333-3333-3333-333333333302',
    to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    22, 22, 0, 0, 0, 2.5, 62000, 6000, 1000, 69000, 6900, 7440, 500, 0, 14840, 54160, 'Paid'
  ),
  (
    '55555555-5555-5555-5555-555555555505', '33333333-3333-3333-3333-333333333303',
    to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    22, 21, 0, 1, 0, 0, 48000, 4500, 0, 52500, 5250, 5760, 500, 0, 11510, 40990, 'Paid'
  ),
  (
    '55555555-5555-5555-5555-555555555506', '33333333-3333-3333-3333-333333333304',
    to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    22, 21, 1, 0, 0, 1.5, 58000, 5500, 600, 64100, 6410, 6960, 500, 2636.36, 16506.36, 47593.64, 'Processed'
  ),
  (
    '55555555-5555-5555-5555-555555555507', '33333333-3333-3333-3333-333333333305',
    to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    22, 22, 0, 0, 0, 2.0, 52000, 5000, 800, 57800, 5780, 6240, 500, 0, 12520, 45280, 'Paid'
  ),
  (
    '55555555-5555-5555-5555-555555555508', '33333333-3333-3333-3333-333333333306',
    to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    22, 21, 0, 0, 1, 1.0, 42000, 4000, 400, 46400, 4640, 5040, 500, 1909.09, 12089.09, 34310.91, 'Processed'
  )
ON CONFLICT (employee_id, payroll_month) DO NOTHING;

-- Sample Payments linked to Payroll Records
INSERT INTO public.payments (
  id, payroll_record_id, employee_id, payroll_month, amount, payment_method, transaction_ref, status, paid_at, notes
) VALUES
  (
    '66666666-6666-6666-6666-666666666601', '55555555-5555-5555-5555-555555555501',
    '33333333-3333-3333-3333-333333333301', to_char(CURRENT_DATE - INTERVAL '2 months', 'YYYY-MM'),
    66640.00, 'Bank Transfer', 'TXN-OPMS-2001', 'Paid', NOW() - INTERVAL '32 days', 'Monthly salary transfer'
  ),
  (
    '66666666-6666-6666-6666-666666666602', '55555555-5555-5555-5555-555555555502',
    '33333333-3333-3333-3333-333333333302', to_char(CURRENT_DATE - INTERVAL '2 months', 'YYYY-MM'),
    54340.00, 'Bank Transfer', 'TXN-OPMS-2002', 'Paid', NOW() - INTERVAL '32 days', 'Monthly salary transfer'
  ),
  (
    '66666666-6666-6666-6666-666666666603', '55555555-5555-5555-5555-555555555503',
    '33333333-3333-3333-3333-333333333301', to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    67000.00, 'Bank Transfer', 'TXN-OPMS-3001', 'Paid', NOW() - INTERVAL '3 days', 'Monthly salary transfer'
  ),
  (
    '66666666-6666-6666-6666-666666666604', '55555555-5555-5555-5555-555555555504',
    '33333333-3333-3333-3333-333333333302', to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    54160.00, 'Bank Transfer', 'TXN-OPMS-3002', 'Paid', NOW() - INTERVAL '3 days', 'Monthly salary transfer'
  ),
  (
    '66666666-6666-6666-6666-666666666605', '55555555-5555-5555-5555-555555555505',
    '33333333-3333-3333-3333-333333333303', to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    40990.00, 'Bank Transfer', 'TXN-OPMS-3003', 'Paid', NOW() - INTERVAL '3 days', 'Monthly salary transfer'
  ),
  (
    '66666666-6666-6666-6666-666666666606', '55555555-5555-5555-5555-555555555506',
    '33333333-3333-3333-3333-333333333304', to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    47593.64, 'Bank Transfer', NULL, 'Pending', NULL, 'Awaiting admin payment approval'
  ),
  (
    '66666666-6666-6666-6666-666666666607', '55555555-5555-5555-5555-555555555507',
    '33333333-3333-3333-3333-333333333305', to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    45280.00, 'Bank Transfer', 'TXN-OPMS-3005', 'Paid', NOW() - INTERVAL '2 days', 'Monthly salary transfer'
  ),
  (
    '66666666-6666-6666-6666-666666666608', '55555555-5555-5555-5555-555555555508',
    '33333333-3333-3333-3333-333333333306', to_char(CURRENT_DATE - INTERVAL '1 month', 'YYYY-MM'),
    34310.91, 'Bank Transfer', NULL, 'Pending', NULL, 'Awaiting admin payment approval'
  )
ON CONFLICT (payroll_record_id) DO NOTHING;

-- ============================================================================
-- AFTER CREATING YOUR ADMIN USER IN SUPABASE AUTH, RUN THIS TO PROMOTE TO ADMIN:
-- UPDATE public.profiles SET role = 'admin' WHERE email = 'admin@opms.com';
-- ============================================================================
