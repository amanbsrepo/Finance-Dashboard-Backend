const RecordModel = require('../models/record.model');

class DashboardService {
  constructor(db = null) {
    this.recordModel = new RecordModel(db);
  }

  getSummary(filters) {
    return this.recordModel.getSummary(filters);
  }

  getCategoryBreakdown(filters) {
    const rows = this.recordModel.getCategoryBreakdown(filters);

    // Group into income and expense buckets for easier frontend consumption
    const grouped = { income: [], expense: [] };
    for (const row of rows) {
      grouped[row.type].push({ category: row.category, total: row.total, count: row.count });
    }
    return grouped;
  }

  getMonthlyTrends(filters) {
    const rows = this.recordModel.getMonthlyTrends(filters);
    return rows.map(r => ({
      month:    r.month,
      income:   r.income,
      expenses: r.expenses,
      net:      r.income - r.expenses,
      count:    r.count,
    }));
  }

  getRecentActivity(limit = 10) {
    return this.recordModel.getRecentActivity(limit);
  }

  getFullDashboard(filters) {
    return {
      summary:            this.getSummary(filters),
      categoryBreakdown:  this.getCategoryBreakdown(filters),
      monthlyTrends:      this.getMonthlyTrends(filters),
      recentActivity:     this.getRecentActivity(5),
    };
  }
}

module.exports = DashboardService;
