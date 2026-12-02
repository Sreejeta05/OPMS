import { AppError, asyncHandler, mapSupabaseError } from '../utils/errors.js';
import { assertRequired } from '../utils/validators.js';

export const getDepartments = asyncHandler(async (req, res) => {
  const { data, error } = await req.supabase
    .from('departments')
    .select('*')
    .order('name', { ascending: true });

  if (error) throw mapSupabaseError(error);

  res.json({ success: true, data: data || [] });
});

export const createDepartment = asyncHandler(async (req, res) => {
  assertRequired(req.body, ['name', 'code']);

  const { name, code, description = '' } = req.body;
  const { data, error } = await req.supabase
    .from('departments')
    .insert({
      name: String(name).trim(),
      code: String(code).trim().toUpperCase(),
      description: String(description).trim(),
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new AppError('Department name or code already exists', 409);
    }
    throw mapSupabaseError(error);
  }

  res.status(201).json({ success: true, data });
});
