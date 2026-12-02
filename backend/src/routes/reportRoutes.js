import { Router } from 'express';
import {
  getAttendanceReport,
  getLeaveReport,
  getPayrollReport,
} from '../controllers/reportController.js';

import { requireAdmin } from '../middleware/authMiddleware.js';
const router = Router();
router.use(requireAdmin);
router.get('/payroll', getPayrollReport);
router.get('/attendance', getAttendanceReport);
router.get('/leave', getLeaveReport);

export default router;
