import { ArrowLeft, Briefcase, Building2, Landmark, Mail, Phone, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LoadingSpinner } from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { api } from '../services/apiClient';
import { formatCurrency, formatDate, formatMonthLabel } from '../services/formatters';

export default function EmployeeProfilePage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/employees/${id}`)
      .then((res) => setEmployee(res.data))
      .catch((err) => toast.error(err.message || 'Could not load employee profile'))
      .finally(() => setLoading(false));
  }, [id, toast]);

  if (loading) return <LoadingSpinner label="Loading employee profile..." />;

  if (!employee) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-slate-600">Employee profile could not be loaded.</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-indigo-600">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {isAdmin && (
        <Link
          to="/employees"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Employees
        </Link>
      )}

      {/* Header Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-bold text-white">
              {employee.name?.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-slate-900">{employee.name}</h1>
                <StatusBadge status={employee.employment_status} />
              </div>
              <p className="text-sm text-slate-500 mt-0.5">
                {employee.employee_code} • {employee.designation}
              </p>
            </div>
          </div>
          <div className="text-sm text-slate-600 sm:text-right">
            <p className="text-xs text-slate-400">Joined On</p>
            <p className="font-semibold text-slate-800">{formatDate(employee.joining_date)}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-100 pt-5 text-sm">
          <div className="flex items-center gap-2.5 text-slate-600">
            <Mail className="h-4 w-4 text-slate-400" />
            <span>{employee.email}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600">
            <Phone className="h-4 w-4 text-slate-400" />
            <span>{employee.phone}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600">
            <Building2 className="h-4 w-4 text-slate-400" />
            <span>{employee.departments?.name || 'General'}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600">
            <Briefcase className="h-4 w-4 text-slate-400" />
            <span>{employee.designation}</span>
          </div>
        </div>
      </div>

      {/* Compensation & Bank */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-4">
            <Wallet className="h-4 w-4 text-indigo-600" />
            Compensation Structure
          </h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Basic Salary</dt>
              <dd className="font-semibold text-slate-900">{formatCurrency(employee.basic_salary)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Monthly Allowances</dt>
              <dd className="font-semibold text-slate-900">{formatCurrency(employee.allowances)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3">
              <dt className="font-medium text-slate-700">Base Gross Package</dt>
              <dd className="font-bold text-indigo-600">
                {formatCurrency(Number(employee.basic_salary) + Number(employee.allowances || 0))}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-4">
            <Landmark className="h-4 w-4 text-indigo-600" />
            Bank Account Details
          </h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Bank Name</dt>
              <dd className="font-medium text-slate-900">{employee.bank_name || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Account Number</dt>
              <dd className="font-mono text-slate-900">{employee.bank_account_number || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">IFSC / Routing</dt>
              <dd className="font-mono text-slate-900">{employee.bank_ifsc || '-'}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Recent Payroll & Attendance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-3">Recent Payroll History</h2>
          {(employee.recent_payrolls || []).length === 0 ? (
            <p className="text-sm text-slate-400 py-4">No payroll records yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {employee.recent_payrolls.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">{formatMonthLabel(p.payroll_month)}</p>
                    <p className="text-xs text-slate-500">
                      Gross: {formatCurrency(p.gross_salary)} • Deductions: {formatCurrency(p.total_deductions)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">{formatCurrency(p.net_salary)}</p>
                    <StatusBadge status={p.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-3">Recent Attendance</h2>
          {(employee.recent_attendance || []).length === 0 ? (
            <p className="text-sm text-slate-400 py-4">No attendance marked yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {employee.recent_attendance.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">{formatDate(a.date)}</p>
                    <p className="text-xs text-slate-500">Overtime: {a.overtime_hours} hrs</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
