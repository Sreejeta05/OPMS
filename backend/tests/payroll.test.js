import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateEmployeePayroll } from '../src/services/payrollCalculator.js';

const baseConfig = {
  company_name: 'OPMS Technologies Pvt. Ltd.',
  tax_percentage: 10,
  pf_percentage: 12,
  default_allowances: 3000,
  other_deductions: 500,
  overtime_rate: 400,
  working_days_per_month: 22,
};

const sampleEmployee = {
  id: 'emp-1',
  employee_code: 'EMP-1001',
  name: 'Aarav Mehta',
  designation: 'Senior Engineer',
  departments: { name: 'Engineering' },
  basic_salary: 66000,
  allowances: 6000,
};

test('calculateEmployeePayroll computes exact gross, deductions, and net with overtime', () => {
  const result = calculateEmployeePayroll({
    employee: sampleEmployee,
    config: baseConfig,
    attendanceRecords: [
      { date: '2026-10-01', status: 'Present', overtime_hours: 2 },
      { date: '2026-10-02', status: 'Present', overtime_hours: 3 },
    ],
    approvedLeaves: [],
    payrollMonth: '2026-10',
  });

  // Basic 66000 + Allowances 6000 + OT (5 * 400 = 2000) = 74000
  assert.equal(result.overtime_hours, 5);
  assert.equal(result.overtime_pay, 2000);
  assert.equal(result.gross_salary, 74000);

  // Tax 10% of 74000 = 7400; PF 12% of 66000 = 7920; Other = 500; Unpaid = 0
  assert.equal(result.tax_deduction, 7400);
  assert.equal(result.pf_deduction, 7920);
  assert.equal(result.other_deductions, 500);
  assert.equal(result.unpaid_leave_deduction, 0);
  assert.equal(result.total_deductions, 15820);
  assert.equal(result.net_salary, 58180);
});

test('calculateEmployeePayroll deducts absent and approved unpaid leave without double counting overlapping dates', () => {
  const result = calculateEmployeePayroll({
    employee: sampleEmployee,
    config: baseConfig,
    attendanceRecords: [
      { date: '2026-10-05', status: 'Absent', overtime_hours: 0 },
      { date: '2026-10-06', status: 'Absent', overtime_hours: 0 }, // overlaps unpaid leave
      { date: '2026-10-07', status: 'On Leave', overtime_hours: 0 }, // paid sick leave
    ],
    approvedLeaves: [
      {
        status: 'Approved',
        leave_type: 'Unpaid',
        start_date: '2026-10-06',
        end_date: '2026-10-06',
      },
      {
        status: 'Approved',
        leave_type: 'Sick',
        start_date: '2026-10-07',
        end_date: '2026-10-07',
      },
    ],
    payrollMonth: '2026-10',
  });

  // Per-day basic = 66000 / 22 = 3000. 1 absent (Oct 5) + 1 unpaid (Oct 6) = 2 unpaid days => 6000 deduction
  assert.equal(result.absent_days, 1);
  assert.equal(result.unpaid_leave_days, 1);
  assert.equal(result.paid_leave_days, 1);
  assert.equal(result.unpaid_leave_deduction, 6000);
});

test('calculateEmployeePayroll clamps net salary to zero if deductions exceed gross', () => {
  const result = calculateEmployeePayroll({
    employee: { ...sampleEmployee, basic_salary: 1000, allowances: 0 },
    config: { ...baseConfig, other_deductions: 5000 },
    attendanceRecords: [],
    approvedLeaves: [],
    payrollMonth: '2026-10',
  });

  assert.equal(result.net_salary, 0);
});
