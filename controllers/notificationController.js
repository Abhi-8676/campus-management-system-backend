import { NotificationService, ReminderService } from '../services/notificationService.js';

/**
 * Notification Controller
 * Handles HTTP requests for notification operations
 */

// Get user notifications
export const getUserNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20, isRead, notificationType } = req.query;
    const userId = req.user.id;

    const result = await NotificationService.getUserNotifications(userId, {
      page: parseInt(page),
      limit: parseInt(limit),
      isRead: isRead ? JSON.parse(isRead) : null,
      notificationType
    });

    res.status(200).json({
      success: true,
      data: result.notifications,
      pagination: result.pagination
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching notifications',
      error: error.message
    });
  }
};

// Get unread notification count
export const getUnreadCount = async (req, res) => {
  try {
    const userId = req.user.id;
    const count = await NotificationService.getUnreadCount(userId);

    res.status(200).json({
      success: true,
      data: { unreadCount: count }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching unread count',
      error: error.message
    });
  }
};

// Mark notification as read
export const markAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const userId = req.user.id;

    const notification = await NotificationService.markNotificationAsRead(notificationId, userId);

    res.status(200).json({
      success: true,
      data: notification,
      message: 'Notification marked as read'
    });
  } catch (error) {
    res.status(error.message === 'Unauthorized' ? 403 : 500).json({
      success: false,
      message: error.message || 'Error marking notification as read',
      error: error.message
    });
  }
};

// Mark all notifications as read
export const markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await NotificationService.markAllAsRead(userId);

    res.status(200).json({
      success: true,
      data: result,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error marking notifications as read',
      error: error.message
    });
  }
};

// Delete notification
export const deleteNotification = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const userId = req.user.id;

    await NotificationService.deleteNotification(notificationId, userId);

    res.status(200).json({
      success: true,
      message: 'Notification deleted successfully'
    });
  } catch (error) {
    res.status(error.message === 'Unauthorized' ? 403 : 500).json({
      success: false,
      message: error.message || 'Error deleting notification',
      error: error.message
    });
  }
};

// Create event approval notification (Admin use)
export const notifyEventApproval = async (req, res) => {
  try {
    const { eventId, userId, isApproved } = req.body;

    // Verify admin privileges
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admins can send approval notifications'
      });
    }

    const notification = await NotificationService.notifyEventApproval(eventId, userId, isApproved);

    res.status(201).json({
      success: true,
      data: notification,
      message: 'Approval notification sent'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error sending approval notification',
      error: error.message
    });
  }
};

// Create upcoming event notification
export const notifyUpcomingEvent = async (req, res) => {
  try {
    const { eventId, userIds, eventName, eventDate } = req.body;

    // Verify admin or club owner privileges
    if (!req.user.isAdmin && !req.user.isClubOwner) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient privileges'
      });
    }

    const notifications = [];
    for (const userId of userIds) {
      const notification = await NotificationService.notifyUpcomingEvent(
        eventId,
        userId,
        eventName,
        eventDate
      );
      notifications.push(notification);
    }

    res.status(201).json({
      success: true,
      data: notifications,
      message: `Upcoming event notifications sent to ${notifications.length} users`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error sending event notifications',
      error: error.message
    });
  }
};

// Create event deadline notification
export const notifyEventDeadline = async (req, res) => {
  try {
    const { eventId, userIds, eventName, deadline } = req.body;

    // Verify admin or event organizer privileges
    if (!req.user.isAdmin && !req.user.isClubOwner) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient privileges'
      });
    }

    const notifications = [];
    for (const userId of userIds) {
      const notification = await NotificationService.notifyEventDeadline(
        eventId,
        userId,
        eventName,
        deadline
      );
      notifications.push(notification);
    }

    res.status(201).json({
      success: true,
      data: notifications,
      message: `Deadline notifications sent to ${notifications.length} users`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error sending deadline notifications',
      error: error.message
    });
  }
};

// Create booking status notification
export const notifyBookingStatus = async (req, res) => {
  try {
    const { bookingId, userId, status, resourceName } = req.body;

    // Verify admin or booking owner privileges
    if (!req.user.isAdmin && req.user.id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient privileges'
      });
    }

    const notification = await NotificationService.notifyBookingStatus(
      bookingId,
      userId,
      status,
      resourceName
    );

    res.status(201).json({
      success: true,
      data: notification,
      message: 'Booking notification sent'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error sending booking notification',
      error: error.message
    });
  }
};

// Create resource availability notification
export const notifyResourceAvailability = async (req, res) => {
  try {
    const { resourceId, userIds, resourceName, isAvailable } = req.body;

    // Verify admin or resource manager privileges
    if (!req.user.isAdmin && !req.user.isResourceManager) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient privileges'
      });
    }

    const notifications = [];
    for (const userId of userIds) {
      const notification = await NotificationService.notifyResourceAvailability(
        resourceId,
        userId,
        resourceName,
        isAvailable
      );
      notifications.push(notification);
    }

    res.status(201).json({
      success: true,
      data: notifications,
      message: `Resource notifications sent to ${notifications.length} users`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error sending resource notifications',
      error: error.message
    });
  }
};

/**
 * Reminder Controller
 * Handles HTTP requests for reminder operations
 */

// Get pending reminders (Admin use)
export const getPendingReminders = async (req, res) => {
  try {
    // Verify admin privileges
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admins can view pending reminders'
      });
    }

    const reminders = await ReminderService.getPendingReminders();

    res.status(200).json({
      success: true,
      data: reminders,
      message: `${reminders.length} pending reminders found`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching pending reminders',
      error: error.message
    });
  }
};

// Process pending reminders (Admin use)
export const processPendingReminders = async (req, res) => {
  try {
    // Verify admin privileges
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admins can process reminders'
      });
    }

    const result = await ReminderService.processPendingReminders();

    res.status(200).json({
      success: true,
      data: result,
      message: `${result.processed} reminders processed`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error processing reminders',
      error: error.message
    });
  }
};

// Cancel reminder (Admin use)
export const cancelReminder = async (req, res) => {
  try {
    const { reminderId } = req.params;

    // Verify admin privileges
    if (!req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only admins can cancel reminders'
      });
    }

    const reminder = await ReminderService.cancelReminder(reminderId);

    res.status(200).json({
      success: true,
      data: reminder,
      message: 'Reminder cancelled successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error cancelling reminder',
      error: error.message
    });
  }
};

// Get reminders by entity
export const getRemindersByEntity = async (req, res) => {
  try {
    const { entityType, entityId } = req.query;

    if (!entityType || !entityId) {
      return res.status(400).json({
        success: false,
        message: 'entityType and entityId are required'
      });
    }

    const reminders = await ReminderService.getRemindersByEntity(entityType, entityId);

    res.status(200).json({
      success: true,
      data: reminders,
      message: `Found ${reminders.length} reminders for this entity`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching reminders',
      error: error.message
    });
  }
};

export default {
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
};
