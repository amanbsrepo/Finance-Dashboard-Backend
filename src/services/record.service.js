const RecordModel = require('../models/record.model');

class RecordService {
  constructor(db = null) {
    this.recordModel = new RecordModel(db);
  }

  getAll(filters) {
    return this.recordModel.findAll(filters);
  }

  getById(id) {
    const record = this.recordModel.findById(id);
    if (!record) {
      const err = new Error('Financial record not found.');
      err.statusCode = 404;
      err.expose = true;
      throw err;
    }
    return record;
  }

  create(data, userId) {
    return this.recordModel.create({ ...data, created_by: userId });
  }

  update(id, fields) {
    this.getById(id); // throws 404 if not exists
    return this.recordModel.update(id, fields);
  }

  delete(id) {
    const exists = this.recordModel.findById(id);
    if (!exists) {
      const err = new Error('Financial record not found.');
      err.statusCode = 404;
      err.expose = true;
      throw err;
    }
    return this.recordModel.softDelete(id);
  }
}

module.exports = RecordService;
