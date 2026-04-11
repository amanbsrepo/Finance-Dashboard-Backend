const { badRequest } = require('../utils/response');

/**
 * Validates req.body against a Zod schema.
 * Automatically strips unknown fields.
 */
function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.errors.map(e => ({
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
      const errors = result.error.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message,
      }));
      return badRequest(res, 'Invalid query parameters', errors);
    }
    req.query = result.data;
    next();
  };
}

module.exports = { validateBody, validateQuery };
