import { Router } from 'express';
import {
  getAttendance,
  markAttendance,
  updateAttendance,
} from '../controllers/attendanceController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();
router.get('/', getAttendance);
router.post('/', requireAdmin, markAttendance);
router.put('/:id', requireAdmin, updateAttendance);

export default router;
