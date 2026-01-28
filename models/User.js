import mongoose from 'mongoose';
import bcryptjs from 'bcryptjs';

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, 'Please provide first name'],
    trim: true
  },
  lastName: {
    type: String,
    required: [true, 'Please provide last name'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Please provide email'],
    unique: true,
    lowercase: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
  },
  password: {
    type: String,
    required: [true, 'Please provide password'],
    minlength: 6,
    select: false
  },
  phoneNumber: {
    type: String,
    trim: true
  },
  department: {
    type: String,
    enum: ['CSE', 'ECE', 'ME', 'CE', 'EEE', 'Other'],
    required: true
  },
  year: {
    type: Number,
    enum: [1, 2, 3, 4],
    required: true
  },
  role: {
    type: String,
    enum: ['admin', 'organizer', 'participant'],
    default: 'participant'
  },
  profileImage: {
    type: String,
    default: null
  },
  bio: {
    type: String,
    trim: true
  },
  clubs: [{
    type: mongoose.Schema.ObjectId,
    ref: 'Club'
  }],
  headingClubs: [{
    type: mongoose.Schema.ObjectId,
    ref: 'Club'
  }],
  profileVisibility: {
    type: String,
    enum: ['public', 'internal', 'private'],
    default: 'internal',
    description: 'Who can view this profile'
  },
  visibleFields: {
    email: { type: Boolean, default: false },
    phone: { type: Boolean, default: false },
    department: { type: Boolean, default: true },
    year: { type: Boolean, default: true },
    bio: { type: Boolean, default: true },
    clubs: { type: Boolean, default: true },
    createdAt: { type: Boolean, default: false }
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationToken: String,
  otp: String,
  otpExpiry: Date,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    next();
  }

  const salt = await bcryptjs.genSalt(10);
  this.password = await bcryptjs.hash(this.password, salt);
});

// Method to compare password
userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcryptjs.compare(enteredPassword, this.password);
};

export default mongoose.model('User', userSchema);
