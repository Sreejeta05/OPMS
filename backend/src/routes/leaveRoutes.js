import { Router } from 'express';
import {
  approveLeaveRequest,
  getLeaveRequests,
  rejectLeaveRequest,
  submitLeaveRequest,
} from '../controllers/leaveController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();
router.get('/', getLeaveRequests);
router.post('/', submitLeaveRequest);
router.patch('/:id/approve', requireAdmin, approveLeaveRequest);
router.patch('/:id/reject', requireAdmin, rejectLeaveRequest);

export default router;
