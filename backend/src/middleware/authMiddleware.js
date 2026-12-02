import { createPublicClient, createScopedClient } from '../config/supabase.js';
import { AppError } from '../utils/errors.js';

export function createAuthMiddleware(supabaseFactory = { createPublicClient, createScopedClient }) {
  return async function authenticate(req, res, next) {
    try {
      const authHeader = req.headers.authorization || '';
      if (!authHeader.startsWith('Bearer ')) {
        throw new AppError('Authentication required. Missing Bearer token.', 401);
      }

      const token = authHeader.slice(7).trim();
      if (!token) {
        throw new AppError('Authentication required. Empty Bearer token.', 401);
      }

      const publicClient = supabaseFactory.createPublicClient();
      const { data: userData, error: userError } = await publicClient.auth.getUser(token);

      if (userError || !userData?.user) {
        throw new AppError('Invalid or expired authentication token.', 401);
      }

      const scopedClient = supabaseFactory.createScopedClient(token);
      const authUser = userData.user;

      // Load profile from profiles table
      let { data: profile, error: profileError } = await scopedClient
        .from('profiles')
        .select('id, full_name, email, role, employee_id')
        .eq('id', authUser.id)
        .maybeSingle();

      if (profileError) {
        // 42501 = RLS / permission denied — the old migration's policies that
        // queried auth.users directly are still active.  Give a clear setup message.
        if (profileError.code === '42501') {
          throw new AppError(
            'Database setup required: run opms_complete_fix.sql in your Supabase SQL Editor, then refresh.',
            503
          );
        }
        // PGRST205 = profiles table does not exist yet
        if (profileError.code === 'PGRST205') {
          throw new AppError(
            'Database tables not created yet: run opms_complete_fix.sql in your Supabase SQL Editor, then refresh.',
            503
          );
        }
        throw new AppError(`Failed to load user profile: ${profileError.message}`, 500);
      }

      // Auto-create a profile row if the user signed up before the trigger was installed
      if (!profile) {
        const fallbackName =
          authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'User';

        const { data: insertedProfile, error: insertError } = await scopedClient
          .from('profiles')
          .insert({
            id: authUser.id,
            full_name: fallbackName,
            email: authUser.email,
            role: 'employee',
          })
          .select('id, full_name, email, role, employee_id')
          .single();

        if (insertError) {
          // Profile insert failed — still let the user through with a minimal in-memory profile
          // so they aren't completely locked out. Role defaults to 'employee'.
          console.warn('[OPMS Auth] Could not auto-create profile for', authUser.email, '—', insertError.message);
          profile = {
            id: authUser.id,
            full_name: fallbackName,
            email: authUser.email,
            role: 'employee',
            employee_id: null,
          };
        } else {
          profile = insertedProfile;
        }
      }

      // Resolve linked employee record if available
      let employeeId = profile.employee_id || null;
      if (!employeeId && authUser.email) {
        const { data: empRow } = await scopedClient
          .from('employees')
          .select('id')
          .ilike('email', authUser.email)
          .maybeSingle();
        if (empRow?.id) {
          employeeId = empRow.id;
        }
      }

      req.supabase = scopedClient;
      req.accessToken = token;
      req.user = {
        id: authUser.id,
        email: authUser.email,
        full_name: profile.full_name,
        role: profile.role || 'employee',
        employee_id: employeeId,
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError('Admin/HR privileges are required for this action.', 403));
  }
  next();
}
