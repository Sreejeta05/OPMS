import { AppError, mapSupabaseError } from '../utils/errors.js';
import { getMonthDateRange } from '../utils/validators.js';

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Enumerates YYYY-MM-DD dates within [rangeStart, rangeEnd] that overlap [monthStart, monthEnd].
 */
function getOverlappingDatesInMonth(rangeStart, rangeEnd, monthStart, monthEnd) {
  const start = new Date(`${rangeStart > monthStart ? rangeStart : monthStart}T00:00:00Z`);
  const end = new Date(`${rangeEnd < monthEnd ? rangeEnd : monthEnd}T00:00:00Z`);
  const dates = [];
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

/**
 * Pure calculation engine for a single employee's monthly payroll.
 */
export function calculateEmployeePayroll({
  employee,
  config,
  attendanceRecords = [],
  approvedLeaves = [],
  payrollMonth,
}) {
  const { startDate, endDate } = getMonthDateRange(payrollMonth);

  const workingDays = Number(config.working_days_per_month) || 22;
  const basicSalary = round2(employee.basic_salary || 0);
  const allowances = round2(
    employee.allowances !== null && employee.allowances !== undefined
      ? employee.allowances
      : config.default_allowances || 0
  );
  const overtimeRate = round2(config.overtime_rate || 0);
  const taxPercentage = round2(config.tax_percentage || 0);
  const pfPercentage = round2(config.pf_percentage || 0);
  const otherDeductions = round2(config.other_deductions || 0);

  let presentDays = 0;
  let overtimeHours = 0;
  const absentDateSet = new Set();
  const onLeaveDateSet = new Set();

  for (const record of attendanceRecords) {
    overtimeHours += Number(record.overtime_hours || 0);
    if (record.status === 'Present') {
      presentDays += 1;
    } else if (record.status === 'Absent') {
      absentDateSet.add(record.date);
    } else if (record.status === 'On Leave') {
      onLeaveDateSet.add(record.date);
    }
  }

  const unpaidLeaveDateSet = new Set();
  const paidLeaveDateSet = new Set();

  for (const leave of approvedLeaves) {
    if (leave.status !== 'Approved') continue;
    const dates = getOverlappingDatesInMonth(
      leave.start_date,
      leave.end_date,
      startDate,
      endDate
    );
    for (const dt of dates) {
      if (leave.leave_type === 'Unpaid') {
        unpaidLeaveDateSet.add(dt);
      } else {
        paidLeaveDateSet.add(dt);
      }
    }
  }

  // Merge attendance "On Leave" dates not already categorized as Unpaid into paid leaves
  for (const dt of onLeaveDateSet) {
    if (!unpaidLeaveDateSet.has(dt)) {
      paidLeaveDateSet.add(dt);
    }
  }

  // Avoid double-counting if a day appears in both Absent and Unpaid Leave
  for (const dt of unpaidLeaveDateSet) {
    absentDateSet.delete(dt);
  }

  const absentDays = absentDateSet.size;
  const unpaidLeaveDays = unpaidLeaveDateSet.size;
  const paidLeaveDays = paidLeaveDateSet.size;
  const totalUnpaidDays = absentDays + unpaidLeaveDays;

  overtimeHours = round2(overtimeHours);
  const overtimePay = round2(overtimeHours * overtimeRate);
  const grossSalary = round2(basicSalary + allowances + overtimePay);

  const perDaySalary = workingDays > 0 ? basicSalary / workingDays : 0;
  const unpaidLeaveDeduction = round2(totalUnpaidDays * perDaySalary);
  const taxDeduction = round2(grossSalary * (taxPercentage / 100));
  const pfDeduction = round2(basicSalary * (pfPercentage / 100));

  const totalDeductions = round2(
    taxDeduction + pfDeduction + otherDeductions + unpaidLeaveDeduction
  );
  const netSalary = round2(Math.max(0, grossSalary - totalDeductions));

  return {
    employee_id: employee.id,
    employee_code: employee.employee_code,
    employee_name: employee.name,
    department_name: employee.departments?.name || employee.department_name || 'General',
    designation: employee.designation,
    payroll_month: payrollMonth,
    working_days: workingDays,
    present_days: presentDays,
    absent_days: absentDays,
    paid_leave_days: paidLeaveDays,
    unpaid_leave_days: unpaidLeaveDays,
    overtime_hours: overtimeHours,
    basic_salary: basicSalary,
    allowances,
    overtime_rate: overtimeRate,
    overtime_pay: overtimePay,
    gross_salary: grossSalary,
    per_day_salary: round2(perDaySalary),
    tax_percentage: taxPercentage,
    tax_deduction: taxDeduction,
    pf_percentage: pfPercentage,
    pf_deduction: pfDeduction,
    other_deductions: otherDeductions,
    unpaid_leave_deduction: unpaidLeaveDeduction,
    total_deductions: totalDeductions,
    net_salary: netSalary,
  };
}

/**
 * Loads configuration, employee(s), attendance, leaves, and computes monthly payroll previews.
 */
export async function computePayrollBatch(supabase, { payrollMonth, employeeId = null }) {
  const { startDate, endDate } = getMonthDateRange(payrollMonth);

  const { data: config, error: configError } = await supabase
    .from('payroll_configurations')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (configError) {
    throw mapSupabaseError(configError, 'Failed to load payroll settings');
  }

  const activeConfig = config || {
    company_name: 'OPMS Technologies Pvt. Ltd.',
    tax_percentage: 10,
    pf_percentage: 12,
    default_allowances: 3000,
    other_deductions: 500,
    overtime_rate: 350,
    working_days_per_month: 22,
  };

  let empQuery = supabase
    .from('employees')
    .select('*, departments(id, name, code)')
    .order('employee_code', { ascending: true });

  if (employeeId) {
    empQuery = empQuery.eq('id', employeeId);
  } else {
    empQuery = empQuery.eq('employment_status', 'Active');
  }

  const { data: employees, error: empError } = await empQuery;
  if (empError) {
    throw mapSupabaseError(empError, 'Failed to load employees for payroll');
  }
  if (!employees || employees.length === 0) {
    throw new AppError(
      employeeId
        ? 'Selected employee was not found'
        : 'No active employees found to process payroll',
      404
    );
  }

  const employeeIds = employees.map((e) => e.id);

  const [attendanceRes, leavesRes, existingRes] = await Promise.all([
    supabase
      .from('attendance')
      .select('*')
      .in('employee_id', employeeIds)
      .gte('date', startDate)
      .lte('date', endDate),
    supabase
      .from('leave_requests')
      .select('*')
      .in('employee_id', employeeIds)
      .eq('status', 'Approved')
      .lte('start_date', endDate)
      .gte('end_date', startDate),
    supabase
      .from('payroll_records')
      .select('id, employee_id')
      .eq('payroll_month', payrollMonth)
      .in('employee_id', employeeIds),
  ]);

  if (attendanceRes.error) throw mapSupabaseError(attendanceRes.error);
  if (leavesRes.error) throw mapSupabaseError(leavesRes.error);
  if (existingRes.error) throw mapSupabaseError(existingRes.error);

  const existingSet = new Set((existingRes.data || []).map((r) => r.employee_id));

  const calculations = employees.map((emp) => {
    const empAttendance = (attendanceRes.data || []).filter((a) => a.employee_id === emp.id);
    const empLeaves = (leavesRes.data || []).filter((l) => l.employee_id === emp.id);
    const breakdown = calculateEmployeePayroll({
      employee: emp,
      config: activeConfig,
      attendanceRecords: empAttendance,
      approvedLeaves: empLeaves,
      payrollMonth,
    });
    return {
      ...breakdown,
      already_processed: existingSet.has(emp.id),
    };
  });

  return {
    config: activeConfig,
    payroll_month: payrollMonth,
    calculations,
  };
}
