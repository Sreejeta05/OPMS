import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createApp } from '../src/app.js';

/**
 * Lightweight in-memory Supabase client mock supporting the query builder methods
 * used across OPMS controllers for fast, deterministic end-to-end API testing.
 */
function createMockSupabaseEnv() {
  const db = {
    profiles: [
      {
        id: 'admin-uid',
        full_name: 'Admin User',
        email: 'admin@opms.com',
        role: 'admin',
        employee_id: null,
      },
      {
        id: 'emp-uid',
        full_name: 'Priya Sharma',
        email: 'employee@opms.com',
        role: 'employee',
        employee_id: 'emp-2',
      },
    ],
    departments: [
      { id: 'dept-1', name: 'Engineering', code: 'ENG', description: 'Engineering' },
      { id: 'dept-2', name: 'Finance', code: 'FIN', description: 'Finance' },
    ],
    employees: [
      {
        id: 'emp-1',
        employee_code: 'EMP-1001',
        user_id: null,
        name: 'Aarav Mehta',
        email: 'aarav@opms.com',
        phone: '+91 9876543210',
        department_id: 'dept-1',
        designation: 'Senior Engineer',
        joining_date: '2024-01-15',
        basic_salary: 66000,
        allowances: 6000,
        bank_name: 'HDFC',
        bank_account_number: '123456',
        bank_ifsc: 'HDFC0001',
        employment_status: 'Active',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'emp-2',
        employee_code: 'EMP-1002',
        user_id: 'emp-uid',
        name: 'Priya Sharma',
        email: 'employee@opms.com',
        phone: '+91 9823111209',
        department_id: 'dept-1',
        designation: 'Developer',
        joining_date: '2024-03-10',
        basic_salary: 44000,
        allowances: 4000,
        bank_name: 'ICICI',
        bank_account_number: '654321',
        bank_ifsc: 'ICIC0001',
        employment_status: 'Active',
        created_at: '2026-02-01T00:00:00Z',
      },
    ],
    attendance: [],
    leave_requests: [],
    payroll_configurations: [
      {
        id: 'cfg-1',
        company_name: 'OPMS Technologies Pvt. Ltd.',
        tax_percentage: 10,
        pf_percentage: 12,
        default_allowances: 3000,
        other_deductions: 500,
        overtime_rate: 400,
        working_days_per_month: 22,
        updated_at: '2026-10-01T00:00:00Z',
      },
    ],
    payroll_records: [],
    payments: [],
  };

  function enrichRow(table, row) {
    const copy = { ...row };
    if (table === 'employees') {
      copy.departments = db.departments.find((d) => d.id === row.department_id) || null;
    }
    if (table === 'attendance' || table === 'leave_requests') {
      const emp = db.employees.find((e) => e.id === row.employee_id);
      copy.employees = emp
        ? {
            ...emp,
            departments: db.departments.find((d) => d.id === emp.department_id) || null,
          }
        : null;
    }
    if (table === 'payroll_records') {
      const emp = db.employees.find((e) => e.id === row.employee_id);
      copy.employees = emp
        ? {
            ...emp,
            departments: db.departments.find((d) => d.id === emp.department_id) || null,
          }
        : null;
      copy.payments = db.payments.filter((p) => p.payroll_record_id === row.id);
    }
    if (table === 'payments') {
      const emp = db.employees.find((e) => e.id === row.employee_id);
      copy.employees = emp
        ? {
            ...emp,
            departments: db.departments.find((d) => d.id === emp.department_id) || null,
          }
        : null;
      copy.payroll_records = db.payroll_records.find((r) => r.id === row.payroll_record_id) || null;
    }
    return copy;
  }

  class QueryBuilder {
    constructor(table) {
      this.table = table;
      this.filters = [];
      this.orders = [];
      this.action = 'select';
      this.payload = null;
      this.singleMode = null;
      this.rangeBounds = null;
      this.limitNum = null;
    }

    select() {
      return this;
    }

    insert(payload) {
      this.action = 'insert';
      this.payload = payload;
      return this;
    }

    update(payload) {
      this.action = 'update';
      this.payload = payload;
      return this;
    }

    delete() {
      this.action = 'delete';
      return this;
    }

    eq(col, val) {
      this.filters.push((r) => r[col] === val);
      return this;
    }

    ilike(col, pattern) {
      const clean = String(pattern).replace(/%/g, '').toLowerCase();
      this.filters.push((r) => String(r[col] || '').toLowerCase().includes(clean));
      return this;
    }

    in(col, values) {
      this.filters.push((r) => values.includes(r[col]));
      return this;
    }

    gte(col, val) {
      this.filters.push((r) => r[col] >= val);
      return this;
    }

    lte(col, val) {
      this.filters.push((r) => r[col] <= val);
      return this;
    }

    or(expr) {
      const parts = expr.split(',').map((p) => {
        const [col, , pat] = p.split('.');
        const needle = pat.replace(/%/g, '').toLowerCase();
        return (r) => String(r[col] || '').toLowerCase().includes(needle);
      });
      this.filters.push((r) => parts.some((fn) => fn(r)));
      return this;
    }

    order(col, { ascending = true } = {}) {
      this.orders.push({ col, ascending });
      return this;
    }

    limit(n) {
      this.limitNum = n;
      return this;
    }

    range(from, to) {
      this.rangeBounds = [from, to];
      return this;
    }

    single() {
      this.singleMode = 'single';
      return this;
    }

    maybeSingle() {
      this.singleMode = 'maybeSingle';
      return this;
    }

    then(resolve) {
      resolve(this.execute());
    }

    execute() {
      const rows = db[this.table];

      if (this.action === 'insert') {
        const items = Array.isArray(this.payload) ? this.payload : [this.payload];
        const inserted = [];
        for (const item of items) {
          if (
            this.table === 'attendance' &&
            rows.some((r) => r.employee_id === item.employee_id && r.date === item.date)
          ) {
            return { data: null, error: { code: '23505', message: 'Duplicate attendance' } };
          }
          if (
            this.table === 'payroll_records' &&
            rows.some(
              (r) => r.employee_id === item.employee_id && r.payroll_month === item.payroll_month
            )
          ) {
            return { data: null, error: { code: '23505', message: 'Duplicate payroll' } };
          }
          const created = {
            id: item.id || crypto.randomUUID(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...item,
          };
          rows.push(created);
          inserted.push(enrichRow(this.table, created));
        }
        const resultData = Array.isArray(this.payload) || !this.singleMode ? inserted : inserted[0];
        return { data: resultData, error: null };
      }

      const matching = rows.filter((r) => this.filters.every((fn) => fn(r)));

      if (this.action === 'update') {
        const updated = matching.map((r) => {
          Object.assign(r, this.payload, { updated_at: new Date().toISOString() });
          return enrichRow(this.table, r);
        });
        if (this.singleMode) {
          return { data: updated[0] || null, error: null };
        }
        return { data: updated, error: null };
      }

      if (this.action === 'delete') {
        const deleted = matching.map((r) => enrichRow(this.table, r));
        db[this.table] = rows.filter((r) => !this.filters.every((fn) => fn(r)));
        if (this.singleMode) {
          return { data: deleted[0] || null, error: null };
        }
        return { data: deleted, error: null };
      }

      // Select
      let result = matching.map((r) => enrichRow(this.table, r));
      for (const { col, ascending } of [...this.orders].reverse()) {
        result.sort((a, b) => {
          if (a[col] === b[col]) return 0;
          return (a[col] > b[col] ? 1 : -1) * (ascending ? 1 : -1);
        });
      }

      const totalCount = result.length;
      if (this.rangeBounds) {
        result = result.slice(this.rangeBounds[0], this.rangeBounds[1] + 1);
      } else if (this.limitNum !== null) {
        result = result.slice(0, this.limitNum);
      }

      if (this.singleMode) {
        return { data: result[0] || null, error: null };
      }
      return { data: result, error: null, count: totalCount };
    }
  }

  const supabaseFactory = {
    createPublicClient() {
      return {
        auth: {
          async getUser(token) {
            if (token === 'admin-token') {
              return { data: { user: { id: 'admin-uid', email: 'admin@opms.com' } }, error: null };
            }
            if (token === 'employee-token') {
              return { data: { user: { id: 'emp-uid', email: 'employee@opms.com' } }, error: null };
            }
            return { data: { user: null }, error: { message: 'Invalid token' } };
          },
        },
      };
    },
    createScopedClient() {
      return {
        from(table) {
          return new QueryBuilder(table);
        },
      };
    },
  };

  return { db, supabaseFactory };
}

test('Full OPMS API integration workflow (employees, attendance, leaves, payroll, payslips, payments, reports)', async () => {
  const { supabaseFactory } = createMockSupabaseEnv();
  const app = createApp({ supabaseFactory, disableLogging: true });

  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  async function request(path, { method = 'GET', token = 'admin-token', body } = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const json = await res.json();
    return { status: res.status, json };
  }

  try {
    // 1. Health & Auth checks
    const health = await request('/health', { token: '' });
    assert.equal(health.status, 200);

    const unauth = await request('/employees', { token: '' });
    assert.equal(unauth.status, 401);

    // Employee role blocked from admin employee creation
    const empForbidden = await request('/employees', {
      method: 'POST',
      token: 'employee-token',
      body: {
        employee_code: 'EMP-999',
        name: 'Blocked',
        email: 'blocked@opms.com',
        phone: '1234567890',
        department_id: 'dept-1',
        designation: 'Tester',
        joining_date: '2026-01-01',
        basic_salary: 30000,
      },
    });
    assert.equal(empForbidden.status, 403);

    // 2. Employee CRUD (Create, List/Search, Update, Delete)
    const createdEmp = await request('/employees', {
      method: 'POST',
      body: {
        employee_code: 'EMP-1003',
        name: 'Kabir Nair',
        email: 'kabir@opms.com',
        phone: '+91 9811266403',
        department_id: 'dept-2',
        designation: 'Analyst',
        joining_date: '2026-05-01',
        basic_salary: 50000,
        allowances: 5000,
        bank_name: 'SBI',
        bank_account_number: '99887766',
      },
    });
    assert.equal(createdEmp.status, 201);
    const newEmpId = createdEmp.json.data.id;

    const searchRes = await request('/employees?search=Kabir');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.json.data.length, 1);

    const updatedEmp = await request(`/employees/${newEmpId}`, {
      method: 'PUT',
      body: { designation: 'Senior Analyst', basic_salary: 55000 },
    });
    assert.equal(updatedEmp.status, 200);
    assert.equal(updatedEmp.json.data.designation, 'Senior Analyst');

    // 3. Attendance Marking + Duplicate Guard (409)
    const att1 = await request('/attendance', {
      method: 'POST',
      body: {
        employee_id: 'emp-1',
        date: '2026-11-05',
        status: 'Present',
        overtime_hours: 3,
      },
    });
    assert.equal(att1.status, 201);

    const attDup = await request('/attendance', {
      method: 'POST',
      body: {
        employee_id: 'emp-1',
        date: '2026-11-05',
        status: 'Present',
      },
    });
    assert.equal(attDup.status, 409);

    // 4. Leave Submission (Employee) & Approval (Admin)
    const leaveSubmit = await request('/leaves', {
      method: 'POST',
      token: 'employee-token',
      body: {
        leave_type: 'Unpaid',
        start_date: '2026-11-10',
        end_date: '2026-11-11',
        reason: 'Personal work',
      },
    });
    assert.equal(leaveSubmit.status, 201);
    assert.equal(leaveSubmit.json.data.total_days, 2);
    const leaveId = leaveSubmit.json.data.id;

    const leaveApprove = await request(`/leaves/${leaveId}/approve`, {
      method: 'PATCH',
      body: { admin_comment: 'Approved' },
    });
    assert.equal(leaveApprove.status, 200);
    assert.equal(leaveApprove.json.data.status, 'Approved');

    const adminLeave = await request('/leaves', {method:'POST', body:{}});
    assert.equal(adminLeave.status,403);
    const employeeReport = await request('/reports/payroll', {token:'employee-token'});
    assert.equal(employeeReport.status,403);
    const otherProfile = await request('/employees/emp-1', {token:'employee-token'});
    assert.equal(otherProfile.status,403);
    const invalidContact = await request('/employees/me/contact', {method:'PATCH', token:'employee-token', body:{phone:'123',address:'test',basic_salary:999}});
    assert.equal(invalidContact.status,400);
    const ownLeaves = await request('/leaves', {token:'employee-token'});
    assert.ok(ownLeaves.json.data.some(r=>r.id===leaveId && r.status==='Approved'));

    // 5. Payroll Settings Update
    const settingsUpdate = await request('/payroll/settings', {
      method: 'PUT',
      body: {
        company_name: 'OPMS College Demo Corp',
        tax_percentage: 10,
        pf_percentage: 12,
        default_allowances: 3500,
        other_deductions: 500,
        overtime_rate: 400,
        working_days_per_month: 22,
      },
    });
    assert.equal(settingsUpdate.status, 200);
    assert.equal(settingsUpdate.json.data.company_name, 'OPMS College Demo Corp');

    // 6. Payroll Calculation Preview + Processing + Duplicate Guard
    const preview = await request('/payroll/calculate', {
      method: 'POST',
      body: { payroll_month: '2026-11' },
    });
    assert.equal(preview.status, 200);
    assert.equal(preview.json.data.calculations.length, 3);

    const emp2Preview = preview.json.data.calculations.find((c) => c.employee_id === 'emp-2');
    assert.equal(emp2Preview.unpaid_leave_days, 2);
    assert.equal(emp2Preview.unpaid_leave_deduction, 4000); // 44000 / 22 * 2

    const processed = await request('/payroll/process', {
      method: 'POST',
      body: { payroll_month: '2026-11' },
    });
    assert.equal(processed.status, 201);
    assert.equal(processed.json.data.processed.length, 3);

    const dupProcess = await request('/payroll/process', {
      method: 'POST',
      body: { payroll_month: '2026-11' },
    });
    assert.equal(dupProcess.status, 409);

    // 7. Payslip Generation & Employee Access Scope
    const emp2Payroll = processed.json.data.processed.find((p) => p.employee_id === 'emp-2');
    const emp1Payroll = processed.json.data.processed.find((p) => p.employee_id === 'emp-1');

    const ownPayslip = await request(`/payslips/${emp2Payroll.id}`, {
      token: 'employee-token',
    });
    assert.equal(ownPayslip.status, 200);
    assert.equal(ownPayslip.json.data.company_name, 'OPMS College Demo Corp');

    const otherPayslip = await request(`/payslips/${emp1Payroll.id}`, {
      token: 'employee-token',
    });
    assert.equal(otherPayslip.status, 403);

    // 8. Payment Management (Approve / Mark Paid / Mark Failed)
    const paymentsList = await request('/payments?month=2026-11');
    assert.equal(paymentsList.status, 200);
    assert.equal(paymentsList.json.data.length, 3);

    const paymentId = paymentsList.json.data[0].id;
    const approvePay = await request(`/payments/${paymentId}/approve`, { method: 'PATCH' });
    assert.equal(approvePay.status, 200);
    assert.equal(approvePay.json.data.status, 'Paid');

    const failPay = await request(`/payments/${paymentsList.json.data[1].id}/status`, {
      method: 'PATCH',
      body: { status: 'Failed', notes: 'Invalid IFSC' },
    });
    assert.equal(failPay.status, 200);
    assert.equal(failPay.json.data.status, 'Failed');

    // 9. Reports & Dashboard
    const deptReport = await request('/reports/payroll?type=department&month=2026-11');
    assert.equal(deptReport.status, 200);
    assert.equal(deptReport.json.data.rows.length, 2);

    const attReport = await request('/reports/attendance?month=2026-11');
    assert.equal(attReport.status, 200);
    assert.equal(attReport.json.data.rows.length, 1);

    const leaveReport = await request('/reports/leave');
    assert.equal(leaveReport.status, 200);
    assert.equal(leaveReport.json.data.totals.approved, 1);

    const dashboard = await request('/dashboard/summary');
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.json.data.summary.totalEmployees, 3);

    // 10. Delete Employee
    const delEmp = await request(`/employees/${newEmpId}`, { method: 'DELETE' });
    assert.equal(delEmp.status, 200);
  } finally {
    server.close();
  }
});
