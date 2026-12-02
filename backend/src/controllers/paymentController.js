import { AppError, asyncHandler, mapSupabaseError } from '../utils/errors.js';
import { assertPayrollMonth } from '../utils/validators.js';

const VALID_PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed'];

export const getPayments = asyncHandler(async (req, res) => {
  const { month = '', status = '' } = req.query;

  let query = req.supabase
    .from('payments')
    .select(
      '*, employees(id, employee_code, name, bank_name, bank_account_number, departments(name)), payroll_records(id, gross_salary, total_deductions, net_salary, status)'
    )
    .order('created_at', { ascending: false });

  if (req.user.role !== 'admin') {
    if (!req.user.employee_id) {
      return res.json({ success: true, data: [] });
    }
    query = query.eq('employee_id', req.user.employee_id);
  }

  if (month) {
    assertPayrollMonth(month);
    query = query.eq('payroll_month', month);
  }

  if (status) {
    if (!VALID_PAYMENT_STATUSES.includes(status)) {
      throw new AppError(
        `Invalid payment status. Allowed: ${VALID_PAYMENT_STATUSES.join(', ')}`,
        400
      );
    }
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw mapSupabaseError(error);

  res.json({ success: true, data: data || [] });
});

async function applyPaymentTransition(req, res, targetStatus) {
  const { id } = req.params;
  const { notes = '', payment_method } = req.body || {};

  if (!VALID_PAYMENT_STATUSES.includes(targetStatus)) {
    throw new AppError(
      `Invalid payment status. Allowed: ${VALID_PAYMENT_STATUSES.join(', ')}`,
      400
    );
  }

  const { data: existing, error: fetchError } = await req.supabase
    .from('payments')
    .select('id, payroll_record_id, transaction_ref')
    .eq('id', id)
    .maybeSingle();

  if (fetchError) throw mapSupabaseError(fetchError);
  if (!existing) throw new AppError('Payment record not found', 404);

  const generatedRef =
    existing.transaction_ref ||
    `TXN-OPMS-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

  const updates = {
    status: targetStatus,
    approved_by: req.user.id,
    notes: String(notes || '').trim() || undefined,
  };

  if (payment_method) {
    updates.payment_method = String(payment_method).trim();
  }

  if (targetStatus === 'Paid') {
    updates.paid_at = new Date().toISOString();
    updates.transaction_ref = generatedRef;
  } else {
    updates.paid_at = null;
  }

  const { data, error } = await req.supabase
    .from('payments')
    .update(updates)
    .eq('id', id)
    .select(
      '*, employees(id, employee_code, name, bank_name, bank_account_number, departments(name))'
    )
    .single();

  if (error) throw mapSupabaseError(error, 'Failed to update payment status');

  // Synchronize linked payroll_record status
  const payrollStatus = targetStatus === 'Paid' ? 'Paid' : 'Processed';
  const { error: syncError } = await req.supabase
    .from('payroll_records')
    .update({ status: payrollStatus })
    .eq('id', existing.payroll_record_id);

  if (syncError) throw mapSupabaseError(syncError, 'Payment updated, but payroll status sync failed');

  res.json({ success: true, data });
}

export const approvePayment = asyncHandler(async (req, res) => {
  await applyPaymentTransition(req, res, 'Paid');
});

export const updatePaymentStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!status) {
    throw new AppError('status is required', 400);
  }
  await applyPaymentTransition(req, res, status);
});
