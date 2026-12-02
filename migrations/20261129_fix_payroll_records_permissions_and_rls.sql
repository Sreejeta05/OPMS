-- ============================================================================
-- Migration: 20261129_fix_payroll_records_permissions_and_rls.sql
-- Purpose:
--   1. Grant required schema, function, and table-level privileges to
--      `authenticated` and `service_role` (fixing SQLSTATE 42501:
--      "permission denied for table payroll_records" and related OPMS tables).
--   2. Revoke `anon` table privileges on sensitive HR/payroll tables.
--   3. Keep RLS enabled on all OPMS tables and replace any duplicate or
--      conflicting policies with a single clean, non-overlapping policy set.
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 1. Ensure schema usage
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- 2. Ensure helper functions exist with SECURITY DEFINER (no auth.users queries)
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
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_employee_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT employee_id FROM public.profiles WHERE id = auth.uid() LIMIT 1),
    (SELECT id FROM public.employees WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) LIMIT 1)
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_employee_id() TO authenticated, service_role;

-- 3. Revoke anonymous access from sensitive tables (RLS also blocks anon,
--    and revoking table privileges provides defense-in-depth)
REVOKE ALL ON TABLE public.profiles               FROM anon;
REVOKE ALL ON TABLE public.departments            FROM anon;
REVOKE ALL ON TABLE public.employees              FROM anon;
REVOKE ALL ON TABLE public.attendance             FROM anon;
REVOKE ALL ON TABLE public.leave_requests         FROM anon;
REVOKE ALL ON TABLE public.payroll_configurations FROM anon;
REVOKE ALL ON TABLE public.payroll_records        FROM anon;
REVOKE ALL ON TABLE public.payments               FROM anon;

-- 4. Grant table privileges to authenticated users (subject to RLS) and service_role
GRANT SELECT, INSERT, UPDATE         ON TABLE public.profiles               TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.departments            TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.employees              TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.attendance             TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.leave_requests         TO authenticated;
GRANT SELECT, INSERT, UPDATE         ON TABLE public.payroll_configurations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.payroll_records        TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.payments               TO authenticated;

GRANT ALL ON TABLE public.profiles               TO service_role;
GRANT ALL ON TABLE public.departments            TO service_role;
GRANT ALL ON TABLE public.employees              TO service_role;
GRANT ALL ON TABLE public.attendance             TO service_role;
GRANT ALL ON TABLE public.leave_requests         TO service_role;
GRANT ALL ON TABLE public.payroll_configurations TO service_role;
GRANT ALL ON TABLE public.payroll_records        TO service_role;
GRANT ALL ON TABLE public.payments               TO service_role;

-- 5. Ensure RLS is enabled on all OPMS tables
ALTER TABLE public.profiles               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_records        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments               ENABLE ROW LEVEL SECURITY;

-- 6. Drop ALL existing policies on OPMS tables to eliminate any duplicates/conflicts
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'profiles',
        'departments',
        'employees',
        'attendance',
        'leave_requests',
        'payroll_configurations',
        'payroll_records',
        'payments'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
  END LOOP;
END $$;

-- 7. Recreate clean, per-operation RLS policies (no overlapping SELECT policies)

-- PROFILES
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "profiles_insert_own_or_admin" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK ((auth.uid() = id AND role = 'employee') OR public.is_admin());

CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- DEPARTMENTS
CREATE POLICY "departments_select_authenticated" ON public.departments
  FOR SELECT TO authenticated
  USING (auth.role() = 'authenticated');

CREATE POLICY "departments_admin_insert" ON public.departments
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "departments_admin_update" ON public.departments
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "departments_admin_delete" ON public.departments
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- EMPLOYEES
CREATE POLICY "employees_select_own_or_admin" ON public.employees
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR id = public.current_employee_id()
    OR lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

CREATE POLICY "employees_admin_insert" ON public.employees
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "employees_admin_update" ON public.employees
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "employees_admin_delete" ON public.employees
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ATTENDANCE
CREATE POLICY "attendance_select_own_or_admin" ON public.attendance
  FOR SELECT TO authenticated
  USING (public.is_admin() OR employee_id = public.current_employee_id());

CREATE POLICY "attendance_admin_insert" ON public.attendance
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "attendance_admin_update" ON public.attendance
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "attendance_admin_delete" ON public.attendance
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- LEAVE REQUESTS
CREATE POLICY "leaves_select_own_or_admin" ON public.leave_requests
  FOR SELECT TO authenticated
  USING (public.is_admin() OR employee_id = public.current_employee_id());

CREATE POLICY "leaves_insert_own_or_admin" ON public.leave_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (employee_id = public.current_employee_id() AND status = 'Pending')
  );

CREATE POLICY "leaves_admin_update" ON public.leave_requests
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "leaves_admin_delete" ON public.leave_requests
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- PAYROLL CONFIGURATIONS
CREATE POLICY "payroll_config_select_authenticated" ON public.payroll_configurations
  FOR SELECT TO authenticated
  USING (auth.role() = 'authenticated');

CREATE POLICY "payroll_config_admin_insert" ON public.payroll_configurations
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "payroll_config_admin_update" ON public.payroll_configurations
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- PAYROLL RECORDS
CREATE POLICY "payroll_records_select_own_or_admin" ON public.payroll_records
  FOR SELECT TO authenticated
  USING (public.is_admin() OR employee_id = public.current_employee_id());

CREATE POLICY "payroll_records_admin_insert" ON public.payroll_records
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "payroll_records_admin_update" ON public.payroll_records
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "payroll_records_admin_delete" ON public.payroll_records
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- PAYMENTS
CREATE POLICY "payments_select_own_or_admin" ON public.payments
  FOR SELECT TO authenticated
  USING (public.is_admin() OR employee_id = public.current_employee_id());

CREATE POLICY "payments_admin_insert" ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "payments_admin_update" ON public.payments
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "payments_admin_delete" ON public.payments
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- 8. Verification output
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  has_table_privilege('authenticated', format('public.%I', c.relname), 'SELECT') AS authenticated_can_select,
  has_table_privilege('anon', format('public.%I', c.relname), 'SELECT') AS anon_can_select
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN (
    'profiles', 'departments', 'employees', 'attendance',
    'leave_requests', 'payroll_configurations', 'payroll_records', 'payments'
  )
ORDER BY c.relname;

SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'payroll_records'
ORDER BY policyname;

SELECT id, email, role, employee_id
FROM public.profiles
WHERE role = 'admin';
