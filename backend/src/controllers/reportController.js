import { AppError, asyncHandler, mapSupabaseError } from '../utils/errors.js';
import { assertPayrollMonth, getMonthDateRange } from '../utils/validators.js';

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export const getPayrollReport = asyncHandler(async (req, res) => {
  const { type = 'monthly', month = '', employee_id = '' } = req.query;

  let query = req.supabase
    .from('payroll_records')
    .select(
      '*, employees(id, employee_code, name, designation, department_id, departments(id, name, code))'
    )
    .order('payroll_month', { ascending: false });

  if (req.user.role !== 'admin') {
    if (!req.user.employee_id) {
      return res.json({ success: true, data: { type, rows: [], totals: {} } });
    }
    query = query.eq('employee_id', req.user.employee_id);
  } else if (employee_id) {
    query = query.eq('employee_id', employee_id);
  }

  if (month) {
    assertPayrollMonth(month);
    query = query.eq('payroll_month', month);
  }

  const { data: records, error } = await query;
  if (error) throw mapSupabaseError(error);

  const list = records || [];

  if (type === 'department') {
    const deptMap = new Map();
    for (const r of list) {
      const deptName = r.employees?.departments?.name || 'Unassigned';
      if (!deptMap.has(deptName)) {
        deptMap.set(deptName, {
          department: deptName,
          employee_count: 0,
          total_basic: 0,
          total_allowances: 0,
          total_overtime_pay: 0,
          total_gross: 0,
          total_deductions: 0,
          total_net: 0,
        });
      }
      const entry = deptMap.get(deptName);
      entry.employee_count += 1;
      entry.total_basic = round2(entry.total_basic + Number(r.basic_salary));
      entry.total_allowances = round2(entry.total_allowances + Number(r.allowances));
      entry.total_overtime_pay = round2(entry.total_overtime_pay + Number(r.overtime_pay));
      entry.total_gross = round2(entry.total_gross + Number(r.gross_salary));
      entry.total_deductions = round2(entry.total_deductions + Number(r.total_deductions));
      entry.total_net = round2(entry.total_net + Number(r.net_salary));
    }
    const rows = Array.from(deptMap.values());
    return res.json({
      success: true,
      data: {
        type: 'department',
        rows,
        totals: {
          records: list.length,
          gross_salary: round2(rows.reduce((s, x) => s + x.total_gross, 0)),
          total_deductions: round2(rows.reduce((s, x) => s + x.total_deductions, 0)),
          net_salary: round2(rows.reduce((s, x) => s + x.total_net, 0)),
        },
      },
    });
  }

  const rows = list.map((r) => ({
    id: r.id,
    payroll_month: r.payroll_month,
    employee_code: r.employees?.employee_code || '-',
    employee_name: r.employees?.name || 'Unknown',
    department: r.employees?.departments?.name || 'Unassigned',
    designation: r.employees?.designation || '-',
    basic_salary: Number(r.basic_salary),
    allowances: Number(r.allowances),
    overtime_pay: Number(r.overtime_pay),
    gross_salary: Number(r.gross_salary),
    total_deductions: Number(r.total_deductions),
    net_salary: Number(r.net_salary),
    status: r.status,
  }));

  res.json({
    success: true,
    data: {
      type: type === 'employee' ? 'employee' : 'monthly',
      rows,
      totals: {
        records: rows.length,
        gross_salary: round2(rows.reduce((s, x) => s + x.gross_salary, 0)),
        total_deductions: round2(rows.reduce((s, x) => s + x.total_deductions, 0)),
        net_salary: round2(rows.reduce((s, x) => s + x.net_salary, 0)),
      },
    },
  });
});

export const getAttendanceReport = asyncHandler(async (req, res) => {
  const { month = '', employee_id = '' } = req.query;

  let query = req.supabase
    .from('attendance')
    .select('*, employees(id, employee_code, name, departments(name))')
    .order('date', { ascending: false });

  if (req.user.role !== 'admin') {
    if (!req.user.employee_id) {
      return res.json({ success: true, data: { rows: [], totals: {} } });
    }
    query = query.eq('employee_id', req.user.employee_id);
  } else if (employee_id) {
    query = query.eq('employee_id', employee_id);
  }

  if (month) {
    const { startDate, endDate } = getMonthDateRange(month);
    query = query.gte('date', startDate).lte('date', endDate);
  }

  const { data: records, error } = await query;
  if (error) throw mapSupabaseError(error);

  const summaryMap = new Map();
  for (const r of records || []) {
    const key = r.employee_id;
    if (!summaryMap.has(key)) {
      summaryMap.set(key, {
        employee_id: r.employee_id,
        employee_code: r.employees?.employee_code || '-',
        employee_name: r.employees?.name || 'Unknown',
        department: r.employees?.departments?.name || 'Unassigned',
        present_days: 0,
        absent_days: 0,
        leave_days: 0,
        overtime_hours: 0,
        total_marked: 0,
      });
    }
    const row = summaryMap.get(key);
    row.total_marked += 1;
    row.overtime_hours = round2(row.overtime_hours + Number(r.overtime_hours || 0));
    if (r.status === 'Present') row.present_days += 1;
    else if (r.status === 'Absent') row.absent_days += 1;
    else if (r.status === 'On Leave') row.leave_days += 1;
  }

  const rows = Array.from(summaryMap.values());
  res.json({
    success: true,
    data: {
      rows,
      totals: {
        employees: rows.length,
        present_days: rows.reduce((s, x) => s + x.present_days, 0),
        absent_days: rows.reduce((s, x) => s + x.absent_days, 0),
        leave_days: rows.reduce((s, x) => s + x.leave_days, 0),
        overtime_hours: round2(rows.reduce((s, x) => s + x.overtime_hours, 0)),
      },
    },
  });
});

export const getLeaveReport = asyncHandler(async (req, res) => {
  const { status = '', employee_id = '' } = req.query;

  let query = req.supabase
    .from('leave_requests')
    .select('*, employees(id, employee_code, name, departments(name))')
    .order('created_at', { ascending: false });

  if (req.user.role !== 'admin') {
    if (!req.user.employee_id) {
      return res.json({ success: true, data: { rows: [], totals: {} } });
    }
    query = query.eq('employee_id', req.user.employee_id);
  } else if (employee_id) {
    query = query.eq('employee_id', employee_id);
  }

  if (status) {
    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      throw new AppError('Invalid leave status filter', 400);
    }
    query = query.eq('status', status);
  }

  const { data: records, error } = await query;
  if (error) throw mapSupabaseError(error);

  const rows = (records || []).map((r) => ({
    id: r.id,
    employee_code: r.employees?.employee_code || '-',
    employee_name: r.employees?.name || 'Unknown',
    department: r.employees?.departments?.name || 'Unassigned',
    leave_type: r.leave_type,
    start_date: r.start_date,
    end_date: r.end_date,
    total_days: r.total_days,
    reason: r.reason,
    status: r.status,
  }));

  res.json({
    success: true,
    data: {
      rows,
      totals: {
        total_requests: rows.length,
        pending: rows.filter((r) => r.status === 'Pending').length,
        approved: rows.filter((r) => r.status === 'Approved').length,
        rejected: rows.filter((r) => r.status === 'Rejected').length,
        total_days: rows.reduce((s, r) => s + Number(r.total_days || 0), 0),
      },
    },
  });
});
