const RecordService = require('../services/record.service');
const { success, created } = require('../utils/response');

class RecordController {
  constructor(db) {
    this.service = new RecordService(db);
  }

  getAll = async (req, res, next) => {
    try {
      const result = await this.service.getAll(req.query);
      return success(res, result, 'Records fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getById = async (req, res, next) => {
    try {
      const record = await this.service.getById(req.params.id);
      return success(res, record, 'Record fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  create = async (req, res, next) => {
    try {
      const { record, replayed } = await this.service.create(req.body, req.user.id, req.idempotencyKey);
      if (replayed) res.set('Idempotency-Replayed', 'true');
      return created(res, record, 'Financial record created successfully');
    } catch (err) {
      next(err);
    }
  };

  update = async (req, res, next) => {
    try {
      const record = await this.service.update(req.params.id, req.body, req.user.id);
      return success(res, record, 'Record updated successfully');
    } catch (err) {
      next(err);
    }
  };

  delete = async (req, res, next) => {
    try {
      await this.service.delete(req.params.id, req.user.id);
      return success(res, null, 'Record deleted successfully');
    } catch (err) {
      next(err);
    }
  };
}

module.exports = RecordController;
