import { AppError, asyncHandler, mapSupabaseError } from '../utils/errors.js';
import { assertRequired, countDaysInclusive } from '../utils/validators.js';

const VALID_LEAVE_TYPES = ['Sick', 'Casual', 'Annual', 'Unpaid'];
const VALID_LEAVE_STATUSES = ['Pending', 'Approved', 'Rejected'];

export const getLeaveRequests = asyncHandler(async (req, res) => {
  const { status = '', employee_id = '' } = req.query;

  let query = req.supabase
    .from('leave_requests')
    .select('*, employees(id, employee_code, name, department_id, departments(name))')
    .order('created_at', { ascending: false });

  if (req.user.role !== 'admin') {
    if (!req.user.employee_id) {
      return res.json({ success: true, data: [] });
    }
    query = query.eq('employee_id', req.user.employee_id);
  } else if (employee_id) {
    query = query.eq('employee_id', employee_id);
  }

  if (status) {
    if (!VALID_LEAVE_STATUSES.includes(status)) {
      throw new AppError(`Invalid status filter. Allowed: ${VALID_LEAVE_STATUSES.join(', ')}`, 400);
    }
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw mapSupabaseError(error);

  res.json({ success: true, data: data || [] });
});

export const submitLeaveRequest = asyncHandler(async (req, res) => {
  if (req.user.role !== 'employee') throw new AppError('Only employees can apply for leave', 403);
  assertRequired(req.body, ['leave_type', 'start_date', 'end_date', 'reason']);

  const { leave_type, start_date, end_date, reason } = req.body;
  if (!VALID_LEAVE_TYPES.includes(leave_type)) {
    throw new AppError(`Invalid leave_type. Allowed: ${VALID_LEAVE_TYPES.join(', ')}`, 400);
  }

  let targetEmployeeId = req.body.employee_id;
  if (req.user.role !== 'admin') {
    if (!req.user.employee_id) {
      throw new AppError(
        'Your user account is not linked to an employee profile yet. Contact Admin/HR.',
        400
      );
    }
    targetEmployeeId = req.user.employee_id;
  } else if (!targetEmployeeId) {
    targetEmployeeId = req.user.employee_id;
  }

  if (!targetEmployeeId) {
    throw new AppError('Please select an employee for the leave request', 400);
  }

  const totalDays = countDaysInclusive(start_date, end_date);

  const { data, error } = await req.supabase
    .from('leave_requests')
    .insert({
      employee_id: targetEmployeeId,
      leave_type,
      start_date,
      end_date,
      total_days: totalDays,
      reason: String(reason).trim(),
      status: 'Pending',
    })
    .select('*, employees(id, employee_code, name, departments(name))')
    .single();

  if (error) throw mapSupabaseError(error, 'Failed to submit leave request');

  res.status(201).json({ success: true, data });
});

async function reviewLeave(req, res, newStatus) {
  const { id } = req.params;
  const adminComment = String(req.body?.admin_comment || '').trim() || null;

  const { data: existing, error: fetchErr } = await req.supabase
    .from('leave_requests')
    .select('id, status')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr) throw mapSupabaseError(fetchErr);
  if (!existing) throw new AppError('Leave request not found', 404);
  if (existing.status !== 'Pending') {
    throw new AppError(`Leave request has already been ${existing.status.toLowerCase()}`, 409);
  }

  const { data, error } = await req.supabase
    .from('leave_requests')
    .update({
      status: newStatus,
      reviewed_by: req.user.id,
      reviewed_at: new Date().toISOString(),
      admin_comment: adminComment,
    })
    .eq('id', id)
    .select('*, employees(id, employee_code, name, departments(name))')
    .single();

  if (error) throw mapSupabaseError(error, `Failed to ${newStatus.toLowerCase()} leave request`);

  res.json({ success: true, data });
}

export const approveLeaveRequest = asyncHandler(async (req, res) => {
  await reviewLeave(req, res, 'Approved');
});

export const rejectLeaveRequest = asyncHandler(async (req, res) => {
  await reviewLeave(req, res, 'Rejected');
});
