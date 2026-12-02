import { Router } from 'express';
import {
  approvePayment,
  getPayments,
  updatePaymentStatus,
} from '../controllers/paymentController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();
router.get('/', getPayments);
router.patch('/:id/approve', requireAdmin, approvePayment);
router.patch('/:id/status', requireAdmin, updatePaymentStatus);

export default router;
