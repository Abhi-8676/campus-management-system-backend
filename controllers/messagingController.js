import Chat from '../models/Chat.js';
import Message from '../models/Message.js';
import User from '../models/User.js';

// ========================
// DIRECT MESSAGING
// ========================

// Get or create direct message chat
export const getOrCreateDirectChat = async (req, res) => {
  try {
    const { userId } = req.body;
    const currentUserId = req.user._id;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide userId'
      });
    }

    if (userId === currentUserId.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot chat with yourself'
      });
    }

    // Check if direct chat already exists
    let chat = await Chat.findOne({
      type: 'direct',
      $or: [
        { directMessageWith: userId, 'participants.user': currentUserId },
        { directMessageWith: currentUserId, 'participants.user': userId }
      ]
    }).populate('participants.user', 'firstName lastName email profileImage')
      .populate('messages');

    if (!chat) {
      // Create new direct chat
      chat = new Chat({
        type: 'direct',
        directMessageWith: userId,
        participants: [
          { user: currentUserId, role: 'member' },
          { user: userId, role: 'member' }
        ]
      });

      await chat.save();
      await chat.populate('participants.user', 'firstName lastName email profileImage');
    }

    res.status(200).json({
      success: true,
      chat
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================
// SEND MESSAGE
// ========================

export const sendMessage = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { content, attachments, replyTo } = req.body;

    if (!content || content.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Message content cannot be empty'
      });
    }

    // Check chat exists and user is participant
    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    const isParticipant = chat.participants.some(p => p.user.toString() === req.user._id.toString());

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant in this chat'
      });
    }

    // Create message
    const message = new Message({
      sender: req.user._id,
      content,
      attachments: attachments || [],
      replyTo: replyTo || null
    });

    await message.save();

    // Add to chat
    chat.messages.push(message._id);
    chat.lastMessage = message._id;
    chat.lastMessageAt = new Date();
    chat.messageCount = (chat.messageCount || 0) + 1;

    // Update participant's lastSeen
    const participantIndex = chat.participants.findIndex(p => p.user.toString() === req.user._id.toString());
    if (participantIndex !== -1) {
      chat.participants[participantIndex].lastSeen = new Date();
    }

    await chat.save();

    // Populate message details
    await message.populate('sender', 'firstName lastName email profileImage');
    await message.populate('replyTo');

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: message
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================
// GET CHAT MESSAGES
// ========================

