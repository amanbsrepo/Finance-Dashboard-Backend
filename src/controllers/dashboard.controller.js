const DashboardService = require('../services/dashboard.service');
const { success } = require('../utils/response');

class DashboardController {
  constructor(db) {
    this.service = new DashboardService(db);
  }

  getOverview = async (req, res, next) => {
    try {
      const data = await this.service.getFullDashboard(req.query);
      return success(res, data, 'Dashboard data fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getSummary = async (req, res, next) => {
    try {
      const data = await this.service.getSummary(req.query);
      return success(res, data, 'Summary fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getCategoryBreakdown = async (req, res, next) => {
    try {
      const data = await this.service.getCategoryBreakdown(req.query);
      return success(res, data, 'Category breakdown fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getMonthlyTrends = async (req, res, next) => {
    try {
      const data = await this.service.getMonthlyTrends(req.query);
      return success(res, data, 'Monthly trends fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  getRecentActivity = async (req, res, next) => {
    try {
      const data = await this.service.getRecentActivity(req.query.limit);
      return success(res, data, 'Recent activity fetched successfully');
    } catch (err) {
      next(err);
    }
  };
}

module.exports = DashboardController;
