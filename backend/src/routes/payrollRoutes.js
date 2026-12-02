import { Router } from 'express';
import {
  calculatePayroll,
  getPayrollRecords,
  getPayrollSettings,
  processPayroll,
  updatePayrollSettings,
} from '../controllers/payrollController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();
router.get('/settings', getPayrollSettings);
router.put('/settings', requireAdmin, updatePayrollSettings);
router.post('/calculate', requireAdmin, calculatePayroll);
router.post('/process', requireAdmin, processPayroll);
router.get('/records', getPayrollRecords);

export default router;
