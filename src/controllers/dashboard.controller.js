const DashboardService = require('../services/dashboard.service');
const { success } = require('../utils/response');

class DashboardController {
  constructor(db = null) {
    this.service = new DashboardService(db);
  }

  getOverview = (req, res, next) => {
    try {
      const data = this.service.getFullDashboard(req.query);
      return success(res, data, 'Dashboard data fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getSummary = (req, res, next) => {
    try {
      const data = this.service.getSummary(req.query);
      return success(res, data, 'Summary fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getCategoryBreakdown = (req, res, next) => {
    try {
      const data = this.service.getCategoryBreakdown(req.query);
      return success(res, data, 'Category breakdown fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getMonthlyTrends = (req, res, next) => {
    try {
      const data = this.service.getMonthlyTrends(req.query);
      return success(res, data, 'Monthly trends fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getRecentActivity = (req, res, next) => {
    try {
      const limit = Number(req.query.limit) || 10;
      const data = this.service.getRecentActivity(limit);
      return success(res, data, 'Recent activity fetched successfully');
    } catch (err) {
      next(err);
    }
  };
}

module.exports = DashboardController;
