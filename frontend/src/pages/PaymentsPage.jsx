import { CheckCircle2, CreditCard, RotateCcw, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, LoadingSpinner } from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { api } from '../services/apiClient';
import { formatCurrency, formatDate, formatMonthLabel } from '../services/formatters';

export default function PaymentsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/payments', {
        status: statusFilter,
        month: monthFilter,
      });
      setPayments(res.data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load payment records');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, monthFilter, toast]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleApprove = async (payment) => {
    try {
      await api.patch(`/payments/${payment.id}/approve`, {
        notes: 'Approved and paid via OPMS simulated transfer',
      });
      toast.success(`Payment approved and marked Paid for ${payment.employees?.name}`);
      loadPayments();
    } catch (err) {
      toast.error(err.message || 'Payment approval failed');
    }
  };

  const handleStatusChange = async (payment, status) => {
    try {
      await api.patch(`/payments/${payment.id}/status`, {
        status,
        notes: `Status updated to ${status}`,
      });
      toast.success(`Payment marked ${status}`);
      loadPayments();
    } catch (err) {
      toast.error(err.message || 'Failed to update payment status');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Salary Payment Management
          </h1>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? 'Approve disbursements and track simulated salary payment statuses'
              : 'Track your salary disbursement status and transaction references'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Filter payments by month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
          <select
            aria-label="Filter payments by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Paid">Paid</option>
            <option value="Failed">Failed</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading payment records..." />
      ) : payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payment records found"
          description="Process monthly payroll first to generate salary payment entries."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Month</th>
                  <th className="px-4 py-3.5">Employee</th>
                  <th className="px-4 py-3.5">Bank Account</th>
                  <th className="px-4 py-3.5 text-right">Amount</th>
                  <th className="px-4 py-3.5">Transaction Ref</th>
                  <th className="px-4 py-3.5">Status</th>
                  {isAdmin && <th className="px-4 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((pay) => (
                  <tr key={pay.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {formatMonthLabel(pay.payroll_month)}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">{pay.employees?.name || '-'}</p>
                      <p className="text-xs text-slate-500">{pay.employees?.employee_code}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      <p>{pay.employees?.bank_name || '-'}</p>
                      <p className="font-mono">{pay.employees?.bank_account_number || '-'}</p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-slate-900">
                      {formatCurrency(pay.amount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-mono text-xs text-slate-700">
                        {pay.transaction_ref || 'Pending Ref'}
                      </p>
                      {pay.paid_at && (
                        <p className="text-[11px] text-slate-400">{formatDate(pay.paid_at)}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={pay.status} />
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {pay.status !== 'Paid' && (
                            <button
                              type="button"
                              onClick={() => handleApprove(pay)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                              title="Approve & Mark Paid"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Paid
                            </button>
                          )}
                          {pay.status !== 'Failed' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(pay, 'Failed')}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              title="Mark Payment Failed"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Mark Failed
                            </button>
                          )}
                          {pay.status !== 'Pending' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(pay, 'Pending')}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                              title="Reset to Pending"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
