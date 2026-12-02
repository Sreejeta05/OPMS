import { AppError, asyncHandler, mapSupabaseError } from '../utils/errors.js';
import { assertDate, assertEmail, assertRequired, toNumber } from '../utils/validators.js';

const VALID_STATUSES = ['Active', 'Inactive', 'On Leave', 'Terminated'];

export const getEmployees = asyncHandler(async (req, res) => {
  const {
    search = '',
    department_id = '',
    status = '',
    page = 1,
    limit = 10,
  } = req.query;

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));
  const from = (pageNum - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = req.supabase
    .from('employees')
    .select('*, departments(id, name, code)', { count: 'exact' })
    .order('created_at', { ascending: false });

  if (req.user.role !== 'admin') {
    if (!req.user.employee_id) {
      return res.json({
        success: true,
        data: [],
        pagination: { page: pageNum, limit: pageSize, total: 0, totalPages: 0 },
      });
    }
    query = query.eq('id', req.user.employee_id);
  }

  if (department_id) {
    query = query.eq('department_id', department_id);
  }

  if (status) {
    query = query.eq('employment_status', status);
  }

  const trimmedSearch = String(search).trim();
  if (trimmedSearch) {
    const escaped = trimmedSearch.replace(/[%_,()]/g, '');
    if (escaped) {
      query = query.or(
        `name.ilike.%${escaped}%,email.ilike.%${escaped}%,employee_code.ilike.%${escaped}%,designation.ilike.%${escaped}%`
      );
    }
  }

  const { data, error, count } = await query.range(from, to);

  if (error) throw mapSupabaseError(error);

  const total = count ?? (data ? data.length : 0);
  res.json({
    success: true,
    data: data || [],
    pagination: {
      page: pageNum,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize) || 1,
    },
  });
});

export const getEmployeeById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (req.user.role !== 'admin' && req.user.employee_id !== id) {
    throw new AppError('You are only permitted to view your own employee profile', 403);
  }

  const { data: employee, error } = await req.supabase
    .from('employees')
    .select('*, departments(id, name, code)')
    .eq('id', id)
    .maybeSingle();

  if (error) throw mapSupabaseError(error);
  if (!employee) throw new AppError('Employee not found', 404);

  const [attRes, leaveRes, payrollRes] = await Promise.all([
    req.supabase
      .from('attendance')
      .select('*')
      .eq('employee_id', id)
      .order('date', { ascending: false })
      .limit(10),
    req.supabase
      .from('leave_requests')
      .select('*')
      .eq('employee_id', id)
      .order('created_at', { ascending: false })
      .limit(10),
    req.supabase
      .from('payroll_records')
      .select('*')
      .eq('employee_id', id)
      .order('payroll_month', { ascending: false })
      .limit(6),
  ]);

  res.json({
    success: true,
    data: {
      ...employee,
      recent_attendance: attRes.data || [],
      recent_leaves: leaveRes.data || [],
      recent_payrolls: payrollRes.data || [],
    },
  });
});

export const createEmployee = asyncHandler(async (req, res) => {
  assertRequired(req.body, [
    'employee_code',
    'name',
    'email',
    'phone',
    'department_id',
    'designation',
    'joining_date',
    'basic_salary',
  ]);
  assertEmail(req.body.email);
  assertDate(req.body.joining_date, 'joining_date');

  const basicSalary = toNumber(req.body.basic_salary, 'basic_salary', { min: 0 });
  const allowances = toNumber(req.body.allowances ?? 0, 'allowances', { min: 0 });
  const employmentStatus = req.body.employment_status || 'Active';

  if (!VALID_STATUSES.includes(employmentStatus)) {
    throw new AppError(`Invalid employment_status. Allowed: ${VALID_STATUSES.join(', ')}`, 400);
  }

  const payload = {
    employee_code: String(req.body.employee_code).trim().toUpperCase(),
    name: String(req.body.name).trim(),
    email: String(req.body.email).trim().toLowerCase(),
    phone: String(req.body.phone).trim(),
    department_id: req.body.department_id,
    designation: String(req.body.designation).trim(),
    joining_date: req.body.joining_date,
    basic_salary: basicSalary,
    allowances,
    bank_name: String(req.body.bank_name || '').trim(),
    bank_account_number: String(req.body.bank_account_number || '').trim(),
    bank_ifsc: String(req.body.bank_ifsc || '').trim().toUpperCase(),
    employment_status: employmentStatus,
  };

  const { data, error } = await req.supabase
    .from('employees')
    .insert(payload)
    .select('*, departments(id, name, code)')
    .single();

  if (error) throw mapSupabaseError(error, 'Failed to create employee');

  res.status(201).json({ success: true, data });
});

export const updateEmployee = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = {};

  if (req.body.employee_code !== undefined) {
    updates.employee_code = String(req.body.employee_code).trim().toUpperCase();
  }
  if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
  if (req.body.email !== undefined) {
    assertEmail(req.body.email);
    updates.email = String(req.body.email).trim().toLowerCase();
  }
  if (req.body.phone !== undefined) updates.phone = String(req.body.phone).trim();
  if (req.body.department_id !== undefined) updates.department_id = req.body.department_id;
  if (req.body.designation !== undefined) updates.designation = String(req.body.designation).trim();
  if (req.body.joining_date !== undefined) {
    assertDate(req.body.joining_date, 'joining_date');
    updates.joining_date = req.body.joining_date;
  }
  if (req.body.basic_salary !== undefined) {
    updates.basic_salary = toNumber(req.body.basic_salary, 'basic_salary', { min: 0 });
  }
  if (req.body.allowances !== undefined) {
    updates.allowances = toNumber(req.body.allowances, 'allowances', { min: 0 });
  }
  if (req.body.bank_name !== undefined) updates.bank_name = String(req.body.bank_name).trim();
  if (req.body.bank_account_number !== undefined) {
    updates.bank_account_number = String(req.body.bank_account_number).trim();
  }
  if (req.body.bank_ifsc !== undefined) {
    updates.bank_ifsc = String(req.body.bank_ifsc).trim().toUpperCase();
  }
  if (req.body.employment_status !== undefined) {
    if (!VALID_STATUSES.includes(req.body.employment_status)) {
      throw new AppError(`Invalid employment_status. Allowed: ${VALID_STATUSES.join(', ')}`, 400);
    }
    updates.employment_status = req.body.employment_status;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError('No valid fields provided for update', 400);
  }

  const { data, error } = await req.supabase
    .from('employees')
    .update(updates)
    .eq('id', id)
    .select('*, departments(id, name, code)')
    .maybeSingle();

  if (error) throw mapSupabaseError(error, 'Failed to update employee');
  if (!data) throw new AppError('Employee not found', 404);

  res.json({ success: true, data });
});

export const deleteEmployee = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const { data, error } = await req.supabase
    .from('employees')
    .delete()
    .eq('id', id)
    .select('id, name, employee_code')
    .maybeSingle();

  if (error) throw mapSupabaseError(error, 'Failed to delete employee');
  if (!data) throw new AppError('Employee not found', 404);

  res.json({
    success: true,
    message: `Employee ${data.name} (${data.employee_code}) deleted successfully`,
    data,
  });
});
