import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema({
  resource: {
    type: mongoose.Schema.ObjectId,
    ref: 'Resource',
    required: true
  },
  bookedBy: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  event: {
    type: mongoose.Schema.ObjectId,
    ref: 'Event'
  },
  startDateTime: {
    type: Date,
    required: [true, 'Please provide start date and time']
  },
  endDateTime: {
    type: Date,
    required: [true, 'Please provide end date and time']
  },
  purpose: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'completed', 'cancelled'],
    default: 'pending'
  },
  approvedBy: {
    type: mongoose.Schema.ObjectId,
    ref: 'User'
  },
  rejectionReason: String,
  notes: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

// Check for booking conflicts
bookingSchema.pre('save', async function(next) {
  const existingBooking = await this.constructor.findOne({
    resource: this.resource,
    status: { $in: ['pending', 'approved'] },
    startDateTime: { $lt: this.endDateTime },
    endDateTime: { $gt: this.startDateTime },
    _id: { $ne: this._id }
  });

  if (existingBooking) {
    next(new Error('Resource is already booked for this time slot'));
  } else {
    next();
  }
});

export default mongoose.model('Booking', bookingSchema);
