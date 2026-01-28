import express from 'express';
import {
  createBooking,
  getBookings,
  getBookingById,
  getUserBookings,
  updateBooking,
  approveBooking,
  rejectBooking,
  cancelBooking,
  getPendingBookings,
  getBookingHistory,
  checkResourceAvailability,
  getUsageStatistics
} from '../controllers/bookingController.js';
import { authenticate, authorize, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// Public routes (authenticated users)
router.post('/', authenticate,checkPermission('book_resource'), createBooking); // Create booking/reservation
router.get('/my-bookings', authenticate,checkPermission('view_own_bookings'), getUserBookings); // Get user's own bookings
router.get('/:id', authenticate, getBookingById); // Get specific booking
router.put('/:id', authenticate, updateBooking); // Update own booking
router.delete('/:id', authenticate, cancelBooking); // Cancel own booking

// Availability checking (public)
router.get('/resource/:resourceId/availability', checkResourceAvailability); // Check available slots

// Admin routes
router.get('/', authenticate, authorize('admin'), getBookings); // Get all bookings with filters
router.post('/:id/approve', authenticate, authorize('admin'), approveBooking); // Approve booking
router.post('/:id/reject', authenticate, authorize('admin'), rejectBooking); // Reject booking
router.get('/admin/pending', authenticate, authorize('admin'), getPendingBookings); // Get pending bookings queue
router.get('/admin/history', authenticate, authorize('admin'), getBookingHistory); // Get booking history/logs
router.get('/admin/statistics', authenticate, authorize('admin'), getUsageStatistics); // Get usage statistics

export default router;
