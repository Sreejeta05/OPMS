import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatMonthLabel, formatPdfCurrency } from './formatters';

/**
 * Generates and downloads a clean, professional PDF payslip using jsPDF.
 */
export function downloadPayslipPdf(payslip) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(79, 70, 229); // Indigo-600
  doc.rect(0, 0, pageWidth, 88, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(payslip.company_name || 'OPMS Technologies Pvt. Ltd.', 40, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`SALARY PAYSLIP — ${formatMonthLabel(payslip.payroll_month).toUpperCase()}`, 40, 60);

  doc.setFontSize(10);
  doc.text(`Status: ${payslip.payment?.status || payslip.status}`, pageWidth - 40, 42, {
    align: 'right',
  });
  if (payslip.payment?.transaction_ref) {
    doc.text(`Ref: ${payslip.payment.transaction_ref}`, pageWidth - 40, 58, { align: 'right' });
  }

  // Employee Details Card
  doc.setTextColor(15, 23, 42);
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(40, 108, pageWidth - 80, 96, 6, 6, 'FD');

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Employee Name:', 56, 132);
  doc.text('Employee ID:', 56, 152);
  doc.text('Department:', 56, 172);
  doc.text('Designation:', 56, 192);

  doc.setFont('helvetica', 'normal');
  doc.text(payslip.employee?.name || '-', 155, 132);
  doc.text(payslip.employee?.employee_code || '-', 155, 152);
  doc.text(payslip.employee?.department || '-', 155, 172);
  doc.text(payslip.employee?.designation || '-', 155, 192);

  doc.setFont('helvetica', 'bold');
  doc.text('Payroll Month:', 330, 132);
  doc.text('Working / Present:', 330, 152);
  doc.text('Overtime Hours:', 330, 172);
  doc.text('Bank Account:', 330, 192);

  doc.setFont('helvetica', 'normal');
  doc.text(formatMonthLabel(payslip.payroll_month), 435, 132);
  doc.text(
    `${payslip.attendance?.working_days ?? '-'} / ${payslip.attendance?.present_days ?? '-'} days`,
    435,
    152
  );
  doc.text(`${payslip.attendance?.overtime_hours ?? 0} hrs`, 435, 172);
  doc.text(
    payslip.employee?.bank_account_number
      ? `${payslip.employee.bank_name || ''} • ${payslip.employee.bank_account_number}`
      : '-',
    435,
    192
  );

  // Earnings & Deductions Side-by-Side Table
  autoTable(doc, {
    startY: 224,
    margin: { left: 40, right: 40 },
    head: [['Earnings', 'Amount', 'Deductions', 'Amount']],
    body: [
      [
        'Basic Salary',
        formatPdfCurrency(payslip.earnings?.basic_salary),
        'Income Tax',
        formatPdfCurrency(payslip.deductions?.tax_deduction),
      ],
      [
        'Allowances',
        formatPdfCurrency(payslip.earnings?.allowances),
        'Provident Fund (PF)',
        formatPdfCurrency(payslip.deductions?.pf_deduction),
      ],
      [
        `Overtime Pay (${payslip.attendance?.overtime_hours ?? 0} hrs)`,
        formatPdfCurrency(payslip.earnings?.overtime_pay),
        'Other Deductions',
        formatPdfCurrency(payslip.deductions?.other_deductions),
      ],
      [
        '',
        '',
        `Unpaid Leave (${(payslip.attendance?.absent_days || 0) + (payslip.attendance?.unpaid_leave_days || 0)} days)`,
        formatPdfCurrency(payslip.deductions?.unpaid_leave_deduction),
      ],
      [
        'Gross Salary',
        formatPdfCurrency(payslip.earnings?.gross_salary),
        'Total Deductions',
        formatPdfCurrency(payslip.deductions?.total_deductions),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 10, cellPadding: 8 },
    didParseCell(data) {
      if (data.section === 'body' && data.row.index === 4) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  const finalY = doc.lastAutoTable.finalY + 24;

  // Net Salary Summary Box
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(199, 210, 254);
  doc.roundedRect(40, finalY, pageWidth - 80, 56, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(55, 48, 163);
  doc.text('NET PAYABLE SALARY', 58, finalY + 33);

  doc.setFontSize(16);
  doc.text(formatPdfCurrency(payslip.net_salary), pageWidth - 58, finalY + 34, {
    align: 'right',
  });

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'This is a computer-generated payslip from Online Payroll Management System (OPMS) and does not require a signature.',
    40,
    finalY + 92
  );

  const safeCode = payslip.employee?.employee_code || 'EMP';
  doc.save(`OPMS_Payslip_${safeCode}_${payslip.payroll_month}.pdf`);
}

/**
 * Generates and downloads a tabular PDF report via jsPDF + autoTable.
 */
export function downloadReportPdf({ title, subtitle, columns, rows, filename }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, pageWidth, 64, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(title, 36, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(subtitle || `Generated on ${new Date().toLocaleDateString()}`, 36, 48);

  const head = [columns.map((c) => c.label)];
  const body = rows.map((row) =>
    columns.map((c) => {
      const val = row[c.key];
      if (c.isCurrency) return formatPdfCurrency(val);
      return val ?? '-';
    })
  );

  autoTable(doc, {
    startY: 82,
    margin: { left: 36, right: 36 },
    head,
    body,
    theme: 'striped',
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    styles: { fontSize: 9, cellPadding: 6 },
  });

  doc.save(`${filename}.pdf`);
}
