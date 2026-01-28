import { ReminderService } from '../services/notificationService.js';
import Reminder from '../models/reminder.js';

/**
 * Reminder Scheduler
 * Handles automated scheduling and execution of reminders
 */

class ReminderScheduler {
  constructor() {
    this.isRunning = false;
    this.processingInterval = null;
    this.checkInterval = 60000; // Check every minute
  }

  /**
   * Start the reminder scheduler
   */
  start() {
    if (this.isRunning) {
      console.log('Reminder scheduler is already running');
      return;
    }

    this.isRunning = true;
    console.log('Starting reminder scheduler...');

    // Process reminders immediately on start
    this.processReminders();

    // Then set up periodic processing
    this.processingInterval = setInterval(() => {
      this.processReminders();
    }, this.checkInterval);

    console.log('Reminder scheduler started successfully');
  }

  /**
   * Stop the reminder scheduler
   */
  stop() {
    if (!this.isRunning) {
      console.log('Reminder scheduler is not running');
      return;
    }

    if (this.processingInterval) {
      clearInterval(this.processingInterval);
    }

    this.isRunning = false;
    console.log('Reminder scheduler stopped');
  }

  /**
   * Process all pending reminders
   */
  async processReminders() {
    try {
      console.log(`[${new Date().toISOString()}] Processing pending reminders...`);

      const result = await ReminderService.processPendingReminders();

      if (result.processed > 0) {
        console.log(`[${new Date().toISOString()}] Processed ${result.processed} reminders`);
      }
    } catch (error) {
      console.error('Error in reminder processing:', error);
    }
  }

  /**
   * Create event approval reminder
   */
  async createEventApprovalReminder(eventId, adminIds, eventName, createdAt) {
    try {
      const scheduleTime = new Date();
      scheduleTime.setHours(scheduleTime.getHours() + 24); // 24 hours from now

      return await ReminderService.createReminder({
        reminderType: 'event_approval_pending',
        relatedEntity: {
          entityType: 'event',
          entityId: eventId
        },
        recipients: adminIds,
        scheduleTime,
        reminderTiming: '24_hours_before',
        notificationConfig: {
          notificationType: 'system_alert',
          title: 'Pending Event Approval',
          message: `The event "${eventName}" is awaiting your approval.`,
          priority: 'high',
          deliveryMethods: {
            inApp: true,
            email: true,
            push: true
          }
        },
        metadata: { eventName, createdAt }
      });
    } catch (error) {
      console.error('Error creating event approval reminder:', error);
      throw error;
    }
  }

  /**
   * Create upcoming event reminder
   */
  async createUpcomingEventReminder(eventId, participantIds, eventName, eventDate, timingBefore = '24_hours_before') {
    try {
      const eventDateTime = new Date(eventDate);
      const scheduleTime = new Date(eventDateTime);

      // Calculate schedule time based on timing
      switch (timingBefore) {
        case '1_hour_before':
          scheduleTime.setHours(scheduleTime.getHours() - 1);
          break;
        case '24_hours_before':
          scheduleTime.setDate(scheduleTime.getDate() - 1);
          break;
        case '7_days_before':
          scheduleTime.setDate(scheduleTime.getDate() - 7);
          break;
        default:
          scheduleTime.setDate(scheduleTime.getDate() - 1);
      }

      return await ReminderService.createReminder({
        reminderType: 'event_upcoming',
        relatedEntity: {
          entityType: 'event',
          entityId: eventId
        },
        recipients: participantIds,
        scheduleTime,
        reminderTiming: timingBefore,
        notificationConfig: {
          notificationType: 'event_upcoming',
          title: 'Upcoming Event',
          message: `Reminder: ${eventName} is coming up!`,
          priority: 'medium',
          deliveryMethods: {
            inApp: true,
            email: true,
            push: true
          }
        },
        metadata: { eventName, eventDate }
      });
    } catch (error) {
      console.error('Error creating upcoming event reminder:', error);
      throw error;
    }
  }

