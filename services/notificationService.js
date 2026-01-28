import Notification from '../models/notification.js';
import Reminder from '../models/reminder.js';

/**
 * Notification Service
 * Handles creation, retrieval, and management of notifications
 */

export class NotificationService {
  /**
   * Create a new notification
   */
  static async createNotification(data) {
    try {
      const notification = new Notification({
        recipient: data.recipient,
        notificationType: data.notificationType,
        title: data.title,
        message: data.message,
        description: data.description,
        relatedEntity: data.relatedEntity,
        priority: data.priority || 'medium',
        actionUrl: data.actionUrl,
        actionData: data.actionData,
        deliveryMethods: data.deliveryMethods || {},
        metadata: data.metadata,
        createdBy: data.createdBy
      });

      await notification.save();
      
      // Trigger delivery based on methods
      await this.deliverNotification(notification);
      
      return notification;
    } catch (error) {
      console.error('Error creating notification:', error);
      throw error;
    }
  }

  /**
   * Deliver notification through specified methods
   */
  static async deliverNotification(notification) {
    const methods = notification.deliveryMethods;

    if (methods.inApp) {
      await this.deliverInApp(notification);
    }
    if (methods.email) {
      await this.deliverEmail(notification);
    }
    if (methods.sms) {
      await this.deliverSMS(notification);
    }
    if (methods.push) {
      await this.deliverPush(notification);
    }
  }

  /**
   * Deliver in-app notification
   */
  static async deliverInApp(notification) {
    try {
      notification.deliveryStatus.inApp = 'sent';
      await notification.save();
      // In-app notifications are available immediately in the database
      console.log(`In-app notification sent to ${notification.recipient}`);
    } catch (error) {
      console.error('Error delivering in-app notification:', error);
      notification.deliveryStatus.inApp = 'failed';
      await notification.save();
    }
  }

  /**
   * Deliver email notification
   */
  static async deliverEmail(notification) {
    try {
      // TODO: Integrate with email service (Nodemailer, SendGrid, etc.)
      notification.deliveryStatus.email = 'sent';
      await notification.save();
      console.log(`Email notification sent to user ${notification.recipient}`);
    } catch (error) {
      console.error('Error delivering email notification:', error);
      notification.deliveryStatus.email = 'failed';
      await notification.save();
    }
  }

  /**
   * Deliver SMS notification
   */
  static async deliverSMS(notification) {
    try {
      // TODO: Integrate with SMS service (Twilio, AWS SNS, etc.)
      notification.deliveryStatus.sms = 'sent';
      await notification.save();
      console.log(`SMS notification sent to user ${notification.recipient}`);
    } catch (error) {
      console.error('Error delivering SMS notification:', error);
      notification.deliveryStatus.sms = 'failed';
      await notification.save();
    }
  }

  /**
   * Deliver push notification
   */
  static async deliverPush(notification) {
    try {
      // TODO: Integrate with push notification service (Firebase Cloud Messaging, etc.)
      notification.deliveryStatus.push = 'sent';
      await notification.save();
      console.log(`Push notification sent to user ${notification.recipient}`);
    } catch (error) {
      console.error('Error delivering push notification:', error);
      notification.deliveryStatus.push = 'failed';
      await notification.save();
    }
  }

  /**
   * Create event approval notification
   */
  static async notifyEventApproval(eventId, userId, isApproved) {
    const notificationType = isApproved ? 'event_approval' : 'event_rejection';
    const message = isApproved
      ? 'Your event has been approved!'
      : 'Your event was rejected. Please contact an admin for more details.';

    return await this.createNotification({
      recipient: userId,
      notificationType,
      title: isApproved ? 'Event Approved' : 'Event Rejected',
      message,
      relatedEntity: {
        entityType: 'event',
        entityId: eventId
      },
      priority: 'high',
      actionUrl: `/events/${eventId}`,
      deliveryMethods: {
        inApp: true,
        email: true,
        push: true
      }
    });
  }

  /**
   * Create upcoming event notification
   */
  static async notifyUpcomingEvent(eventId, userId, eventName, eventDate) {
    const daysUntil = Math.ceil((new Date(eventDate) - new Date()) / (1000 * 60 * 60 * 24));
    
    return await this.createNotification({
      recipient: userId,
      notificationType: 'event_upcoming',
      title: 'Upcoming Event',
      message: `${eventName} is happening in ${daysUntil} days!`,
      relatedEntity: {
        entityType: 'event',
        entityId: eventId
      },
      priority: 'medium',
      actionUrl: `/events/${eventId}`,
      metadata: { eventDate, daysUntil },
      deliveryMethods: {
        inApp: true,
        email: true,
        push: true
      }
    });
  }

