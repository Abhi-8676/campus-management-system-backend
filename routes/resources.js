import express from 'express';
import {
  createResource,
  getResources,
  getResourceById,
  updateResource,
  deleteResource,
  bookResource,
  getResourceBookings,
  getResourceAvailability,
  setResourceStatus,
  getResourceStatistics
} from '../controllers/resourceController.js';
import { authenticate, authorize,checkPermission, checkAnyPermission } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.get('/', getResources);
router.get('/:id', getResourceById);

// Availability and booking info
router.get('/:id/availability', getResourceAvailability);
router.get('/:id/bookings', getResourceBookings);
router.get('/:id/statistics', getResourceStatistics);

// User booking
router.post('/:id/book', authenticate,checkPermission('book_resource'), bookResource);

// Admin routes
router.post('/', authenticate, checkAnyPermission('create_resource'),  createResource);
router.put('/:id', authenticate, checkAnyPermission('edit_resource'),  updateResource);
router.put('/:id/status', authenticate, authorize('admin'), setResourceStatus);
router.delete('/:id', authenticate, checkAnyPermission('delete_resource'), deleteResource);

export default router;
