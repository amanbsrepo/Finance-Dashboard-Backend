const { Router } = require('express');
const RecordController = require('../controllers/record.controller');
const { createAuthenticate, authorize } = require('../middleware/auth.middleware');
const { requireUuid, validateBody, validateIdempotencyKey, validateQuery } = require('../middleware/validate.middleware');
const { createRecordSchema, updateRecordSchema, recordQuerySchema } = require('../utils/validators');

function createRecordRouter(db) {
  const router = Router();
  const ctrl = new RecordController(db);

  // All record routes require authentication
  router.use(createAuthenticate(db));

  router.param('id', requireUuid);

  /**
   * @route  GET /api/records
   * @desc   List records with optional filters & pagination
   * @access Viewer, Analyst, Admin
   */
  router.get('/', validateQuery(recordQuerySchema), ctrl.getAll);

  /**
   * @route  GET /api/records/:id
   * @desc   Get a single record
   * @access Viewer, Analyst, Admin
   */
  router.get('/:id', ctrl.getById);

  /**
   * @route  POST /api/records
   * @desc   Create a financial record. An Idempotency-Key header makes retries safe.
   * @access Analyst, Admin only
   */
  router.post('/', authorize('analyst', 'admin'), validateIdempotencyKey, validateBody(createRecordSchema), ctrl.create);

  /**
   * @route  PATCH /api/records/:id
   * @desc   Update an existing record
   * @access Analyst, Admin only
   */
  router.patch('/:id', authorize('analyst', 'admin'), validateBody(updateRecordSchema), ctrl.update);

  /**
   * @route  DELETE /api/records/:id
   * @desc   Soft-delete a record
   * @access Admin only
   */
  router.delete('/:id', authorize('admin'), ctrl.delete);

  return router;
}

module.exports = createRecordRouter;
