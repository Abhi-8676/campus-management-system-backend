import mongoose from 'mongoose';

const chatSchema = new mongoose.Schema({
  name: { type: String },
  description: String,
  type: {
    type: String,
    enum: ['direct', 'group', 'club', 'event'],
    default: 'direct'
  },
  participants: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    lastSeen: { type: Date, default: Date.now }
  }],
  directMessageWith: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  messages: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Message' }],
  lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
  lastMessageAt: { type: Date, default: Date.now },
  messageCount: { type: Number, default: 0 },
  linkedClub: { type: mongoose.Schema.Types.ObjectId, ref: 'Club' },
  linkedEvent: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
  isArchived: { type: Boolean, default: false },
  mutedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  pinnedMessages: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Message' }]
}, { timestamps: true });

export default mongoose.model('Chat', chatSchema);