  /**
   * Create event deadline approaching notification
   */
  static async notifyEventDeadline(eventId, userId, eventName, deadline) {
    const hoursUntil = Math.ceil((new Date(deadline) - new Date()) / (1000 * 60 * 60));

    return await this.createNotification({
      recipient: userId,
      notificationType: 'event_deadline',
      title: 'Event Deadline Approaching',
      message: `Deadline for ${eventName} is in ${hoursUntil} hours!`,
      relatedEntity: {
        entityType: 'event',
        entityId: eventId
      },
      priority: hoursUntil < 24 ? 'high' : 'medium',
      actionUrl: `/events/${eventId}`,
      metadata: { deadline, hoursUntil },
      deliveryMethods: {
        inApp: true,
        email: true,
        sms: hoursUntil < 24, // SMS only if less than 24 hours
        push: true
      }
    });
  }

  /**
   * Create booking status notification
   */
  static async notifyBookingStatus(bookingId, userId, status, resourceName) {
    const statusMessages = {
      confirmed: 'Your booking has been confirmed!',
      pending: 'Your booking is pending approval.',
      cancelled: 'Your booking has been cancelled.',
      rejected: 'Your booking was rejected.'
    };

    const notificationTypes = {
      confirmed: 'booking_confirmed',
      pending: 'booking_pending',
      cancelled: 'booking_cancelled',
      rejected: 'booking_rejected'
    };

    const titles = {
      confirmed: 'Booking Confirmed',
      pending: 'Booking Pending',
      cancelled: 'Booking Cancelled',
      rejected: 'Booking Rejected'
    };

    return await this.createNotification({
      recipient: userId,
      notificationType: notificationTypes[status],
      title: titles[status],
      message: `${resourceName}: ${statusMessages[status]}`,
      relatedEntity: {
        entityType: 'booking',
        entityId: bookingId
      },
      priority: status === 'rejected' ? 'high' : 'medium',
      actionUrl: `/bookings/${bookingId}`,
      deliveryMethods: {
        inApp: true,
        email: true,
        push: true
      }
    });
  }

  /**
   * Create resource availability notification
   */
  static async notifyResourceAvailability(resourceId, userId, resourceName, isAvailable) {
    const notificationType = isAvailable ? 'resource_available' : 'resource_unavailable';
    const message = isAvailable
      ? `${resourceName} is now available for booking!`
      : `${resourceName} is no longer available.`;

    return await this.createNotification({
      recipient: userId,
      notificationType,
      title: isAvailable ? 'Resource Available' : 'Resource Unavailable',
      message,
      relatedEntity: {
        entityType: 'resource',
        entityId: resourceId
      },
      priority: 'medium',
      actionUrl: `/resources/${resourceId}`,
      deliveryMethods: {
        inApp: true,
        email: true,
        push: true
      }
    });
  }

  /**
   * Get user notifications
   */
  static async getUserNotifications(userId, options = {}) {
    const {
      page = 1,
      limit = 20,
      isRead = null,
      notificationType = null,
      sortBy = 'createdAt'
    } = options;

    const query = { recipient: userId };

    if (isRead !== null) {
      query.isRead = isRead;
    }

    if (notificationType) {
      query.notificationType = notificationType;
    }

    const skip = (page - 1) * limit;

    const notifications = await Notification.find(query)
      .sort({ [sortBy]: -1 })
      .skip(skip)
      .limit(limit)
      .populate('recipient', 'name email')
      .populate('relatedEntity.entityId');

    const total = await Notification.countDocuments(query);

    return {
      notifications,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        limit
      }
    };
  }

  /**
   * Mark notification as read
   */
  static async markNotificationAsRead(notificationId, userId) {
    const notification = await Notification.findById(notificationId);

    if (!notification) {
      throw new Error('Notification not found');
    }

    if (notification.recipient.toString() !== userId.toString()) {
      throw new Error('Unauthorized');
    }

    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();

    return notification;
  }

  /**
   * Mark all notifications as read
   */
  static async markAllAsRead(userId) {
    const result = await Notification.updateMany(
      { recipient: userId, isRead: false },
      {
        isRead: true,
        readAt: new Date()
      }
    );

    return result;
  }

  /**
   * Delete notification
   */
  static async deleteNotification(notificationId, userId) {
    const notification = await Notification.findById(notificationId);

    if (!notification) {
      throw new Error('Notification not found');
    }

    if (notification.recipient.toString() !== userId.toString()) {
      throw new Error('Unauthorized');
    }

    await Notification.findByIdAndDelete(notificationId);
    return { success: true };
  }

  /**
   * Get unread notification count
   */
  static async getUnreadCount(userId) {
    const count = await Notification.countDocuments({
      recipient: userId,
      isRead: false
    });

    return count;
  }

  /**
   * Clear old notifications
   */
  static async clearOldNotifications(days = 30) {
    const date = new Date();
    date.setDate(date.getDate() - days);

    const result = await Notification.deleteMany({
      createdAt: { $lt: date }
    });

    return result;
  }
}

/**
 * Reminder Service
 * Handles scheduling and management of reminders
 */
export class ReminderService {
  /**
   * Create a reminder
   */
  static async createReminder(data) {
    try {
      const reminder = new Reminder({
        reminderType: data.reminderType,
        relatedEntity: data.relatedEntity,
        recipients: data.recipients,
        scheduleTime: data.scheduleTime,
        reminderTiming: data.reminderTiming,
        notificationConfig: data.notificationConfig,
        isRecurring: data.isRecurring || false,
        recurringPattern: data.recurringPattern,
        metadata: data.metadata
      });

      await reminder.save();
      return reminder;
    } catch (error) {
      console.error('Error creating reminder:', error);
      throw error;
    }
  }

