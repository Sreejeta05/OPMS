import {
  CalendarOff,
  CreditCard,
  TrendingDown,
  Users,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LoadingSpinner } from '../components/LoadingSpinner';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { api } from '../services/apiClient';
import { formatCurrency, formatDate, formatMonthLabel } from '../services/formatters';

const PIE_COLORS = ['#4f46e5', '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899'];

export default function DashboardPage() {
  const { isAdmin, profile } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFetchError(null);
    api
      .get('/dashboard/summary')
      .then((res) => {
        if (active) {
          setData(res.data);
          setFetchError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setData(null);
          setFetchError(err.message || 'Failed to load dashboard metrics');
          toast.error(err.message || 'Failed to load dashboard metrics');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  // Re-fetch whenever the user navigates to the Dashboard
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, toast]);

  if (loading) return <LoadingSpinner label="Loading dashboard metrics..." />;

  // If we got an error from the API (not just empty data), show a clear error state
  if (fetchError && !data) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-6 py-8 max-w-lg w-full">
          <p className="text-base font-semibold text-rose-700 mb-2">Dashboard could not load</p>
          <p className="text-sm text-rose-600">{fetchError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const summary = data?.summary ?? {
    totalEmployees: 0,
    totalPayroll: 0,
    totalDeductions: 0,
    pendingLeaveRequests: 0,
  };
  const charts = data?.charts ?? {
    monthlyPayroll: [],
    departmentDistribution: [],
    attendanceOverview: [],
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {profile?.full_name || 'User'}
          </h1>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? 'Organization-wide payroll, attendance, and workforce overview'
              : 'Your personal salary, attendance, and leave overview'}
          </p>
        </div>
        {isAdmin && (
          <Link
            to="/payroll/process"
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            Run Monthly Payroll
          </Link>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={isAdmin ? 'Total Employees' : 'Active Profile'}
          value={summary.totalEmployees}
          subtitle={isAdmin ? 'Registered staff members' : 'Linked employee record'}
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Total Payroll"
          value={formatCurrency(summary.totalPayroll)}
          subtitle="Cumulative net salary disbursed"
          icon={Wallet}
          accent="emerald"
        />
        <StatCard
          title="Total Deductions"
          value={formatCurrency(summary.totalDeductions)}
          subtitle="Tax, PF, and unpaid leave"
          icon={TrendingDown}
          accent="violet"
        />
        <StatCard
          title="Pending Leave Requests"
          value={summary.pendingLeaveRequests}
          subtitle="Awaiting HR review"
          icon={CalendarOff}
          accent="amber"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Monthly Payroll Overview */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Monthly Payroll Overview</h2>
              <p className="text-xs text-slate-500">Gross vs. Net salary & deductions by month</p>
            </div>
          </div>
          <div className="h-72 w-full">
            {charts.monthlyPayroll.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No payroll records processed yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.monthlyPayroll}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(val) => formatCurrency(val)}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="gross" name="Gross Salary" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="net" name="Net Salary" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="deductions" name="Deductions" fill="#a855f7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Department Distribution */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Department Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Employees across departments</p>
          <div className="h-72 w-full">
            {charts.departmentDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No employee data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.departmentDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={3}
                  >
                    {charts.departmentDistribution.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Attendance Overview Chart */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Attendance Overview</h2>
        <p className="text-xs text-slate-500 mb-4">Daily attendance breakdown across recent dates</p>
        <div className="h-64 w-full">
          {charts.attendanceOverview.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              No attendance records marked yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.attendanceOverview}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Present" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                <Bar dataKey="On Leave" stackId="a" fill="#0ea5e9" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Absent" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Activity & Status Sections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Payroll Activity */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Payroll Activity</h2>
            <Link to="/payslips" className="text-xs font-semibold text-indigo-600 hover:underline">
              View Payslips
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentPayrollActivity || []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No recent payroll entries</p>
            ) : (
              data.recentPayrollActivity.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{item.employees?.name || 'Employee'}</p>
                    <p className="text-xs text-slate-500">
                      {formatMonthLabel(item.payroll_month)} • {item.employees?.employee_code}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">{formatCurrency(item.net_salary)}</p>
                    <StatusBadge status={item.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Employees */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Employees</h2>
            {isAdmin && (
              <Link to="/employees" className="text-xs font-semibold text-indigo-600 hover:underline">
                Manage All
              </Link>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentEmployees || []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No employee records found</p>
            ) : (
              data.recentEmployees.map((emp) => (
                <div key={emp.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <Link
                      to={`/employees/${emp.id}`}
                      className="font-medium text-slate-900 hover:text-indigo-600"
                    >
                      {emp.name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {emp.designation} • {emp.departments?.name || 'General'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-slate-500">{emp.employee_code}</p>
                    <StatusBadge status={emp.employment_status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pending Leave Requests */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Pending Leave Requests</h2>
            <Link to="/leaves" className="text-xs font-semibold text-indigo-600 hover:underline">
              Review All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.pendingLeaves || []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No pending leave requests</p>
            ) : (
              data.pendingLeaves.map((leave) => (
                <div key={leave.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">
                      {leave.employees?.name || 'Employee'} ({leave.leave_type})
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDate(leave.start_date)} to {formatDate(leave.end_date)} ({leave.total_days}d)
                    </p>
                  </div>
                  <StatusBadge status={leave.status} />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Payroll / Payment Status */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-indigo-600" />
              Payroll Payment Status
            </h2>
            <Link to="/payments" className="text-xs font-semibold text-indigo-600 hover:underline">
              View Payments
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.paymentStatuses || []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No payment records found</p>
            ) : (
              data.paymentStatuses.map((pay) => (
                <div key={pay.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{pay.employees?.name || 'Employee'}</p>
                    <p className="text-xs text-slate-500">
                      {formatMonthLabel(pay.payroll_month)} • {pay.transaction_ref || 'Awaiting transfer'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">{formatCurrency(pay.amount)}</p>
                    <StatusBadge status={pay.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
