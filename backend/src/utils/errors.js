export class AppError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function mapSupabaseError(error, fallbackMessage = 'Database request failed') {
  if (!error) return new AppError(fallbackMessage, 500);
  if (error instanceof AppError) return error;

  // PostgreSQL unique constraint violation
  if (error.code === '23505') {
    return new AppError(error.message || 'Duplicate record already exists', 409);
  }
  // PostgreSQL foreign key / check violation
  if (error.code === '23503' || error.code === '23514' || error.code === '22P02') {
    return new AppError(error.message || 'Invalid reference or input constraint', 400);
  }
  // PostgREST single row not found
  if (error.code === 'PGRST116') {
    return new AppError('Requested record was not found', 404);
  }
  // PostgREST missing table in schema cache (schema not yet applied)
  if (error.code === 'PGRST205') {
    return new AppError(
      `Database table missing (${error.message}). Run supabase_upgrade_existing.sql and supabase_schema.sql in Supabase SQL Editor.`,
      503
    );
  }
  // RLS policy / permission violation
  if (error.code === '42501') {
    return new AppError(
      error.message
        ? `Permission denied (${error.message}). Check Supabase RLS policies.`
        : 'You do not have permission to perform this action',
      403
    );
  }

  return new AppError(error.message || fallbackMessage, 400);
}