  /**
   * Process pending reminders
   */
  static async processPendingReminders() {
    try {
      const now = new Date();

      const reminders = await Reminder.find({
        status: 'scheduled',
        scheduleTime: { $lte: now }
      }).populate('recipients');

      for (const reminder of reminders) {
        await this.executeReminder(reminder);
      }

      return { processed: reminders.length };
    } catch (error) {
      console.error('Error processing reminders:', error);
      throw error;
    }
  }

  /**
   * Execute a reminder and send notifications
   */
  static async executeReminder(reminder) {
    try {
      const sentNotifications = [];

      for (const recipient of reminder.recipients) {
        const notification = await NotificationService.createNotification({
          recipient: recipient._id || recipient,
          notificationType: reminder.notificationConfig.notificationType,
          title: reminder.notificationConfig.title,
          message: reminder.notificationConfig.message,
          relatedEntity: reminder.relatedEntity,
          priority: reminder.notificationConfig.priority,
          deliveryMethods: reminder.notificationConfig.deliveryMethods
        });

        sentNotifications.push({
          notificationId: notification._id,
          sentAt: new Date(),
          recipient: recipient._id || recipient
        });
      }

      reminder.status = 'sent';
      reminder.sentNotifications = sentNotifications;

      if (reminder.isRecurring && reminder.recurringPattern) {
        // Schedule next occurrence
        const nextScheduleTime = this.calculateNextScheduleTime(
          reminder.scheduleTime,
          reminder.recurringPattern
        );

        if (nextScheduleTime < new Date(reminder.recurringPattern.endDate || Date.now() + 365 * 24 * 60 * 60 * 1000)) {
          reminder.scheduleTime = nextScheduleTime;
          reminder.status = 'scheduled';
        }
      }

      await reminder.save();
      return reminder;
    } catch (error) {
      console.error('Error executing reminder:', error);
      reminder.status = 'failed';
      reminder.failureReason = error.message;
      reminder.retryCount = (reminder.retryCount || 0) + 1;
      reminder.lastRetryAt = new Date();
      await reminder.save();
      throw error;
    }
  }

  /**
   * Calculate next schedule time for recurring reminders
   */
  static calculateNextScheduleTime(currentTime, pattern) {
    const next = new Date(currentTime);

    switch (pattern.frequency) {
      case 'daily':
        next.setDate(next.getDate() + pattern.interval);
        break;
      case 'weekly':
        next.setDate(next.getDate() + 7 * pattern.interval);
        break;
      case 'monthly':
        next.setMonth(next.getMonth() + pattern.interval);
        break;
      default:
        next.setDate(next.getDate() + pattern.interval);
    }

    return next;
  }

  /**
   * Get pending reminders
   */
  static async getPendingReminders() {
    return await Reminder.find({
      status: 'scheduled',
      scheduleTime: { $lte: new Date() }
    }).populate('recipients');
  }

  /**
   * Cancel a reminder
   */
  static async cancelReminder(reminderId) {
    return await Reminder.findByIdAndUpdate(
      reminderId,
      { status: 'cancelled' },
      { new: true }
    );
  }

  /**
   * Get reminder by entity
   */
  static async getRemindersByEntity(entityType, entityId) {
    return await Reminder.find({
      'relatedEntity.entityType': entityType,
      'relatedEntity.entityId': entityId
    });
  }

  /**
   * Get user reminders (Personal)
   */
  static async getUserReminders(userId) {
    return await Reminder.find({ recipients: userId }).sort({ scheduleTime: 1 });
  }

  /**
   * Update user reminder
   */
  static async updateReminder(reminderId, userId, data) {
    const reminder = await Reminder.findOne({ _id: reminderId, recipients: userId });
    if (!reminder) throw new Error('Reminder not found or unauthorized');

    if (data.scheduleTime) reminder.scheduleTime = data.scheduleTime;
    
    if (data.metadata) {
      reminder.metadata = { ...reminder.metadata, ...data.metadata };
      // Sync notification config
      if (data.metadata.title) reminder.notificationConfig.title = data.metadata.title;
      if (data.metadata.description) reminder.notificationConfig.message = data.metadata.description;
    }

    return await reminder.save();
  }

  /**
   * Mark reminder as completed
   */
  static async markAsCompleted(reminderId, userId) {
    const reminder = await Reminder.findOne({ _id: reminderId, recipients: userId });
    if (!reminder) throw new Error('Reminder not found');
    
    reminder.status = 'completed';
    reminder.completedAt = new Date();
    return await reminder.save();
  }

  /**
   * Delete reminder
   */
  static async deleteReminder(reminderId, userId) {
    return await Reminder.findOneAndDelete({ _id: reminderId, recipients: userId });
  }
}

export default { NotificationService, ReminderService };
