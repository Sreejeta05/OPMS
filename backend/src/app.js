import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import {
  createPublicClient,
  createScopedClient,
  isSupabaseConfigured,
} from './config/supabase.js';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import employeeRoutes from './routes/employeeRoutes.js';
import leaveRoutes from './routes/leaveRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import payrollRoutes from './routes/payrollRoutes.js';
import payslipRoutes from './routes/payslipRoutes.js';
import reportRoutes from './routes/reportRoutes.js';

export function createApp({
  supabaseFactory = { createPublicClient, createScopedClient },
  disableLogging = false,
} = {}) {
  const app = express();

  const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, true); // Allow local dev origins cleanly
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  if (!disableLogging && process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'OPMS Backend API',
      supabaseConfigured: isSupabaseConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  const authenticate = createAuthMiddleware(supabaseFactory);

  app.use('/api/auth', authenticate, authRoutes);
  app.use('/api/dashboard', authenticate, dashboardRoutes);
  app.use('/api/departments', authenticate, departmentRoutes);
  app.use('/api/employees', authenticate, employeeRoutes);
  app.use('/api/attendance', authenticate, attendanceRoutes);
  app.use('/api/leaves', authenticate, leaveRoutes);
  app.use('/api/payroll', authenticate, payrollRoutes);
  app.use('/api/payslips', authenticate, payslipRoutes);
  app.use('/api/payments', authenticate, paymentRoutes);
  app.use('/api/reports', authenticate, reportRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
