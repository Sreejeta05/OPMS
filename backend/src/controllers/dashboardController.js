import { asyncHandler, mapSupabaseError } from '../utils/errors.js';

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const empId = req.user.employee_id;

  // Build scoped queries (RLS also enforces this in Supabase)
  let empQuery = req.supabase
    .from('employees')
    .select('id, employee_code, name, email, designation, basic_salary, allowances, employment_status, joining_date, department_id, departments(id, name, code)')
    .order('created_at', { ascending: false });

  let payrollQuery = req.supabase
    .from('payroll_records')
    .select('id, employee_id, payroll_month, gross_salary, total_deductions, net_salary, status, created_at, employees(name, employee_code, departments(name))')
    .order('payroll_month', { ascending: true });

  let leaveQuery = req.supabase
    .from('leave_requests')
    .select('id, employee_id, leave_type, start_date, end_date, total_days, reason, status, created_at, employees(name, employee_code)')
    .order('created_at', { ascending: false });

  let attendanceQuery = req.supabase
    .from('attendance')
    .select('id, employee_id, date, status, overtime_hours')
    .order('date', { ascending: true });

  let paymentsQuery = req.supabase
    .from('payments')
    .select('id, employee_id, payroll_month, amount, status, paid_at, transaction_ref, employees(name, employee_code)')
    .order('created_at', { ascending: false })
    .limit(6);

  if (!isAdmin && empId) {
    empQuery = empQuery.eq('id', empId);
    payrollQuery = payrollQuery.eq('employee_id', empId);
    leaveQuery = leaveQuery.eq('employee_id', empId);
    attendanceQuery = attendanceQuery.eq('employee_id', empId);
    paymentsQuery = paymentsQuery.eq('employee_id', empId);
  } else if (!isAdmin && !empId) {
    return res.json({
      success: true,
      data: {
        summary: {
          totalEmployees: 0,
          totalPayroll: 0,
          totalDeductions: 0,
          pendingLeaveRequests: 0,
        },
        charts: {
          monthlyPayroll: [],
          departmentDistribution: [],
          attendanceOverview: [],
        },
        recentPayrollActivity: [],
        recentEmployees: [],
        pendingLeaves: [],
        paymentStatuses: [],
      },
    });
  }

  const [empRes, payrollRes, leaveRes, attRes, payRes] = await Promise.all([
    empQuery,
    payrollQuery,
    leaveQuery,
    attendanceQuery,
    paymentsQuery,
  ]);

  if (empRes.error) throw mapSupabaseError(empRes.error);
  if (payrollRes.error) throw mapSupabaseError(payrollRes.error);
  if (leaveRes.error) throw mapSupabaseError(leaveRes.error);
  if (attRes.error) throw mapSupabaseError(attRes.error);
  if (payRes.error) throw mapSupabaseError(payRes.error);

  const employees = empRes.data || [];
  const payrolls = payrollRes.data || [];
  const leaves = leaveRes.data || [];
  const attendance = attRes.data || [];
  const payments = payRes.data || [];

  // Summary KPIs
  const totalEmployees = employees.length;
  const totalPayroll = payrolls.reduce((sum, p) => sum + Number(p.net_salary || 0), 0);
  const totalDeductions = payrolls.reduce((sum, p) => sum + Number(p.total_deductions || 0), 0);
  const pendingLeaves = leaves.filter((l) => l.status === 'Pending');

  // Monthly Payroll Chart Series
  const monthlyMap = new Map();
  for (const rec of payrolls) {
    const key = rec.payroll_month;
    if (!monthlyMap.has(key)) {
      monthlyMap.set(key, {
        month: key,
        gross: 0,
        deductions: 0,
        net: 0,
      });
    }
    const entry = monthlyMap.get(key);
    entry.gross = Math.round((entry.gross + Number(rec.gross_salary || 0)) * 100) / 100;
    entry.deductions = Math.round((entry.deductions + Number(rec.total_deductions || 0)) * 100) / 100;
    entry.net = Math.round((entry.net + Number(rec.net_salary || 0)) * 100) / 100;
  }

  // Department-wise employee distribution
  const deptMap = new Map();
  for (const emp of employees) {
    const deptName = emp.departments?.name || 'Unassigned';
    deptMap.set(deptName, (deptMap.get(deptName) || 0) + 1);
  }
  const departmentDistribution = Array.from(deptMap.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  // Attendance overview grouped by date (last 7 distinct dates)
  const attDateMap = new Map();
  for (const row of attendance) {
    if (!attDateMap.has(row.date)) {
      attDateMap.set(row.date, {
        date: row.date,
        Present: 0,
        Absent: 0,
        'On Leave': 0,
      });
    }
    const bucket = attDateMap.get(row.date);
    if (bucket[row.status] !== undefined) {
      bucket[row.status] += 1;
    }
  }
  const attendanceOverview = Array.from(attDateMap.values()).slice(-7);

  res.json({
    success: true,
    data: {
      summary: {
        totalEmployees,
        totalPayroll: Math.round(totalPayroll * 100) / 100,
        totalDeductions: Math.round(totalDeductions * 100) / 100,
        pendingLeaveRequests: pendingLeaves.length,
      },
      charts: {
        monthlyPayroll: Array.from(monthlyMap.values()),
        departmentDistribution,
        attendanceOverview,
      },
      recentPayrollActivity: [...payrolls].reverse().slice(0, 5),
      recentEmployees: employees.slice(0, 5),
      pendingLeaves: pendingLeaves.slice(0, 5),
      paymentStatuses: payments,
    },
  });
});
