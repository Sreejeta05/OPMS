const STATUS_STYLES = {
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Present: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Paid: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',

  Pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Processed: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  'On Leave': 'bg-sky-50 text-sky-700 ring-sky-600/20',

  Inactive: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  Absent: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  Rejected: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  Failed: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  Terminated: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

export default function StatusBadge({ status }) {
  const cls =
    STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}
    >
      {status}
    </span>
  );
}
