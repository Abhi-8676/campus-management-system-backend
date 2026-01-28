import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please provide event title'],
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Please provide event description']
  },
  eventType: {
    type: String,
    enum: ['workshop', 'seminar', 'competition', 'social', 'cultural', 'technical', 'other'],
    required: true
  },
  status: {
    type: String,
    enum: ['draft', 'pending', 'approved', 'rejected', 'completed', 'cancelled'],
    default: 'draft'
  },
  startDate: {
    type: Date,
    required: [true, 'Please provide start date']
  },
  endDate: {
    type: Date,
    required: [true, 'Please provide end date']
  },
  location: {
    type: String,
    required: true
  },
  capacity: {
    type: Number,
    required: true
  },
  registeredParticipants: [{
    type: mongoose.Schema.ObjectId,
    ref: 'User'
  }],
  organizer: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  clubs: [{
    type: mongoose.Schema.ObjectId,
    ref: 'Club'
  }],
  budget: {
    allocated: Number,
    spent: Number,
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    }
  },
  eventImage: {
    type: String,
    default: null
  },
  visibility: {
    type: String,
    enum: ['public', 'internal', 'private'],
    default: 'internal'
  },
  approvedBy: {
    type: mongoose.Schema.ObjectId,
    ref: 'User'
  },
  rejectionReason: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

export default mongoose.model('Event', eventSchema);
