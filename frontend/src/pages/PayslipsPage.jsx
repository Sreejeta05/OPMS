import { Download, Eye, FileSpreadsheet } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, LoadingSpinner } from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../hooks/useToast';
import { api } from '../services/apiClient';
import { formatCurrency, formatMonthLabel } from '../services/formatters';
import { downloadPayslipPdf } from '../services/pdfGenerator';

export default function PayslipsPage() {
  const toast = useToast();

  const [records, setRecords] = useState([]);
  const [monthFilter, setMonthFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [loadingSlip, setLoadingSlip] = useState(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/payroll/records', { month: monthFilter });
      setRecords(res.data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load payslips');
    } finally {
      setLoading(false);
    }
  }, [monthFilter, toast]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleOpenPayslip = async (recordId) => {
    setLoadingSlip(true);
    try {
      const res = await api.get(`/payslips/${recordId}`);
      setSelectedPayslip(res.data);
    } catch (err) {
      toast.error(err.message || 'Could not generate payslip');
    } finally {
      setLoadingSlip(false);
    }
  };

  const handleDownloadPdf = async (recordId) => {
    try {
      const res = await api.get(`/payslips/${recordId}`);
      downloadPayslipPdf(res.data);
      toast.success('Payslip PDF downloaded');
    } catch (err) {
      toast.error(err.message || 'Failed to download payslip PDF');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Payslips</h1>
          <p className="text-sm text-slate-500">
            View detailed salary breakdowns and download official PDF payslips
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            aria-label="Filter payslips by month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700"
          />
          {monthFilter && (
            <button
              type="button"
              onClick={() => setMonthFilter('')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading payslips..." />
      ) : records.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No payslips available"
          description="Processed monthly payroll records will appear here for PDF download."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Payroll Month</th>
                  <th className="px-4 py-3.5">Employee</th>
                  <th className="px-4 py-3.5">Department</th>
                  <th className="px-4 py-3.5 text-right">Gross Salary</th>
                  <th className="px-4 py-3.5 text-right">Total Deductions</th>
                  <th className="px-4 py-3.5 text-right">Net Salary</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {formatMonthLabel(rec.payroll_month)}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">{rec.employees?.name || '-'}</p>
                      <p className="text-xs text-slate-500">
                        {rec.employees?.employee_code} • {rec.employees?.designation}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {rec.employees?.departments?.name || '-'}
                    </td>
                    <td className="px-4 py-3.5 text-right">{formatCurrency(rec.gross_salary)}</td>
                    <td className="px-4 py-3.5 text-right text-rose-600">
                      -{formatCurrency(rec.total_deductions)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-slate-900">
                      {formatCurrency(rec.net_salary)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenPayslip(rec.id)}
                          disabled={loadingSlip}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(rec.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          <Download className="h-3.5 w-3.5" />
                          PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Interactive Payslip Preview Modal */}
      <Modal
        isOpen={Boolean(selectedPayslip)}
        onClose={() => setSelectedPayslip(null)}
        title={`Payslip — ${formatMonthLabel(selectedPayslip?.payroll_month)}`}
        maxWidth="max-w-2xl"
      >
        {selectedPayslip && (
          <div className="space-y-5">
            <div className="rounded-xl bg-indigo-600 p-5 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-lg font-bold">{selectedPayslip.company_name}</p>
                <p className="text-xs text-indigo-100">
                  Salary Statement for {formatMonthLabel(selectedPayslip.payroll_month)}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs text-indigo-100">Net Payable</p>
                <p className="text-xl font-bold">{formatCurrency(selectedPayslip.net_salary)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:text-sm">
              <div>
                <p className="text-slate-400 text-xs">Employee Name</p>
                <p className="font-semibold text-slate-900">{selectedPayslip.employee?.name}</p>
              </div>
              <div>
                <p className="text-slate-400 text-xs">Employee ID</p>
                <p className="font-semibold text-slate-900">
                  {selectedPayslip.employee?.employee_code}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-xs">Department</p>
                <p className="font-medium text-slate-800">{selectedPayslip.employee?.department}</p>
              </div>
              <div>
                <p className="text-slate-400 text-xs">Designation</p>
                <p className="font-medium text-slate-800">{selectedPayslip.employee?.designation}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                <h3 className="font-semibold text-slate-900 border-b border-slate-100 pb-2">
                  Earnings
                </h3>
                <div className="flex justify-between">
                  <span className="text-slate-500">Basic Salary</span>
                  <span className="font-medium">
                    {formatCurrency(selectedPayslip.earnings?.basic_salary)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Allowances</span>
                  <span className="font-medium">
                    {formatCurrency(selectedPayslip.earnings?.allowances)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    Overtime ({selectedPayslip.attendance?.overtime_hours} hrs)
                  </span>
                  <span className="font-medium">
                    {formatCurrency(selectedPayslip.earnings?.overtime_pay)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 font-bold text-slate-900">
                  <span>Gross Salary</span>
                  <span>{formatCurrency(selectedPayslip.earnings?.gross_salary)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                <h3 className="font-semibold text-slate-900 border-b border-slate-100 pb-2">
                  Deductions
                </h3>
                <div className="flex justify-between">
                  <span className="text-slate-500">Income Tax</span>
                  <span className="font-medium text-rose-600">
                    -{formatCurrency(selectedPayslip.deductions?.tax_deduction)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Provident Fund (PF)</span>
                  <span className="font-medium text-rose-600">
                    -{formatCurrency(selectedPayslip.deductions?.pf_deduction)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Other Deductions</span>
                  <span className="font-medium text-rose-600">
                    -{formatCurrency(selectedPayslip.deductions?.other_deductions)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Unpaid Leave</span>
                  <span className="font-medium text-rose-600">
                    -{formatCurrency(selectedPayslip.deductions?.unpaid_leave_deduction)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 font-bold text-rose-700">
                  <span>Total Deductions</span>
                  <span>-{formatCurrency(selectedPayslip.deductions?.total_deductions)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedPayslip(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => downloadPayslipPdf(selectedPayslip)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Download className="h-4 w-4" />
                Download PDF Payslip
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
