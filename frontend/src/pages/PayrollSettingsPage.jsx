import { Save, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../hooks/useToast';
import { api } from '../services/apiClient';

export default function PayrollSettingsPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    company_name: 'OPMS Technologies Pvt. Ltd.',
    tax_percentage: '10',
    pf_percentage: '12',
    default_allowances: '3500',
    other_deductions: '500',
    overtime_rate: '400',
    working_days_per_month: '22',
  });

  useEffect(() => {
    api
      .get('/payroll/settings')
      .then((res) => {
        if (res.data) {
          setForm({
            company_name: res.data.company_name || 'OPMS Technologies Pvt. Ltd.',
            tax_percentage: String(res.data.tax_percentage ?? 10),
            pf_percentage: String(res.data.pf_percentage ?? 12),
            default_allowances: String(res.data.default_allowances ?? 3500),
            other_deductions: String(res.data.other_deductions ?? 500),
            overtime_rate: String(res.data.overtime_rate ?? 400),
            working_days_per_month: String(res.data.working_days_per_month ?? 22),
          });
        }
      })
      .catch((err) => toast.error(err.message || 'Failed to load payroll settings'))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/payroll/settings', {
        company_name: form.company_name,
        tax_percentage: Number(form.tax_percentage),
        pf_percentage: Number(form.pf_percentage),
        default_allowances: Number(form.default_allowances),
        other_deductions: Number(form.other_deductions),
        overtime_rate: Number(form.overtime_rate),
        working_days_per_month: Number(form.working_days_per_month),
      });
      toast.success('Payroll configuration saved to Supabase');
    } catch (err) {
      toast.error(err.message || 'Failed to update payroll settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading payroll settings..." />;

  return (
    <div className="max-w-3xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Payroll Settings</h1>
        <p className="text-sm text-slate-500">
          Configure global tax, provident fund, overtime rates, and working days used in salary calculations
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
          <Settings className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Salary & Deduction Rules</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label htmlFor="cfg-company" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Organization / Company Name (Appears on Payslips)
            </label>
            <input
              id="cfg-company"
              required
              value={form.company_name}
              onChange={(e) => setForm({ ...form, company_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cfg-tax" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Income Tax Percentage (% of Gross)
            </label>
            <input
              id="cfg-tax"
              type="number"
              min="0"
              max="100"
              step="0.1"
              required
              value={form.tax_percentage}
              onChange={(e) => setForm({ ...form, tax_percentage: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="cfg-pf" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Provident Fund (PF) Percentage (% of Basic)
            </label>
            <input
              id="cfg-pf"
              type="number"
              min="0"
              max="100"
              step="0.1"
              required
              value={form.pf_percentage}
              onChange={(e) => setForm({ ...form, pf_percentage: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="cfg-allow" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Default Monthly Allowances (INR)
            </label>
            <input
              id="cfg-allow"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.default_allowances}
              onChange={(e) => setForm({ ...form, default_allowances: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="cfg-other" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Other Standard Deductions (INR)
            </label>
            <input
              id="cfg-other"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.other_deductions}
              onChange={(e) => setForm({ ...form, other_deductions: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="cfg-ot" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Overtime Rate (INR per Hour)
            </label>
            <input
              id="cfg-ot"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.overtime_rate}
              onChange={(e) => setForm({ ...form, overtime_rate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="cfg-days" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Working Days Per Month
            </label>
            <input
              id="cfg-days"
              type="number"
              min="1"
              max="31"
              required
              value={form.working_days_per_month}
              onChange={(e) => setForm({ ...form, working_days_per_month: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
}
