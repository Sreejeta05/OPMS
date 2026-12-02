BEGIN;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS annual_leave_allowance integer CHECK (annual_leave_allowance >= 0);
-- Restrict self-service profile writes; existing admin policies and trusted triggers remain.
CREATE OR REPLACE FUNCTION public.opms_guard_profile() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_user IN ('authenticated','anon') AND NOT public.is_admin() THEN
  IF TG_OP = 'INSERT' THEN
   IF NEW.id IS DISTINCT FROM auth.uid() OR NEW.role <> 'employee' OR NEW.employee_id IS NOT NULL OR lower(NEW.email) IS DISTINCT FROM lower(auth.jwt()->>'email') THEN RAISE EXCEPTION 'Invalid profile creation'; END IF;
  ELSE
   IF NEW.id IS DISTINCT FROM OLD.id OR NEW.role IS DISTINCT FROM OLD.role OR NEW.employee_id IS DISTINCT FROM OLD.employee_id OR NEW.email IS DISTINCT FROM OLD.email THEN RAISE EXCEPTION 'Protected profile fields'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS opms_guard_profile ON public.profiles;
CREATE TRIGGER opms_guard_profile BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.opms_guard_profile();
CREATE OR REPLACE FUNCTION public.opms_update_my_contact(p_phone text,p_address text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR public.is_admin() OR public.current_employee_id() IS NULL THEN RAISE EXCEPTION 'Linked employee required'; END IF;
 IF p_phone IS NULL OR length(trim(p_phone))=0 OR length(p_phone)>50 OR p_address IS NULL OR length(p_address)>1000 THEN RAISE EXCEPTION 'Invalid contact details'; END IF;
 UPDATE public.employees SET phone=trim(p_phone),address=trim(p_address) WHERE id=public.current_employee_id();
 IF NOT FOUND THEN RAISE EXCEPTION 'Employee not found'; END IF;
END; $$;
REVOKE ALL ON FUNCTION public.opms_update_my_contact(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.opms_update_my_contact(text,text) TO authenticated;
-- Restrictive policy combines with existing permissive policies without replacing them.
DROP POLICY IF EXISTS opms_employee_leave_insert ON public.leave_requests;
CREATE POLICY opms_employee_leave_insert ON public.leave_requests AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.is_admin() AND employee_id=public.current_employee_id() AND status='Pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND admin_comment IS NULL AND total_days=end_date-start_date+1 AND length(trim(reason))>0);
COMMIT;
