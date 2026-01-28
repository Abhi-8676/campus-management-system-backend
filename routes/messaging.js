import express from 'express';
import {
  getOrCreateDirectChat,
  sendMessage,
  getMessages,
  getUserChats,
  createGroupChat,
  addParticipants,
  removeParticipant,
  editMessage,
  deleteMessage,
  addReaction,
  toggleArchiveChat,
  toggleMuteChat,
  togglePinMessage
} from '../controllers/messagingController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

// Chats
router.get('/chats', getUserChats);
router.post('/chats/direct', getOrCreateDirectChat);
router.post('/chats/group', createGroupChat);
router.put('/chats/:chatId/archive', toggleArchiveChat);
router.put('/chats/:chatId/mute', toggleMuteChat);

// Participants
router.post('/chats/:chatId/participants', addParticipants);
router.delete('/chats/:chatId/participants/:userId', removeParticipant);

// Messages
router.get('/chats/:chatId/messages', getMessages);
router.post('/chats/:chatId/messages', sendMessage);
router.put('/messages/:messageId', editMessage);
router.delete('/chats/:chatId/messages/:messageId', deleteMessage);
router.post('/messages/:messageId/reactions', addReaction);
router.put('/chats/:chatId/messages/:messageId/pin', togglePinMessage);

export default router;