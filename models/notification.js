import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    notificationType: {
      type: String,
      enum: [
        'event_approval',
        'event_rejection',
        'event_upcoming',
        'event_deadline',
        'booking_confirmed',
        'booking_pending',
        'booking_cancelled',
        'booking_rejected',
        'resource_available',
        'resource_unavailable',
        'event_cancelled',
        'event_modified',
        'invitation_received',
        'deadline_approaching',
        'system_alert',
        'personal_reminder'
      ],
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
    description: String,
    relatedEntity: {
      entityType: {
        type: String,
        enum: ['event', 'booking', 'resource', 'user', 'club', 'committee']
      },
      entityId: mongoose.Schema.Types.ObjectId
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium'
    },
    isRead: {
      type: Boolean,
      default: false
    },
    readAt: Date,
    actionUrl: String,
    actionData: mongoose.Schema.Types.Mixed,
    expiresAt: Date,
    deliveryMethods: {
      inApp: {
        type: Boolean,
        default: true
      },
      email: {
        type: Boolean,
        default: false
      },
      sms: {
        type: Boolean,
        default: false
      },
      push: {
        type: Boolean,
        default: false
      }
    },
    deliveryStatus: {
      inApp: {
        type: String,
        enum: ['pending', 'sent', 'failed'],
        default: 'pending'
      },
      email: {
        type: String,
        enum: ['pending', 'sent', 'failed'],
        default: 'pending'
      },
      sms: {
        type: String,
        enum: ['pending', 'sent', 'failed'],
        default: 'pending'
      },
      push: {
        type: String,
        enum: ['pending', 'sent', 'failed'],
        default: 'pending'
      }
    },
    metadata: mongoose.Schema.Types.Mixed,
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

// Index for efficient querying
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ notificationType: 1 });
notificationSchema.index({ 'relatedEntity.entityId': 1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Pre-save middleware to set expiration
notificationSchema.pre('save', function(next) {
  if (!this.expiresAt) {
    // Set default expiration to 30 days
    const expirationDate = new Date();
    expirationDate.setDate(expirationDate.getDate() + 30);
    this.expiresAt = expirationDate;
  }
  next();
});

export default mongoose.model('Notification', notificationSchema);
