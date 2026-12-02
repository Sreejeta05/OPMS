import { AppError, asyncHandler, mapSupabaseError } from '../utils/errors.js';
import { assertDate, assertRequired, getMonthDateRange, toNumber } from '../utils/validators.js';

const VALID_ATTENDANCE_STATUSES = ['Present', 'Absent', 'On Leave'];

export const getAttendance = asyncHandler(async (req, res) => {
  const { employee_id = '', date = '', month = '' } = req.query;

  let query = req.supabase
    .from('attendance')
    .select('*, employees(id, employee_code, name, department_id, departments(name))')
    .order('date', { ascending: false });

  if (req.user.role !== 'admin') {
    if (!req.user.employee_id) {
      return res.json({ success: true, data: [] });
    }
    query = query.eq('employee_id', req.user.employee_id);
  } else if (employee_id) {
    query = query.eq('employee_id', employee_id);
  }

  if (date) {
    assertDate(date, 'date');
    query = query.eq('date', date);
  } else if (month) {
    const { startDate, endDate } = getMonthDateRange(month);
    query = query.gte('date', startDate).lte('date', endDate);
  }

  const { data, error } = await query;
  if (error) throw mapSupabaseError(error);

  res.json({ success: true, data: data || [] });
});

export const markAttendance = asyncHandler(async (req, res) => {
  assertRequired(req.body, ['employee_id', 'date', 'status']);
  assertDate(req.body.date, 'date');

  const { employee_id, date, status, overtime_hours = 0, notes = '' } = req.body;

  if (!VALID_ATTENDANCE_STATUSES.includes(status)) {
    throw new AppError(
      `Invalid attendance status. Allowed: ${VALID_ATTENDANCE_STATUSES.join(', ')}`,
      400
    );
  }

  const otHours = toNumber(overtime_hours, 'overtime_hours', { min: 0, max: 24 });

  // Prevent duplicate attendance for same employee on same date
  const { data: existing, error: dupError } = await req.supabase
    .from('attendance')
    .select('id')
    .eq('employee_id', employee_id)
    .eq('date', date)
    .maybeSingle();

  if (dupError) throw mapSupabaseError(dupError);
  if (existing) {
    throw new AppError(
      `Attendance is already marked for this employee on ${date}. Please edit the existing record instead.`,
      409
    );
  }

  const { data, error } = await req.supabase
    .from('attendance')
    .insert({
      employee_id,
      date,
      status,
      overtime_hours: otHours,
      notes: String(notes || '').trim() || null,
    })
    .select('*, employees(id, employee_code, name, departments(name))')
    .single();

  if (error) throw mapSupabaseError(error, 'Failed to mark attendance');

  res.status(201).json({ success: true, data });
});

export const updateAttendance = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = {};

  if (req.body.status !== undefined) {
    if (!VALID_ATTENDANCE_STATUSES.includes(req.body.status)) {
      throw new AppError(
        `Invalid attendance status. Allowed: ${VALID_ATTENDANCE_STATUSES.join(', ')}`,
        400
      );
    }
    updates.status = req.body.status;
  }
  if (req.body.overtime_hours !== undefined) {
    updates.overtime_hours = toNumber(req.body.overtime_hours, 'overtime_hours', {
      min: 0,
      max: 24,
    });
  }
  if (req.body.notes !== undefined) {
    updates.notes = String(req.body.notes || '').trim() || null;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError('No valid fields provided for attendance update', 400);
  }

  const { data, error } = await req.supabase
    .from('attendance')
    .update(updates)
    .eq('id', id)
    .select('*, employees(id, employee_code, name, departments(name))')
    .maybeSingle();

  if (error) throw mapSupabaseError(error, 'Failed to update attendance');
  if (!data) throw new AppError('Attendance record not found', 404);

  res.json({ success: true, data });
});
