const { Router } = require('express');
const AuditModel = require('../models/audit.model');
const { createAuthenticate, authorize } = require('../middleware/auth.middleware');
const { validateQuery } = require('../middleware/validate.middleware');
const { success } = require('../utils/response');
const { auditQuerySchema } = require('../utils/validators');

function createAuditRouter(db) {
  const router = Router();
  const auditModel = new AuditModel(db);

  /**
   * @route  GET /api/audit-logs
   * @desc   Who changed what, newest first
   * @access Admin only
   */
  router.get('/', createAuthenticate(db), authorize('admin'), validateQuery(auditQuerySchema), async (req, res, next) => {
    try {
      return success(res, await auditModel.findAll(req.query), 'Audit log fetched successfully');
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = createAuditRouter;
