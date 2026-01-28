import express from 'express';
import {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  approveEvent,
  rejectEvent,
  registerParticipant,
  deleteEvent
} from '../controllers/eventController.js';
import { authenticate, authorize, checkAnyPermission, checkPermission} from '../middleware/auth.js';

const router = express.Router();

// Public route - view all events
router.get('/', getEvents);

// Create event - requires organizer or admin
router.post('/', 
  authenticate, 
  checkAnyPermission('create_event', 'admin'), 
  createEvent
);

// Get specific event - public
router.get('/:id', getEventById);

// Update event - requires ownership or admin
router.put('/:id', 
  authenticate, 
  updateEvent
);

// Approve event - admin only
router.post('/:id/approve', 
  authenticate, 
  authorize('admin'),
  checkPermission('approve_event'), 
  approveEvent
);

// Reject event - admin only
router.post('/:id/reject', 
  authenticate, 
  authorize('admin'),
  checkPermission('approve_event'), 
  rejectEvent
);

// Register for event - requires registration permission
router.post('/:id/register', 
  authenticate,
  checkPermission('register_event'),
  registerParticipant
);

// Delete event - owner or admin
router.delete('/:id', 
  authenticate, 
  deleteEvent
);

export default router;
