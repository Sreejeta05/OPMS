import { Router } from 'express';
import {
  createEmployee,
  deleteEmployee,
  getEmployeeById,
  getEmployees,
  updateEmployee,
} from '../controllers/employeeController.js';
import { AppError, asyncHandler, mapSupabaseError } from '../utils/errors.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();
router.get('/', getEmployees);
router.patch('/me/contact', asyncHandler(async (req, res) => {
  if (req.user.role !== 'employee' || !req.user.employee_id) throw new AppError('Linked employee required', 403);
  const { phone, address } = req.body;
  if (Object.keys(req.body).some(k => !['phone','address'].includes(k)) || typeof phone !== 'string' || !phone.trim() || typeof address !== 'string' || phone.length > 50 || address.length > 1000) throw new AppError('Invalid contact details', 400);
  const { data, error } = await req.supabase.rpc('opms_update_my_contact', { p_phone: phone.trim(), p_address: address.trim() });
  if (error) throw mapSupabaseError(error);
  res.json({ success: true, data });
}));
router.get('/:id', getEmployeeById);
router.post('/', requireAdmin, createEmployee);
router.put('/:id', requireAdmin, updateEmployee);
router.delete('/:id', requireAdmin, deleteEmployee);

export default router;