  /**
   * Create event deadline reminder
   */
  async createEventDeadlineReminder(eventId, participantIds, eventName, deadline, timingBefore = '24_hours_before') {
    try {
      const deadlineDate = new Date(deadline);
      const scheduleTime = new Date(deadlineDate);

      // Calculate schedule time based on timing
      switch (timingBefore) {
        case '1_hour_before':
          scheduleTime.setHours(scheduleTime.getHours() - 1);
          break;
        case '24_hours_before':
          scheduleTime.setDate(scheduleTime.getDate() - 1);
          break;
        case '7_days_before':
          scheduleTime.setDate(scheduleTime.getDate() - 7);
          break;
        default:
          scheduleTime.setDate(scheduleTime.getDate() - 1);
      }

      return await ReminderService.createReminder({
        reminderType: 'event_deadline',
        relatedEntity: {
          entityType: 'event',
          entityId: eventId
        },
        recipients: participantIds,
        scheduleTime,
        reminderTiming: timingBefore,
        notificationConfig: {
          notificationType: 'event_deadline',
          title: 'Event Deadline Approaching',
          message: `Deadline for ${eventName} is approaching!`,
          priority: 'high',
          deliveryMethods: {
            inApp: true,
            email: true,
            sms: timingBefore === '1_hour_before', // SMS only for final hour
            push: true
          }
        },
        metadata: { eventName, deadline }
      });
    } catch (error) {
      console.error('Error creating event deadline reminder:', error);
      throw error;
    }
  }

  /**
   * Create booking confirmation reminder
   */
  async createBookingReminderConfirmation(bookingId, userId, resourceName, bookingDate) {
    try {
      return await ReminderService.createReminder({
        reminderType: 'booking_pending',
        relatedEntity: {
          entityType: 'booking',
          entityId: bookingId
        },
        recipients: [userId],
        scheduleTime: new Date(Date.now() + 3600000), // 1 hour from now
        reminderTiming: 'immediate',
        notificationConfig: {
          notificationType: 'booking_confirmed',
          title: 'Booking Confirmation',
          message: `Your booking for ${resourceName} on ${new Date(bookingDate).toLocaleDateString()} has been confirmed.`,
          priority: 'medium',
          deliveryMethods: {
            inApp: true,
            email: true,
            push: true
          }
        },
        metadata: { resourceName, bookingDate }
      });
    } catch (error) {
      console.error('Error creating booking reminder:', error);
      throw error;
    }
  }

  /**
   * Create resource expiration reminder
   */
  async createResourceExpirationReminder(resourceId, adminIds, resourceName, expirationDate) {
    try {
      const scheduleTime = new Date(expirationDate);
      scheduleTime.setDate(scheduleTime.getDate() - 7); // 7 days before expiration

      return await ReminderService.createReminder({
        reminderType: 'resource_expiration',
        relatedEntity: {
          entityType: 'resource',
          entityId: resourceId
        },
        recipients: adminIds,
        scheduleTime,
        reminderTiming: '7_days_before',
        notificationConfig: {
          notificationType: 'system_alert',
          title: 'Resource Expiration Warning',
          message: `The resource "${resourceName}" will expire soon.`,
          priority: 'high',
          deliveryMethods: {
            inApp: true,
            email: true,
            push: true
          }
        },
        metadata: { resourceName, expirationDate }
      });
    } catch (error) {
      console.error('Error creating resource expiration reminder:', error);
      throw error;
    }
  }

  /**
   * Clear old reminders
   */
  async clearOldReminders(days = 90) {
    try {
      const date = new Date();
      date.setDate(date.getDate() - days);

      const result = await Reminder.deleteMany({
        status: { $in: ['sent', 'cancelled', 'failed'] },
        updatedAt: { $lt: date }
      });

      console.log(`Cleared ${result.deletedCount} old reminders`);
      return result;
    } catch (error) {
      console.error('Error clearing old reminders:', error);
      throw error;
    }
  }

  /**
   * Get scheduler status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      checkInterval: this.checkInterval,
      nextCheck: this.isRunning ? new Date(Date.now() + this.checkInterval) : null
    };
  }
}

// Create and export singleton instance
export const reminderScheduler = new ReminderScheduler();

export default ReminderScheduler;
