const RecordModel = require('../models/record.model');

class DashboardService {
  constructor(db) {
    this.recordModel = new RecordModel(db);
  }

  getSummary(filters) {
    return this.recordModel.getSummary(filters);
  }

  async getCategoryBreakdown(filters) {
    const rows = await this.recordModel.getCategoryBreakdown(filters);

    // Group into income and expense buckets for easier frontend consumption
    const grouped = { income: [], expense: [] };
    for (const row of rows) {
      grouped[row.type].push({ category: row.category, total: row.total, count: row.count });
    }
    return grouped;
  }

  getMonthlyTrends(filters) {
    return this.recordModel.getMonthlyTrends(filters);
  }

  getRecentActivity(limit) {
    return this.recordModel.getRecentActivity(limit);
  }

  async getFullDashboard(filters) {
    const [summary, categoryBreakdown, monthlyTrends, recentActivity] = await Promise.all([
      this.getSummary(filters),
      this.getCategoryBreakdown(filters),
      this.getMonthlyTrends(filters),
      this.getRecentActivity(5),
    ]);
    return { summary, categoryBreakdown, monthlyTrends, recentActivity };
  }
}

module.exports = DashboardService;