export const getMessages = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    // Verify user is participant
    const isParticipant = chat.participants.some(p => p.user.toString() === req.user._id.toString());

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant in this chat'
      });
    }

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.max(1, Math.min(50, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const messages = await Message.find({ _id: { $in: chat.messages } })
      .populate('sender', 'firstName lastName email profileImage')
      .populate('replyTo')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = chat.messages.length;

    // Mark as read by current user
    chat.participants.forEach(p => {
      if (p.user.toString() === req.user._id.toString()) {
        p.lastSeen = new Date();
      }
    });
    await chat.save();

    res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      messages: messages.reverse()
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================
// GET USER CHATS
// ========================

export const getUserChats = async (req, res) => {
  try {
    const userId = req.user._id;
    const { type, search, page = 1, limit = 10 } = req.query;

    let filter = { 'participants.user': userId };

    if (type) {
      filter.type = type;
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.max(1, Math.min(50, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const chats = await Chat.find(filter)
      .populate('participants.user', 'firstName lastName email profileImage')
      .populate('lastMessage')
      .populate('linkedClub', 'name')
      .populate('linkedEvent', 'title')
      .sort({ lastMessageAt: -1 })
      .skip(skip)
      .limit(limitNum);

    // Add unread count for each chat
    const chatsWithUnread = await Promise.all(
      chats.map(async (chat) => {
        const participant = chat.participants.find(p => p.user._id.toString() === userId.toString());
        
        // Count unread messages (messages after lastSeen)
        const unreadCount = await Message.countDocuments({
          _id: { $in: chat.messages },
          createdAt: { $gt: participant?.lastSeen || chat.createdAt }
        });

        return {
          ...chat.toObject(),
          unreadCount
        };
      })
    );

    const total = await Chat.countDocuments(filter);

    res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      chats: chatsWithUnread
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================
// GROUP CHATS
// ========================

// Create group chat
export const createGroupChat = async (req, res) => {
  try {
    const { name, description, participantIds, linkedClub, linkedEvent } = req.body;

    if (!name || name.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Group name is required'
      });
    }

    if (!participantIds || participantIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one participant is required'
      });
    }

    // Add creator to participants
    const allParticipants = [req.user._id, ...participantIds];
    const uniqueParticipants = [...new Set(allParticipants.map(id => id.toString()))];

    // Determine chat type
    let chatType = 'group';
    if (linkedClub) chatType = 'club';
    if (linkedEvent) chatType = 'event';

    const chat = new Chat({
      name,
      description: description || null,
      type: chatType,
      participants: uniqueParticipants.map(userId => ({
        user: userId,
        role: userId === req.user._id.toString() ? 'admin' : 'member'
      })),
      linkedClub: linkedClub || null,
      linkedEvent: linkedEvent || null
    });

    await chat.save();
    await chat.populate('participants.user', 'firstName lastName email profileImage');

    res.status(201).json({
      success: true,
      message: 'Group chat created successfully',
      chat
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Add participants to group chat
export const addParticipants = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { userIds } = req.body;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    // Check if current user is admin
    const userRole = chat.participants.find(p => p.user.toString() === req.user._id.toString())?.role;

    if (userRole !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can add participants'
      });
    }

    // Add new participants
    userIds.forEach(userId => {
      const exists = chat.participants.some(p => p.user.toString() === userId);
      if (!exists) {
        chat.participants.push({
          user: userId,
          role: 'member'
        });
      }
    });

    await chat.save();
    await chat.populate('participants.user', 'firstName lastName email profileImage');

    res.status(200).json({
      success: true,
      message: 'Participants added successfully',
      chat
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Remove participant from group chat
export const removeParticipant = async (req, res) => {
  try {
    const { chatId, userId } = req.params;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    // Check permissions
    const userRole = chat.participants.find(p => p.user.toString() === req.user._id.toString())?.role;
    const targetUserRole = chat.participants.find(p => p.user.toString() === userId)?.role;

    // Can only remove if user is admin or removing themselves
    if (userRole !== 'admin' && req.user._id.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to remove this participant'
      });
    }

    chat.participants = chat.participants.filter(p => p.user.toString() !== userId);

    await chat.save();
    await chat.populate('participants.user', 'firstName lastName email profileImage');

    res.status(200).json({
      success: true,
      message: 'Participant removed successfully',
      chat
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================
// MESSAGE ACTIONS
// ========================

// Edit message
export const editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { content } = req.body;

    if (!content || content.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Message content cannot be empty'
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    // Only sender can edit
    if (message.sender.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own messages'
      });
    }

    // Save edit history
    message.editHistory.push({
      content: message.content,
      editedAt: new Date()
    });

    message.content = content;
    message.editedAt = new Date();

    await message.save();
    await message.populate('sender', 'firstName lastName email profileImage');

    res.status(200).json({
      success: true,
      message: 'Message edited successfully',
      data: message
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete message
export const deleteMessage = async (req, res) => {
  try {
    const { messageId, chatId } = req.params;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    // Only sender or chat admin can delete
    if (message.sender.toString() !== req.user._id.toString()) {
      const chat = await Chat.findById(chatId);
      const userRole = chat?.participants.find(p => p.user.toString() === req.user._id.toString())?.role;
      
      if (userRole !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'You can only delete your own messages'
        });
      }
    }

    await Message.findByIdAndDelete(messageId);

    // Remove from chat
    await Chat.findByIdAndUpdate(chatId, {
      $pull: { messages: messageId }
    });

    res.status(200).json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Add reaction to message
export const addReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    const reactionIndex = message.reactions.findIndex(r => r.emoji === emoji);

    if (reactionIndex === -1) {
      // Create new reaction
      message.reactions.push({
        emoji,
        users: [req.user._id]
      });
    } else {
      // Add user to existing reaction
      const userExists = message.reactions[reactionIndex].users.some(
        u => u.toString() === req.user._id.toString()
      );

      if (!userExists) {
        message.reactions[reactionIndex].users.push(req.user._id);
      }
    }

    await message.save();
    await message.populate('sender', 'firstName lastName email profileImage');

    res.status(200).json({
      success: true,
      message: 'Reaction added',
      data: message
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================
// CHAT SETTINGS
// ========================

// Archive/Unarchive chat
export const toggleArchiveChat = async (req, res) => {
  try {
    const { chatId } = req.params;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    const isParticipant = chat.participants.some(p => p.user.toString() === req.user._id.toString());

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant in this chat'
      });
    }

    chat.isArchived = !chat.isArchived;
    await chat.save();

    res.status(200).json({
      success: true,
      message: `Chat ${chat.isArchived ? 'archived' : 'unarchived'}`,
      chat
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Mute/Unmute chat
export const toggleMuteChat = async (req, res) => {
  try {
    const { chatId } = req.params;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    const isMuted = chat.mutedBy.some(u => u.toString() === req.user._id.toString());

    if (isMuted) {
      chat.mutedBy = chat.mutedBy.filter(u => u.toString() !== req.user._id.toString());
    } else {
      chat.mutedBy.push(req.user._id);
    }

    await chat.save();

    res.status(200).json({
      success: true,
      message: `Chat ${isMuted ? 'unmuted' : 'muted'}`,
      chat
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Pin/Unpin message
export const togglePinMessage = async (req, res) => {
  try {
    const { chatId, messageId } = req.params;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    const userRole = chat.participants.find(p => p.user.toString() === req.user._id.toString())?.role;

    if (userRole !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only chat admins can pin messages'
      });
    }

    const isPinned = chat.pinnedMessages.some(m => m.toString() === messageId);

    if (isPinned) {
      chat.pinnedMessages = chat.pinnedMessages.filter(m => m.toString() !== messageId);
    } else {
      chat.pinnedMessages.push(messageId);
    }

    await chat.save();

    res.status(200).json({
      success: true,
      message: `Message ${isPinned ? 'unpinned' : 'pinned'}`,
      chat
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
