const { badRequest, notFound } = require('../utils/response');
const { idempotencyKeySchema, uuidSchema } = require('../utils/validators');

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

/** For router.param: an id that is not a UUID cannot match any row. */
function requireUuid(req, res, next, id) {
  if (!uuidSchema.safeParse(id).success) return notFound(res);
  next();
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

module.exports = { requireUuid, validateBody, validateIdempotencyKey, validateQuery };
