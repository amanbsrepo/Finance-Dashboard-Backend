const { badRequest } = require('../utils/response');
const { idempotencyKeySchema } = require('../utils/validators');

/**
 * Validates req.body against a Zod schema.
 * Automatically strips unknown fields.
 */
function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.issues.map(e => ({
        field: e.path.join('.'),
        message: e.message,
      }));
      return badRequest(res, 'Validation failed', errors);
    }
    req.body = result.data; // use the parsed (cleaned) data
    next();
  };
}

/**
 * Validates req.query against a Zod schema.
 */
function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      const errors = result.error.issues.map(e => ({
        field: e.path.join('.'),
        message: e.message,
      }));
      return badRequest(res, 'Invalid query parameters', errors);
    }
    req.query = result.data;
    next();
  };
}

/** Reads the optional Idempotency-Key header into req.idempotencyKey. */
function validateIdempotencyKey(req, res, next) {
  const key = req.get('Idempotency-Key');
  if (key !== undefined && !idempotencyKeySchema.safeParse(key).success) {
    return badRequest(res, 'Idempotency-Key must be 8 to 100 letters, digits, hyphens or underscores.');
  }
  req.idempotencyKey = key;
  next();
}

module.exports = { validateBody, validateIdempotencyKey, validateQuery };
