import Event from '../models/Event.js';
import User from '../models/User.js';
import { NotificationService } from '../services/notificationService.js';
import { reminderScheduler } from '../services/reminderScheduler.js';

// Create Event
export const createEvent = async (req, res) => {
  try {
    const { title, description, eventType, startDate, endDate, location, capacity, clubs } = req.body;

    const event = new Event({
      title,
      description,
      eventType,
      startDate,
      endDate,
      location,
      capacity,
      organizer: req.user._id,
      clubs,
      status: req.user.role === 'admin' ? 'approved' : 'draft'
    });

   await event.save();
   
   // If event is auto-approved by admin, schedule upcoming event reminder for organizer
   if (event.status === 'approved' && reminderScheduler) {
     // Assuming event.organizer is the user ID for simplicity
     await reminderScheduler.createUpcomingEventReminder(
       event._id,
       [event.organizer],
       event.title,
       event.startDate,
       '24_hours_before'
     );
   }

   res.status(201).json({ success: true, event });
 } catch (error) {
   res.status(500).json({ success: false, message: error.message });
 }
};

// Get all events
export const getEvents = async (req, res) => {
  try {
    const { status, eventType, visibility } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (eventType) filter.eventType = eventType;
    if (visibility) filter.visibility = visibility;

    const events = await Event.find(filter)
      .populate('organizer', 'firstName lastName email')
      .populate('clubs', 'name')
      .sort({ startDate: 1 });

    res.status(200).json({ success: true, events });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get single event
export const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('organizer', 'firstName lastName email')
      .populate('clubs', 'name')
      .populate('registeredParticipants', 'firstName lastName email');

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    res.status(200).json({ success: true, event });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update Event
export const updateEvent = async (req, res) => {
  try {
    let event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    event = await Event.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    res.status(200).json({ success: true, event });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Approve Event (Admin only)
export const approveEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('organizer', '_id') // Populate organizer just for ID
      .populate('registeredParticipants', '_id'); // Populate participants for IDs

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    event.status = 'approved';
    event.approvedBy = req.user._id;
    await event.save();
    
    // Send approval notification to the organizer
    if (NotificationService) {
      await NotificationService.createNotification({
        recipient: event.organizer._id, // Use populated ID
        type: 'event_approved',
        content: `Your event "${event.title}" has been approved by the administration.`,
        relatedEntity: { type: 'Event', id: event._id }
      });
    }

    // Schedule upcoming event reminder for organizer and registered participants
    if (reminderScheduler) {
      const recipientIds = [event.organizer._id, ...event.registeredParticipants.map(p => p._id)];
      // Remove duplicates if any
      const uniqueRecipientIds = [...new Set(recipientIds.map(String))];

      await reminderScheduler.createUpcomingEventReminder(
        event._id,
        uniqueRecipientIds,
        event.title,
        event.startDate,
        '24_hours_before'
      );
    }

    res.status(200).json({ success: true, message: 'Event approved', event });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Reject Event (Admin only)
export const rejectEvent = async (req, res) => {
  try {
    const { reason } = req.body;
    const event = await Event.findById(req.params.id)
      .populate('organizer', '_id'); // Populate organizer for ID

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    event.status = 'rejected';
    event.rejectionReason = reason;
    await event.save();

    // Send rejection notification to the organizer
    if (NotificationService) {
      await NotificationService.createNotification({
        recipient: event.organizer._id, // Use populated ID
        type: 'event_rejected',
        content: `Your event "${event.title}" was rejected by the administration. Reason: ${reason}`,
        relatedEntity: { type: 'Event', id: event._id },
        metadata: { rejectionReason: reason }
      });
    }

    res.status(200).json({ success: true, message: 'Event rejected', event });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Register participant
export const registerParticipant = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (event.registeredParticipants.includes(req.user._id)) {
      return res.status(400).json({ success: false, message: 'Already registered' });
    }

    if (event.registeredParticipants.length >= event.capacity) {
      return res.status(400).json({ success: false, message: 'Event is full' });
    }

    event.registeredParticipants.push(req.user._id);
    await event.save();

    res.status(200).json({ success: true, message: 'Registered successfully', event });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete event
export const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await Event.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Event deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
