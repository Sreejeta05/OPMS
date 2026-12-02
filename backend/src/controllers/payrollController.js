import { computePayrollBatch } from '../services/payrollCalculator.js';
import { AppError, asyncHandler, mapSupabaseError } from '../utils/errors.js';
import { assertPayrollMonth, toNumber } from '../utils/validators.js';

export const getPayrollSettings = asyncHandler(async (req, res) => {
  const { data, error } = await req.supabase
    .from('payroll_configurations')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw mapSupabaseError(error);

  res.json({
    success: true,
    data: data || {
      company_name: 'OPMS Technologies Pvt. Ltd.',
      tax_percentage: 10,
      pf_percentage: 12,
      default_allowances: 3500,
      other_deductions: 500,
      overtime_rate: 400,
      working_days_per_month: 22,
    },
  });
});

export const updatePayrollSettings = asyncHandler(async (req, res) => {
  const payload = {
    company_name: String(req.body.company_name || 'OPMS Technologies Pvt. Ltd.').trim(),
    tax_percentage: toNumber(req.body.tax_percentage, 'tax_percentage', { min: 0, max: 100 }),
    pf_percentage: toNumber(req.body.pf_percentage, 'pf_percentage', { min: 0, max: 100 }),
    default_allowances: toNumber(req.body.default_allowances, 'default_allowances', { min: 0 }),
    other_deductions: toNumber(req.body.other_deductions, 'other_deductions', { min: 0 }),
    overtime_rate: toNumber(req.body.overtime_rate, 'overtime_rate', { min: 0 }),
    working_days_per_month: Math.round(
      toNumber(req.body.working_days_per_month, 'working_days_per_month', { min: 1, max: 31 })
    ),
    updated_by: req.user.id,
  };

  const { data: existing, error: fetchError } = await req.supabase
    .from('payroll_configurations')
    .select('id')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (fetchError) throw mapSupabaseError(fetchError);

  let saved;
  if (existing?.id) {
    const { data, error } = await req.supabase
      .from('payroll_configurations')
      .update(payload)
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw mapSupabaseError(error, 'Failed to update payroll settings');
    saved = data;
  } else {
    const { data, error } = await req.supabase
      .from('payroll_configurations')
      .insert(payload)
      .select('*')
      .single();
    if (error) throw mapSupabaseError(error, 'Failed to save payroll settings');
    saved = data;
  }

  res.json({ success: true, data: saved });
});

export const calculatePayroll = asyncHandler(async (req, res) => {
  const { payroll_month, employee_id = null } = req.body;
  assertPayrollMonth(payroll_month);

  const result = await computePayrollBatch(req.supabase, {
    payrollMonth: payroll_month,
    employeeId: employee_id || null,
  });

  res.json({
    success: true,
    data: result,
  });
});

export const processPayroll = asyncHandler(async (req, res) => {
  const { payroll_month, employee_id = null } = req.body;
  assertPayrollMonth(payroll_month);

  const batch = await computePayrollBatch(req.supabase, {
    payrollMonth: payroll_month,
    employeeId: employee_id || null,
  });

  if (employee_id && batch.calculations[0]?.already_processed) {
    throw new AppError(
      `Payroll for ${payroll_month} has already been processed for ${batch.calculations[0].employee_name}.`,
      409
    );
  }

  const pendingItems = batch.calculations.filter((item) => !item.already_processed);
  const skippedItems = batch.calculations.filter((item) => item.already_processed);

  if (pendingItems.length === 0) {
    throw new AppError(
      `Payroll for ${payroll_month} has already been processed for all active employees.`,
      409
    );
  }

  const recordsToInsert = pendingItems.map((item) => ({
    employee_id: item.employee_id,
    payroll_month: item.payroll_month,
    working_days: item.working_days,
    present_days: item.present_days,
    absent_days: item.absent_days,
    paid_leave_days: item.paid_leave_days,
    unpaid_leave_days: item.unpaid_leave_days,
    overtime_hours: item.overtime_hours,
    basic_salary: item.basic_salary,
    allowances: item.allowances,
    overtime_pay: item.overtime_pay,
    gross_salary: item.gross_salary,
    tax_deduction: item.tax_deduction,
    pf_deduction: item.pf_deduction,
    other_deductions: item.other_deductions,
    unpaid_leave_deduction: item.unpaid_leave_deduction,
    total_deductions: item.total_deductions,
    net_salary: item.net_salary,
    status: 'Processed',
    processed_by: req.user.id,
  }));

  const { data: insertedRecords, error: insertError } = await req.supabase
    .from('payroll_records')
    .insert(recordsToInsert)
    .select('*, employees(id, employee_code, name, designation, departments(name))');

  if (insertError) throw mapSupabaseError(insertError, 'Failed to save payroll records');

  // Create pending payment records for each newly processed payroll record
  const paymentsToInsert = (insertedRecords || []).map((rec) => ({
    payroll_record_id: rec.id,
    employee_id: rec.employee_id,
    payroll_month: rec.payroll_month,
    amount: rec.net_salary,
    payment_method: 'Bank Transfer',
    status: 'Pending',
    notes: `Generated from payroll run for ${rec.payroll_month}`,
  }));

  const { error: paymentError } = await req.supabase.from('payments').insert(paymentsToInsert);
  if (paymentError) throw mapSupabaseError(paymentError, 'Payroll saved, but payment initialization failed');

  res.status(201).json({
    success: true,
    message: `Processed payroll for ${insertedRecords.length} employee(s) for ${payroll_month}.`,
    data: {
      processed: insertedRecords,
      skipped_count: skippedItems.length,
    },
  });
});

export const getPayrollRecords = asyncHandler(async (req, res) => {
  const { month = '', employee_id = '' } = req.query;

  let query = req.supabase
    .from('payroll_records')
    .select(
      '*, employees(id, employee_code, name, email, designation, bank_name, bank_account_number, departments(id, name, code)), payments(id, status, transaction_ref, paid_at)'
    )
    .order('payroll_month', { ascending: false })
    .order('created_at', { ascending: false });

  if (req.user.role !== 'admin') {
    if (!req.user.employee_id) {
      return res.json({ success: true, data: [] });
    }
    query = query.eq('employee_id', req.user.employee_id);
  } else if (employee_id) {
    query = query.eq('employee_id', employee_id);
  }

  if (month) {
    assertPayrollMonth(month);
    query = query.eq('payroll_month', month);
  }

  const { data, error } = await query;
  if (error) throw mapSupabaseError(error);

  res.json({ success: true, data: data || [] });
});
