import express from 'express';
import {
  getEventParticipationTrends,
  getClubAnalytics,
  getResourceUtilizationAnalytics,
  getBudgetAnalytics,
  getDashboardOverview,
  exportAnalyticsToCSV,
  exportAnalyticsToExcel,
  getDepartmentalAnalytics
} from '../controllers/analyticsController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

// All analytics endpoints require admin authentication
router.use(authenticate, authorize('admin'));

// Dashboard Overview
router.get('/dashboard/overview', getDashboardOverview);

// Event Analytics
router.get('/events/participation-trends', getEventParticipationTrends);

// Club Analytics
router.get('/clubs/analytics', getClubAnalytics);
router.get('/clubs/:clubId/analytics', getClubAnalytics);

// Resource Analytics
router.get('/resources/utilization', getResourceUtilizationAnalytics);
router.get('/resources/:resourceId/utilization', getResourceUtilizationAnalytics);

// Budget Analytics
router.get('/budget/analysis', getBudgetAnalytics);

// Departmental Analytics
router.get('/departments/analytics', getDepartmentalAnalytics);

// Export endpoints
router.get('/export/csv', exportAnalyticsToCSV);
router.get('/export/excel', exportAnalyticsToExcel);

export default router;
