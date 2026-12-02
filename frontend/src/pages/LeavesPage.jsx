import { CalendarOff, Check, Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, LoadingSpinner } from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { api } from '../services/apiClient';
import { formatDate } from '../services/formatters';

export default function LeavesPage() {
  const { isAdmin, profile } = useAuth();
  const toast = useToast();

  const [leaves, setLeaves] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    employee_id: '',
    leave_type: 'Casual',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    reason: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadEmployees = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await api.get('/employees', { limit: 100 });
      const list = res.data || [];
      setEmployees(list);
      if (list.length > 0) {
        setForm((prev) => ({ ...prev, employee_id: prev.employee_id || list[0].id }));
      }
    } catch {
      // ignore
    }
  }, [isAdmin]);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/leaves', { status: statusFilter });
      setLeaves(res.data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load leave requests');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/leaves', {
        ...form,
        employee_id: isAdmin ? form.employee_id : profile?.employee_id,
      });
      toast.success('Leave request submitted');
      setForm((prev) => ({ ...prev, reason: '' }));
      loadLeaves();
    } catch (err) {
      toast.error(err.message || 'Failed to submit leave request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id, action) => {
    try {
      await api.patch(`/leaves/${id}/${action}`, {
        admin_comment: action === 'approve' ? 'Approved by HR' : 'Rejected by HR',
      });
      toast.success(`Leave request ${action === 'approve' ? 'approved' : 'rejected'}`);
      loadLeaves();
    } catch (err) {
      toast.error(err.message || `Failed to ${action} leave`);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Leave Management</h1>
        <p className="text-sm text-slate-500">
          {isAdmin
            ? 'Review employee leave requests, approve or reject pending requests'
            : 'Submit leave applications and track approval status'}
        </p>
      </div>

      {/* Submit Leave Form */}
      {!isAdmin && <form
        onSubmit={handleSubmitLeave}
        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Plus className="h-4 w-4 text-indigo-600" />
          Apply for Leave
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {isAdmin && (
            <div>
              <label htmlFor="lv-emp" className="block text-xs font-semibold text-slate-700 mb-1">
                Employee *
              </label>
              <select
                id="lv-emp"
                required
                value={form.employee_id}
                onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select Employee</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.employee_code} — {emp.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="lv-type" className="block text-xs font-semibold text-slate-700 mb-1">
              Leave Type *
            </label>
            <select
              id="lv-type"
              value={form.leave_type}
              onChange={(e) => setForm({ ...form, leave_type: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Casual">Casual Leave (Paid)</option>
              <option value="Sick">Sick Leave (Paid)</option>
              <option value="Annual">Annual Leave (Paid)</option>
              <option value="Unpaid">Unpaid Leave</option>
            </select>
          </div>

          <div>
            <label htmlFor="lv-start" className="block text-xs font-semibold text-slate-700 mb-1">
              Start Date *
            </label>
            <input
              id="lv-start"
              type="date"
              required
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="lv-end" className="block text-xs font-semibold text-slate-700 mb-1">
              End Date *
            </label>
            <input
              id="lv-end"
              type="date"
              required
              min={form.start_date}
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="lv-reason" className="block text-xs font-semibold text-slate-700 mb-1">
            Reason *
          </label>
          <textarea
            id="lv-reason"
            rows="2"
            required
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="Briefly describe the reason for leave..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Submit Leave Request'}
          </button>
        </div>
      </form>}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {['', 'Pending', 'Approved', 'Rejected'].map((st) => (
          <button
            key={st || 'all'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              statusFilter === st
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st || 'All Requests'}
          </button>
        ))}
      </div>

      {/* Leaves Table */}
      {loading ? (
        <LoadingSpinner label="Loading leave requests..." />
      ) : leaves.length === 0 ? (
        <EmptyState
          icon={CalendarOff}
          title="No leave requests found"
          description="Submitted leave applications will appear here."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Employee</th>
                  <th className="px-4 py-3.5">Leave Type</th>
                  <th className="px-4 py-3.5">Duration</th>
                  <th className="px-4 py-3.5">Reason</th>
                  <th className="px-4 py-3.5">Status</th>
                  {isAdmin && <th className="px-4 py-3.5 text-right">Review</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {leaves.map((lv) => (
                  <tr key={lv.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">{lv.employees?.name || '-'}</p>
                      <p className="text-xs text-slate-500">
                        {lv.employees?.employee_code} • {lv.employees?.departments?.name || '-'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-700">{lv.leave_type}</td>
                    <td className="px-4 py-3.5 text-slate-600">
                      <p>
                        {formatDate(lv.start_date)} – {formatDate(lv.end_date)}
                      </p>
                      <p className="text-xs text-slate-400">{lv.total_days} day(s)</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 max-w-xs">{lv.reason}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={lv.status} />
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3.5 text-right">
                        {lv.status === 'Pending' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleReview(lv.id, 'approve')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReview(lv.id, 'reject')}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Reviewed</span>
                        )}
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
