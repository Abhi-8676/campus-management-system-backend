import mongoose from 'mongoose';

const reminderSchema = new mongoose.Schema({
  reminderType: {
    type: String,
    enum: [
      'event_approval_pending',
      'event_upcoming',
      'event_deadline',
      'booking_pending',
      'resource_expiration',
      'personal'
    ],
    required: true
  },
  relatedEntity: {
    entityType: {
      type: String,
      enum: ['event', 'booking', 'resource', 'user'],
      required: function() { return this.reminderType !== 'personal'; }
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'relatedEntity.entityType',
      required: function() { return this.reminderType !== 'personal'; }
    }
  },
  recipients: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }],
  scheduleTime: {
    type: Date,
    required: true
  },
  reminderTiming: {
    type: String,
    enum: [
      '1_hour_before', 
      '24_hours_before', 
      '7_days_before', 
      'immediate', 
      'custom'
    ],
    required: true
  },
  notificationConfig: {
    notificationType: {
      type: String,
      required: true
    },
    title: {
      type: String,
      required: true
    },
    message: {
      type: String,
      required: true
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    deliveryMethods: {
      inApp: { type: Boolean, default: true },
      email: { type: Boolean, default: false },
      push: { type: Boolean, default: false },
      sms: { type: Boolean, default: false }
    }
  },
  status: {
    type: String,
    enum: ['scheduled', 'sent', 'failed', 'cancelled', 'completed'],
    default: 'scheduled'
  },
  isRecurring: {
    type: Boolean,
    default: false
  },
  recurringPattern: {
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'yearly']
    },
    interval: { type: Number, default: 1 },
    endDate: Date
  },
  metadata: {
    title: String,
    description: String
  },
  sentNotifications: [{
    notificationId: mongoose.Schema.Types.ObjectId,
    sentAt: Date,
    recipient: mongoose.Schema.Types.ObjectId
  }],
  failureReason: String,
  retryCount: { type: Number, default: 0 },
  lastRetryAt: Date,
  completedAt: Date
}, { timestamps: true });

export default mongoose.model('Reminder', reminderSchema);