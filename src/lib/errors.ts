interface DbError {
  code?: string;
  message?: string;
}

/** Messages raised by our own database functions are safe to show users. */
const USER_FACING_CODES = new Set(['P0001', 'P0002', '22023', '54000', '42501', '23505']);

export function friendlyError(error: DbError | null | undefined, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const msg = error.message ?? '';
  if (msg.includes('row-level security') || msg.includes('permission denied')) {
    return 'You do not have permission to do that.';
  }
  if (error.code === '23505') {
    return msg.startsWith('duplicate key') ? 'This has already been submitted.' : msg;
  }
  if (error.code === '23514') return 'Some of the information is not valid. Please check the form.';
  if (error.code && USER_FACING_CODES.has(error.code) && msg) return msg;
  console.error('[db]', error);
  return fallback;
}
