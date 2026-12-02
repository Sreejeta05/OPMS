# Employee portal integration

Original archive and live database were not modified. Use a staging Supabase project or backup before applying the new migration. Do not rerun the original full schema on a working database.

1. Copy your existing frontend/.env and backend/.env from your original project (excluded from this delivery for credential safety).
2. Review and execute only migrations/20261202_employee_portal.sql in Supabase SQL Editor. It adds nullable address and annual_leave_allowance fields, a contact update RPC, a profile privilege guard and an employee-only leave insertion policy. Existing admin payroll and approval policies are untouched. Requires existing is_admin() and current_employee_id() functions.
3. Set annual_leave_allowance for each employee using the Supabase admin table editor according to your actual HR policy. No default allowance is invented. Usage counts approved paid calendar days in the current year, consistent with the existing inclusive leave date calculation. Attendance totals count recorded days; unrecorded dates are not assumed absent.
4. npm run install:all; npm run dev. Use existing admin login and an employee account linked to its employee record by the existing authentication system. Verify email confirmation and correct profile mapping before testing.

New files: frontend/src/pages/EmployeePortal.jsx, migrations/20261202_employee_portal.sql, this README.
Modified: frontend/src/App.jsx, frontend/src/layouts/DashboardLayout.jsx, frontend/src/pages/LeavesPage.jsx, backend/src/controllers/leaveController.js, backend/src/routes/employeeRoutes.js, backend/src/routes/reportRoutes.js, backend/tests/api.test.js.

Employee routes under /employee; admin routes remain at original paths. Existing payslip PDF and payment pages are reused with existing scoped APIs. Existing attendance supports Present, Absent and On Leave only. No new payroll calculations or tables.

Testing: backend mock integration and payroll unit tests passed (see test log). Changed JSX parsed successfully. Production build blocked by macOS-specific bundled dependencies lacking Linux Rollup binary; reinstall dependencies on your machine and run npm run build. Live database migration, browser UI, RLS and real account workflows have not been verified. Before production, test admin and two employee accounts, cross-account reads and writes (including direct Supabase requests), leave approval/rejection, profile updates, attendance, payroll, payslip download, payments and all admin screens. Do not deploy until these pass.
