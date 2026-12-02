import { Router } from 'express';
import { downloadPayslip, generatePayslip } from '../controllers/payslipController.js';

const router = Router();
router.get('/:id', generatePayslip);
router.get('/:id/download', downloadPayslip);

export default router;
