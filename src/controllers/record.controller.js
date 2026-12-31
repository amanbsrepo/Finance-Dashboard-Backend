const RecordService = require('../services/record.service');
const { success, created } = require('../utils/response');

class RecordController {
  constructor(db = null) {
    this.service = new RecordService(db);
  }

  getAll = (req, res, next) => {
    try {
      const result = this.service.getAll(req.query);
      return success(res, result, 'Records fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getById = (req, res, next) => {
    try {
      const record = this.service.getById(req.params.id);
      return success(res, record, 'Record fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  create = (req, res, next) => {
    try {
      const { record, replayed } = this.service.create(req.body, req.user.id, req.idempotencyKey);
      if (replayed) res.set('Idempotency-Replayed', 'true');
      return created(res, record, 'Financial record created successfully');
    } catch (err) {
      next(err);
    }
  };

  update = (req, res, next) => {
    try {
      const record = this.service.update(req.params.id, req.body, req.user.id);
      return success(res, record, 'Record updated successfully');
    } catch (err) {
      next(err);
    }
  };

  delete = (req, res, next) => {
    try {
      this.service.delete(req.params.id, req.user.id);
      return success(res, null, 'Record deleted successfully');
    } catch (err) {
      next(err);
    }
  };
}

module.exports = RecordController;
