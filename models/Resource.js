import mongoose from 'mongoose';

const resourceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide resource name'],
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['room', 'equipment', 'hall', 'lab', 'facility'],
    required: true
  },
  location: {
    type: String,
    required: true
  },
  capacity: {
    type: Number,
    default: 1
  },
  status: {
    type: String,
    enum: ['available', 'maintenance', 'reserved', 'unavailable'],
    default: 'available'
  },
  approvalRequired: {
    type: Boolean,
    default: true
  },
  bookings: [{
    type: mongoose.Schema.ObjectId,
    ref: 'Booking'
  }],
  image: {
    type: String,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

export default mongoose.model('Resource', resourceSchema);
