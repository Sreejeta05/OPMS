import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../hooks/useToast';
import { api } from '../services/apiClient';
import { downloadCsv } from '../services/csvExporter';
import { formatCurrency } from '../services/formatters';
import { downloadReportPdf } from '../services/pdfGenerator';

const REPORT_TYPES = [
  { id: 'monthly', label: 'Monthly Payroll Report' },
  { id: 'employee', label: 'Employee Salary Report' },
  { id: 'department', label: 'Department Payroll Report' },
  { id: 'attendance', label: 'Attendance Report' },
  { id: 'leave', label: 'Leave Report' },
];

const COLUMNS_MAP = {
  monthly: [
    { key: 'payroll_month', label: 'Month' },
    { key: 'employee_code', label: 'Emp ID' },
    { key: 'employee_name', label: 'Employee Name' },
    { key: 'department', label: 'Department' },
    { key: 'basic_salary', label: 'Basic Salary', isCurrency: true },
    { key: 'allowances', label: 'Allowances', isCurrency: true },
    { key: 'overtime_pay', label: 'Overtime Pay', isCurrency: true },
    { key: 'gross_salary', label: 'Gross Salary', isCurrency: true },
    { key: 'total_deductions', label: 'Deductions', isCurrency: true },
    { key: 'net_salary', label: 'Net Salary', isCurrency: true },
    { key: 'status', label: 'Status' },
  ],
  employee: [
    { key: 'employee_code', label: 'Emp ID' },
    { key: 'employee_name', label: 'Employee Name' },
    { key: 'department', label: 'Department' },
    { key: 'designation', label: 'Designation' },
    { key: 'payroll_month', label: 'Month' },
    { key: 'gross_salary', label: 'Gross Salary', isCurrency: true },
    { key: 'total_deductions', label: 'Deductions', isCurrency: true },
    { key: 'net_salary', label: 'Net Salary', isCurrency: true },
  ],
  department: [
    { key: 'department', label: 'Department' },
    { key: 'employee_count', label: 'Payroll Records' },
    { key: 'total_basic', label: 'Total Basic', isCurrency: true },
    { key: 'total_allowances', label: 'Total Allowances', isCurrency: true },
    { key: 'total_overtime_pay', label: 'Total Overtime', isCurrency: true },
    { key: 'total_gross', label: 'Total Gross', isCurrency: true },
    { key: 'total_deductions', label: 'Total Deductions', isCurrency: true },
    { key: 'total_net', label: 'Total Net Pay', isCurrency: true },
  ],
  attendance: [
    { key: 'employee_code', label: 'Emp ID' },
    { key: 'employee_name', label: 'Employee Name' },
    { key: 'department', label: 'Department' },
    { key: 'present_days', label: 'Present Days' },
    { key: 'absent_days', label: 'Absent Days' },
    { key: 'leave_days', label: 'On Leave Days' },
    { key: 'overtime_hours', label: 'Overtime Hours' },
    { key: 'total_marked', label: 'Total Days Marked' },
  ],
  leave: [
    { key: 'employee_code', label: 'Emp ID' },
    { key: 'employee_name', label: 'Employee Name' },
    { key: 'department', label: 'Department' },
    { key: 'leave_type', label: 'Leave Type' },
    { key: 'start_date', label: 'Start Date' },
    { key: 'end_date', label: 'End Date' },
    { key: 'total_days', label: 'Days' },
    { key: 'status', label: 'Status' },
    { key: 'reason', label: 'Reason' },
  ],
};

export default function ReportsPage() {
  const toast = useToast();

  const [reportType, setReportType] = useState('monthly');
  const [monthFilter, setMonthFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({});
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      let res;
      if (reportType === 'attendance') {
        res = await api.get('/reports/attendance', { month: monthFilter });
      } else if (reportType === 'leave') {
        res = await api.get('/reports/leave', { status: statusFilter });
      } else {
        res = await api.get('/reports/payroll', {
          type: reportType,
          month: monthFilter,
        });
      }
      setRows(res.data?.rows || []);
      setTotals(res.data?.totals || {});
    } catch (err) {
      toast.error(err.message || 'Failed to generate report');
    } finally {
      setLoading(false);
    }
  }, [reportType, monthFilter, statusFilter, toast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const activeConfig = REPORT_TYPES.find((r) => r.id === reportType);
  const columns = COLUMNS_MAP[reportType];

  const handleExportCsv = () => {
    if (rows.length === 0) return;
    downloadCsv({
      columns,
      rows,
      filename: `OPMS_${reportType}_report_${monthFilter || 'all'}`,
    });
    toast.success('Report exported as CSV');
  };

  const handleExportPdf = () => {
    if (rows.length === 0) return;
    downloadReportPdf({
      title: `OPMS — ${activeConfig.label}`,
      subtitle: monthFilter ? `Period: ${monthFilter}` : 'All Recorded Periods',
      columns,
      rows,
      filename: `OPMS_${reportType}_report_${monthFilter || 'all'}`,
    });
    toast.success('Report exported as PDF');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reports & Exports</h1>
          <p className="text-sm text-slate-500">
            Generate payroll, attendance, and leave reports with instant CSV and PDF downloads
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </button>
        </div>
      </div>

      {/* Report Tabs + Filters */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap gap-2">
          {REPORT_TYPES.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setReportType(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                reportType === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {reportType !== 'leave' ? (
            <input
              type="month"
              aria-label="Filter report by month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
            />
          ) : (
            <select
              aria-label="Filter leave report by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">All Leave Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          )}
          {(monthFilter || statusFilter) && (
            <button
              type="button"
              onClick={() => {
                setMonthFilter('');
                setStatusFilter('');
              }}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      {!loading && rows.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Object.entries(totals).map(([key, val]) => {
            const label = key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
            const isMoney = ['gross_salary', 'total_deductions', 'net_salary'].includes(key);
            return (
              <div
                key={key}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
              >
                <p className="text-xs font-medium text-slate-500">{label}</p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {isMoney ? formatCurrency(val) : val}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Report Data Table */}
      {loading ? (
        <LoadingSpinner label="Generating report..." />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No data for selected report"
          description="Try clearing the date or status filter."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-4 py-3.5 ${col.isCurrency ? 'text-right' : ''}`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => (
                  <tr key={row.id || idx} className="hover:bg-slate-50/60">
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-3 ${
                          col.isCurrency ? 'text-right font-medium text-slate-900' : 'text-slate-700'
                        }`}
                      >
                        {col.isCurrency ? formatCurrency(row[col.key]) : (row[col.key] ?? '-')}
                      </td>
                    ))}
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
