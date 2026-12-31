/**
 * Central error handling middleware
 * Catches any errors thrown in route handlers via next(err)
 */
function errorHandler(err, req, res, next) {
  // PostgreSQL error codes in class 22 mean a value it cannot store, such as text with a null character.
  if (/^22...$/.test(err.code)) {
    return res.status(400).json({ success: false, message: 'The request contains a value that cannot be stored.' });
  }

  // A foreign key failed: the signed-in account was deleted while its request was running.
  if (err.code === '23503') {
    return res.status(409).json({ success: false, message: 'This account no longer exists.' });
  }

  const statusCode = err.statusCode || err.status || 500;
  if (statusCode >= 500) console.error(`[Error] ${req.method} ${req.path}:`, err);

  const message = err.expose || statusCode < 500
    ? err.message
    : 'An unexpected error occurred. Please try again later.';

  return res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}

/**
 * 404 catch-all
 */
function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.path} not found.`,
  });
}

module.exports = { errorHandler, notFoundHandler };
