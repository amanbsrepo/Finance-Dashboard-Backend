/**
 * Central error handling middleware
 * Catches any errors thrown in route handlers via next(err)
 */
function errorHandler(err, req, res, next) {
  // SQLite constraint violations
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({
      success: false,
      message: 'A record with this value already exists.',
    });
  }

  if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return res.status(400).json({
      success: false,
      message: 'Referenced resource does not exist.',
    });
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
