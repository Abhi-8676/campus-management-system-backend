import express from 'express';
import {
  getUserNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  notifyEventApproval,
  notifyUpcomingEvent,
  notifyEventDeadline,
  notifyBookingStatus,
  notifyResourceAvailability,
  getPendingReminders,
  processPendingReminders,
  cancelReminder,
  getRemindersByEntity
} from '../controllers/notificationController.js';
import { verifyToken, verifyAdmin } from '../middleware/auth.js';

const router = express.Router();

/**
 * Notification Routes
 */

// Get all notifications for the authenticated user
router.get('/notifications', verifyToken, getUserNotifications);

// Get unread notification count
router.get('/notifications/unread', verifyToken, getUnreadCount);

// Mark a specific notification as read
router.patch('/notifications/:notificationId/read', verifyToken, markAsRead);

// Mark all notifications as read
router.patch('/notifications/read-all', verifyToken, markAllAsRead);

// Delete a notification
router.delete('/notifications/:notificationId', verifyToken, deleteNotification);

// Send event approval notification (Admin only)
router.post('/notifications/event-approval', verifyToken, verifyAdmin, notifyEventApproval);

// Send upcoming event notification
router.post('/notifications/event-upcoming', verifyToken, notifyUpcomingEvent);

// Send event deadline notification
router.post('/notifications/event-deadline', verifyToken, notifyEventDeadline);

// Send booking status notification
router.post('/notifications/booking-status', verifyToken, notifyBookingStatus);

// Send resource availability notification
router.post('/notifications/resource-availability', verifyToken, notifyResourceAvailability);

/**
 * Reminder Routes
 */

// Get pending reminders (Admin only)
router.get('/reminders/pending', verifyToken, verifyAdmin, getPendingReminders);

// Process pending reminders (Admin only)
router.post('/reminders/process', verifyToken, verifyAdmin, processPendingReminders);

// Cancel a reminder (Admin only)
router.delete('/reminders/:reminderId', verifyToken, verifyAdmin, cancelReminder);

// Get reminders by entity
router.get('/reminders', verifyToken, getRemindersByEntity);

export default router;
