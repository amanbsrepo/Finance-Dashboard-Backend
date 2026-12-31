const { Router } = require('express');
const DashboardController = require('../controllers/dashboard.controller');
const { createAuthenticate, authorize } = require('../middleware/auth.middleware');
const { validateQuery } = require('../middleware/validate.middleware');
const { activityQuerySchema, dashboardQuerySchema } = require('../utils/validators');

function createDashboardRouter(db = null) {
  const router = Router();
  const ctrl = new DashboardController(db);

  // All dashboard routes require authentication + at least analyst role
  router.use(createAuthenticate(db));
  router.use(authorize('analyst', 'admin'));

  /**
   * @route  GET /api/dashboard
   * @desc   Full dashboard: summary + categories + trends + recent activity
   * @access Analyst, Admin
   */
  router.get('/', validateQuery(dashboardQuerySchema), ctrl.getOverview);

  /**
   * @route  GET /api/dashboard/summary
   * @desc   Total income, expenses, net balance
   * @access Analyst, Admin
   */
  router.get('/summary', validateQuery(dashboardQuerySchema), ctrl.getSummary);

  /**
   * @route  GET /api/dashboard/categories
   * @desc   Breakdown of totals by category and type
   * @access Analyst, Admin
   */
  router.get('/categories', validateQuery(dashboardQuerySchema), ctrl.getCategoryBreakdown);

  /**
   * @route  GET /api/dashboard/trends
   * @desc   Monthly income vs expense trends
   * @access Analyst, Admin
   */
  router.get('/trends', validateQuery(dashboardQuerySchema), ctrl.getMonthlyTrends);

  /**
   * @route  GET /api/dashboard/activity
   * @desc   Most recent financial records
   * @access Analyst, Admin
   */
  router.get('/activity', validateQuery(activityQuerySchema), ctrl.getRecentActivity);

  return router;
}

module.exports = createDashboardRouter;
