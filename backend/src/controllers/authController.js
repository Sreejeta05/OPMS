import { asyncHandler, mapSupabaseError } from '../utils/errors.js';

export const getCurrentUser = asyncHandler(async (req, res) => {
  let employee = null;

  if (req.user.employee_id) {
    const { data, error } = await req.supabase
      .from('employees')
      .select('*, departments(id, name, code)')
      .eq('id', req.user.employee_id)
      .maybeSingle();
    if (error) throw mapSupabaseError(error);
    employee = data;
  }

  res.json({
    success: true,
    data: {
      ...req.user,
      employee,
    },
  });
});
