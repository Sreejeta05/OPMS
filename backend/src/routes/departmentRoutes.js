import { Router } from 'express';
import { createDepartment, getDepartments } from '../controllers/departmentController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();
router.get('/', getDepartments);
router.post('/', requireAdmin, createDepartment);

export default router;
