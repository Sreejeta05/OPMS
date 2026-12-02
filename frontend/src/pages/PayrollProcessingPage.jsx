import { Calculator, CheckCircle2, PlayCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { LoadingSpinner } from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../hooks/useToast';
import { api } from '../services/apiClient';
import { formatCurrency, formatMonthLabel, getCurrentMonth } from '../services/formatters';

export default function PayrollProcessingPage() {
  const toast = useToast();

  const [employees, setEmployees] = useState([]);
  const [payrollMonth, setPayrollMonth] = useState(getCurrentMonth());
  const [selectedEmployee, setSelectedEmployee] = useState('');

  const [previewData, setPreviewData] = useState(null);
  const [calculating, setCalculating] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const loadEmployees = useCallback(async () => {
    try {
      const res = await api.get('/employees', { limit: 100 });
      setEmployees(res.data || []);
    } catch {
      // ignore
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await api.get('/payroll/records');
      setHistory(res.data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load payroll history');
    } finally {
      setLoadingHistory(false);
    }
  }, [toast]);

  useEffect(() => {
    loadEmployees();
    loadHistory();
  }, [loadEmployees, loadHistory]);

  const handleCalculatePreview = async () => {
    setCalculating(true);
    try {
      const res = await api.post('/payroll/calculate', {
        payroll_month: payrollMonth,
        employee_id: selectedEmployee || null,
      });
      setPreviewData(res.data);
      toast.info(`Calculated preview for ${res.data.calculations.length} employee(s)`);
    } catch (err) {
      toast.error(err.message || 'Calculation failed');
    } finally {
      setCalculating(false);
    }
  };

  const handleProcessPayroll = async () => {
    setProcessing(true);
    try {
      const res = await api.post('/payroll/process', {
        payroll_month: payrollMonth,
        employee_id: selectedEmployee || null,
      });
      toast.success(res.message || 'Payroll processed and saved!');
      setPreviewData(null);
      loadHistory();
    } catch (err) {
      toast.error(err.message || 'Payroll processing failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Payroll Processing</h1>
        <p className="text-sm text-slate-500">
          Calculate transparent monthly salaries from attendance, overtime, and leave records before saving
        </p>
      </div>

      {/* Controls Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="pp-month" className="block text-xs font-semibold text-slate-700 mb-1">
              Payroll Month *
            </label>
            <input
              id="pp-month"
              type="month"
              value={payrollMonth}
              onChange={(e) => {
                setPayrollMonth(e.target.value);
                setPreviewData(null);
              }}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="pp-emp" className="block text-xs font-semibold text-slate-700 mb-1">
              Target Employee
            </label>
            <select
              id="pp-emp"
              value={selectedEmployee}
              onChange={(e) => {
                setSelectedEmployee(e.target.value);
                setPreviewData(null);
              }}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All Active Employees (Batch Run)</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employee_code} — {emp.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCalculatePreview}
              disabled={calculating}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
            >
              <Calculator className="h-4 w-4" />
              {calculating ? 'Calculating...' : 'Calculate Preview'}
            </button>
            <button
              type="button"
              onClick={handleProcessPayroll}
              disabled={processing}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <PlayCircle className="h-4 w-4" />
              {processing ? 'Processing...' : 'Process & Save'}
            </button>
          </div>
        </div>
      </div>

      {/* Calculation Breakdown Preview */}
      {previewData && (
        <div className="rounded-2xl border border-indigo-200 bg-white shadow-xs overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-indigo-100 bg-indigo-50/70 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-indigo-950">
                Transparent Calculation Breakdown — {formatMonthLabel(previewData.payroll_month)}
              </h2>
              <p className="text-xs text-indigo-700">
                Tax: {previewData.config.tax_percentage}% • PF: {previewData.config.pf_percentage}% •
                OT Rate: {formatCurrency(previewData.config.overtime_rate)}/hr • Working Days:{' '}
                {previewData.config.working_days_per_month}
              </p>
            </div>
            <button
              type="button"
              onClick={handleProcessPayroll}
              disabled={processing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirm & Save Unprocessed
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3 text-right">Basic + Allow.</th>
                  <th className="px-4 py-3 text-right">OT Pay (Hrs)</th>
                  <th className="px-4 py-3 text-right">Gross Salary</th>
                  <th className="px-4 py-3 text-right">Tax + PF + Other</th>
                  <th className="px-4 py-3 text-right">Unpaid Leave Ded.</th>
                  <th className="px-4 py-3 text-right">Net Salary</th>
                  <th className="px-4 py-3">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewData.calculations.map((c) => (
                  <tr key={c.employee_id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{c.employee_name}</p>
                      <p className="text-xs text-slate-500">
                        {c.employee_code} • Present: {c.present_days}d • Absent/Unpaid:{' '}
                        {c.absent_days + c.unpaid_leave_days}d
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <p>{formatCurrency(c.basic_salary)}</p>
                      <p className="text-xs text-slate-500">+{formatCurrency(c.allowances)}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <p>{formatCurrency(c.overtime_pay)}</p>
                      <p className="text-xs text-slate-500">{c.overtime_hours} hrs</p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(c.gross_salary)}
                    </td>
                    <td className="px-4 py-3 text-right text-rose-700">
                      <p>-{formatCurrency(c.tax_deduction + c.pf_deduction + c.other_deductions)}</p>
                      <p className="text-[11px] text-slate-500">
                        T:{formatCurrency(c.tax_deduction)} | PF:{formatCurrency(c.pf_deduction)}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right text-rose-700">
                      -{formatCurrency(c.unpaid_leave_deduction)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      {formatCurrency(c.net_salary)}
                    </td>
                    <td className="px-4 py-3">
                      {c.already_processed ? (
                        <StatusBadge status="Processed" />
                      ) : (
                        <StatusBadge status="Pending" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Saved Payroll Records */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Processed Payroll History</h2>
        </div>
        {loadingHistory ? (
          <LoadingSpinner label="Loading payroll records..." />
        ) : history.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            No payroll records saved yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3 text-right">Gross</th>
                  <th className="px-4 py-3 text-right">Deductions</th>
                  <th className="px-4 py-3 text-right">Net Salary</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {formatMonthLabel(rec.payroll_month)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{rec.employees?.name || '-'}</p>
                      <p className="text-xs text-slate-500">
                        {rec.employees?.employee_code} • {rec.employees?.departments?.name || '-'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">{formatCurrency(rec.gross_salary)}</td>
                    <td className="px-4 py-3 text-right text-rose-600">
                      -{formatCurrency(rec.total_deductions)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatCurrency(rec.net_salary)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={rec.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
