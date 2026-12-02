import { AppError, asyncHandler, mapSupabaseError } from '../utils/errors.js';

async function loadPayslipRecord(req, id) {
  const { data: record, error } = await req.supabase
    .from('payroll_records')
    .select(
      '*, employees(id, employee_code, name, email, phone, designation, joining_date, bank_name, bank_account_number, bank_ifsc, departments(name, code)), payments(id, status, payment_method, transaction_ref, paid_at)'
    )
    .eq('id', id)
    .maybeSingle();

  if (error) throw mapSupabaseError(error);
  if (!record) throw new AppError('Payslip / payroll record not found', 404);

  if (req.user.role !== 'admin' && req.user.employee_id !== record.employee_id) {
    throw new AppError('You are only permitted to access your own payslips', 403);
  }

  const { data: config } = await req.supabase
    .from('payroll_configurations')
    .select('company_name, tax_percentage, pf_percentage, overtime_rate')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const payment = Array.isArray(record.payments) ? record.payments[0] || null : record.payments;

  return {
    id: record.id,
    company_name: config?.company_name || 'OPMS Technologies Pvt. Ltd.',
    payroll_month: record.payroll_month,
    generated_at: record.created_at,
    status: record.status,
    employee: {
      id: record.employees?.id,
      employee_code: record.employees?.employee_code,
      name: record.employees?.name,
      email: record.employees?.email,
      designation: record.employees?.designation,
      department: record.employees?.departments?.name || 'General',
      joining_date: record.employees?.joining_date,
      bank_name: record.employees?.bank_name,
      bank_account_number: record.employees?.bank_account_number,
    },
    attendance: {
      working_days: record.working_days,
      present_days: record.present_days,
      absent_days: record.absent_days,
      paid_leave_days: record.paid_leave_days,
      unpaid_leave_days: record.unpaid_leave_days,
      overtime_hours: Number(record.overtime_hours),
    },
    earnings: {
      basic_salary: Number(record.basic_salary),
      allowances: Number(record.allowances),
      overtime_pay: Number(record.overtime_pay),
      gross_salary: Number(record.gross_salary),
    },
    deductions: {
      tax_deduction: Number(record.tax_deduction),
      pf_deduction: Number(record.pf_deduction),
      other_deductions: Number(record.other_deductions),
      unpaid_leave_deduction: Number(record.unpaid_leave_deduction),
      total_deductions: Number(record.total_deductions),
    },
    net_salary: Number(record.net_salary),
    payment,
  };
}

export const generatePayslip = asyncHandler(async (req, res) => {
  const payslip = await loadPayslipRecord(req, req.params.id);
  res.json({ success: true, data: payslip });
});

export const downloadPayslip = asyncHandler(async (req, res) => {
  const payslip = await loadPayslipRecord(req, req.params.id);
  const filename = `payslip_${payslip.employee.employee_code}_${payslip.payroll_month}`;

  if (req.query.format === 'txt') {
    const lines = [
      `${payslip.company_name}`,
      `PAYSLIP FOR ${payslip.payroll_month}`,
      `--------------------------------------------------`,
      `Employee Name : ${payslip.employee.name}`,
      `Employee ID   : ${payslip.employee.employee_code}`,
      `Department    : ${payslip.employee.department}`,
      `Designation   : ${payslip.employee.designation}`,
      `--------------------------------------------------`,
      `EARNINGS`,
      `  Basic Salary      : ${payslip.earnings.basic_salary.toFixed(2)}`,
      `  Allowances        : ${payslip.earnings.allowances.toFixed(2)}`,
      `  Overtime Pay      : ${payslip.earnings.overtime_pay.toFixed(2)} (${payslip.attendance.overtime_hours} hrs)`,
      `  Gross Salary      : ${payslip.earnings.gross_salary.toFixed(2)}`,
      `DEDUCTIONS`,
      `  Tax               : ${payslip.deductions.tax_deduction.toFixed(2)}`,
      `  Provident Fund    : ${payslip.deductions.pf_deduction.toFixed(2)}`,
      `  Other Deductions  : ${payslip.deductions.other_deductions.toFixed(2)}`,
      `  Unpaid Leave Ded. : ${payslip.deductions.unpaid_leave_deduction.toFixed(2)}`,
      `  Total Deductions  : ${payslip.deductions.total_deductions.toFixed(2)}`,
      `--------------------------------------------------`,
      `NET SALARY          : ${payslip.net_salary.toFixed(2)}`,
      `Payment Status      : ${payslip.payment?.status || payslip.status}`,
    ];
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.txt"`);
    return res.send(lines.join('\n'));
  }

  res.setHeader('Content-Disposition', `attachment; filename="${filename}.json"`);
  res.json({ success: true, data: payslip });
});
