import express from 'express';
import {
  getAnalytics,
  getAllUsers,
  promoteToOrganizer,
  promoteToAdmin,
  demoteAdmin,
  deleteUser,
  getPendingEvents,
  approveEvent,
  rejectEvent,
  getResourceReport,
  getAuditLog
} from '../controllers/adminController.js';
import { authenticate, authorize, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// All admin routes require authentication and admin role
router.use(authenticate);
router.use(authorize('admin'));

// Analytics endpoints
router.get('/analytics', checkPermission('view_analytics'), getAnalytics);
router.get('/audit-log', checkPermission('view_reports'), getAuditLog);
router.get('/resource-report', checkPermission('view_reports'), getResourceReport);

// User management
router.get('/users', checkPermission('manage_users'), getAllUsers);
router.post('/users/:userId/promote-organizer', checkPermission('manage_admins'), promoteToOrganizer);
router.post('/users/:userId/promote-admin', checkPermission('manage_admins'), promoteToAdmin);
router.post('/users/:userId/demote', checkPermission('manage_admins'), demoteAdmin);
router.delete('/users/:userId', checkPermission('manage_users'), deleteUser);

// Event management
router.get('/events/pending', checkPermission('approve_event'), getPendingEvents);
router.post('/events/:eventId/approve', checkPermission('approve_event'), approveEvent);
router.post('/events/:eventId/reject', checkPermission('reject_event'), rejectEvent);

export default router;
