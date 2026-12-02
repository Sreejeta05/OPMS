import { AppError } from './errors.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function assertRequired(obj, fields) {
  const missing = fields.filter((field) => {
    const val = obj[field];
    return val === undefined || val === null || String(val).trim() === '';
  });
  if (missing.length > 0) {
    throw new AppError(`Missing required field(s): ${missing.join(', ')}`, 400);
  }
}

export function assertEmail(email) {
  if (!EMAIL_RE.test(String(email || '').trim())) {
    throw new AppError('Please provide a valid email address', 400);
  }
}

export function assertDate(dateStr, label = 'date') {
  if (!DATE_RE.test(String(dateStr || '').trim())) {
    throw new AppError(`Invalid ${label} format. Expected YYYY-MM-DD`, 400);
  }
}

export function assertPayrollMonth(monthStr) {
  if (!MONTH_RE.test(String(monthStr || '').trim())) {
    throw new AppError('Invalid payroll_month format. Expected YYYY-MM', 400);
  }
}

export function toNumber(value, fieldName, { min = 0, max = Infinity } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new AppError(`${fieldName} must be a valid number between ${min} and ${max}`, 400);
  }
  return num;
}

export function getMonthDateRange(payrollMonth) {
  assertPayrollMonth(payrollMonth);
  const [year, month] = payrollMonth.split('-').map(Number);
  const startDate = `${payrollMonth}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const endDate = `${payrollMonth}-${String(lastDay).padStart(2, '0')}`;
  return { startDate, endDate, daysInMonth: lastDay };
}

export function countDaysInclusive(startStr, endStr) {
  assertDate(startStr, 'start_date');
  assertDate(endStr, 'end_date');
  const start = new Date(`${startStr}T00:00:00Z`);
  const end = new Date(`${endStr}T00:00:00Z`);
  if (end < start) {
    throw new AppError('end_date must be on or after start_date', 400);
  }
  return Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
}
