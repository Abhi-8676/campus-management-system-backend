import mongoose from 'mongoose';

const collaborationSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, unique: true },
  status: { type: String, enum: ['active', 'completed', 'cancelled'], default: 'active' },
  clubs: [{
    club: { type: mongoose.Schema.Types.ObjectId, ref: 'Club' },
    role: { type: String, enum: ['lead', 'co-organizer', 'participant'], default: 'co-organizer' },
    contributionPoints: { type: Number, default: 0 },
    budget: {
      allocated: { type: Number, default: 0 },
      spent: { type: Number, default: 0 },
      description: String
    }
  }],
  permissions: [{
    club: { type: mongoose.Schema.Types.ObjectId, ref: 'Club' },
    canEditEvent: { type: Boolean, default: false },
    canManageParticipants: { type: Boolean, default: false },
    canManageBudget: { type: Boolean, default: false },
    canApproveTasks: { type: Boolean, default: false }
  }],
  revenueSharing: {
    totalRevenue: { type: Number, default: 0 },
    sharingModel: { type: String, enum: ['equal', 'proportional', 'fixed'], default: 'equal' },
    distributionDetails: [{
      club: { type: mongoose.Schema.Types.ObjectId, ref: 'Club' },
      percentage: Number,
      amount: Number
    }]
  },
  collaborationChat: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat' },
  contributions: [{
    club: { type: mongoose.Schema.Types.ObjectId, ref: 'Club' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    taskDescription: String,
    hoursContributed: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

export default mongoose.model('Collaboration', collaborationSchema);