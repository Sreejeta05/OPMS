import { CalendarCheck, Pencil, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, LoadingSpinner } from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { api } from '../services/apiClient';
import { formatDate } from '../services/formatters';

export default function AttendancePage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filterEmployee, setFilterEmployee] = useState('');
  const [filterDate, setFilterDate] = useState('');

  // Mark attendance form (Admin)
  const [form, setForm] = useState({
    employee_id: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'Present',
    overtime_hours: '0',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Edit modal
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ status: 'Present', overtime_hours: '0', notes: '' });
  const [updating, setUpdating] = useState(false);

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
      // handled gracefully
    }
  }, [isAdmin]);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/attendance', {
        employee_id: filterEmployee,
        date: filterDate,
      });
      setRecords(res.data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load attendance records');
    } finally {
      setLoading(false);
    }
  }, [filterEmployee, filterDate, toast]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const handleMarkAttendance = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/attendance', {
        ...form,
        overtime_hours: Number(form.overtime_hours || 0),
      });
      toast.success('Attendance marked successfully');
      setForm((prev) => ({ ...prev, overtime_hours: '0', notes: '' }));
      loadAttendance();
    } catch (err) {
      toast.error(err.message || 'Failed to mark attendance');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (rec) => {
    setEditTarget(rec);
    setEditForm({
      status: rec.status,
      overtime_hours: String(rec.overtime_hours ?? 0),
      notes: rec.notes || '',
    });
  };

  const handleUpdateAttendance = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setUpdating(true);
    try {
      await api.put(`/attendance/${editTarget.id}`, {
        status: editForm.status,
        overtime_hours: Number(editForm.overtime_hours || 0),
        notes: editForm.notes,
      });
      toast.success('Attendance updated');
      setEditTarget(null);
      loadAttendance();
    } catch (err) {
      toast.error(err.message || 'Failed to update attendance');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Attendance Management</h1>
        <p className="text-sm text-slate-500">
          {isAdmin
            ? 'Mark daily employee attendance, overtime hours, and review logs'
            : 'View your personal daily attendance and logged overtime hours'}
        </p>
      </div>

      {/* Mark Attendance Card (Admin) */}
      {isAdmin && (
        <form
          onSubmit={handleMarkAttendance}
          className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Plus className="h-4 w-4 text-indigo-600" />
            Mark Attendance
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label htmlFor="att-emp" className="block text-xs font-semibold text-slate-700 mb-1">
                Employee *
              </label>
              <select
                id="att-emp"
                required
                value={form.employee_id}
                onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Select Employee</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.employee_code} — {emp.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="att-date" className="block text-xs font-semibold text-slate-700 mb-1">
                Date *
              </label>
              <input
                id="att-date"
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="att-status" className="block text-xs font-semibold text-slate-700 mb-1">
                Status *
              </label>
              <select
                id="att-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>

            <div>
              <label htmlFor="att-ot" className="block text-xs font-semibold text-slate-700 mb-1">
                Overtime Hours
              </label>
              <input
                id="att-ot"
                type="number"
                min="0"
                max="24"
                step="0.5"
                value={form.overtime_hours}
                onChange={(e) => setForm({ ...form, overtime_hours: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="att-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                Notes
              </label>
              <input
                id="att-notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Optional remarks"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Saving...' : 'Mark Attendance'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        {isAdmin && (
          <select
            aria-label="Filter attendance by employee"
            value={filterEmployee}
            onChange={(e) => setFilterEmployee(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-700 sm:w-64"
          >
            <option value="">All Employees</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.employee_code} — {emp.name}
              </option>
            ))}
          </select>
        )}
        <input
          type="date"
          aria-label="Filter attendance by date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className="min-h-[42px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-700 sm:w-48"
        />
        {(filterEmployee || filterDate) && (
          <button
            type="button"
            onClick={() => {
              setFilterEmployee('');
              setFilterDate('');
            }}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Records Table */}
      {loading ? (
        <LoadingSpinner label="Loading attendance records..." />
      ) : records.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No attendance records found"
          description="Adjust your filters or mark attendance above."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Employee</th>
                  <th className="px-4 py-3.5">Department</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Overtime</th>
                  <th className="px-4 py-3.5">Notes</th>
                  {isAdmin && <th className="px-4 py-3.5 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {formatDate(rec.date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">{rec.employees?.name || '-'}</p>
                      <p className="text-xs text-slate-500">{rec.employees?.employee_code}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {rec.employees?.departments?.name || '-'}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-slate-700">
                      {rec.overtime_hours} hrs
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">{rec.notes || '-'}</td>
                    {isAdmin && (
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(rec)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                          title="Edit attendance"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit Attendance (${editTarget?.employees?.name || ''})`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleUpdateAttendance} className="space-y-4">
          <div>
            <label htmlFor="edit-att-status" className="block text-xs font-semibold text-slate-700 mb-1">
              Status
            </label>
            <select
              id="edit-att-status"
              value={editForm.status}
              onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Present">Present</option>
              <option value="Absent">Absent</option>
              <option value="On Leave">On Leave</option>
            </select>
          </div>
          <div>
            <label htmlFor="edit-att-ot" className="block text-xs font-semibold text-slate-700 mb-1">
              Overtime Hours
            </label>
            <input
              id="edit-att-ot"
              type="number"
              min="0"
              max="24"
              step="0.5"
              value={editForm.overtime_hours}
              onChange={(e) => setEditForm({ ...editForm, overtime_hours: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-att-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              Notes
            </label>
            <input
              id="edit-att-notes"
              value={editForm.notes}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updating}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {updating ? 'Updating...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
