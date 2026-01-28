import { ReminderService } from '../services/notificationService.js';

export const getReminders = async (req, res) => {
  try {
    const reminders = await ReminderService.getUserReminders(req.user._id);
    
    // Transform for frontend
    const formattedReminders = reminders.map(r => ({
      id: r._id,
      _id: r._id,
      title: r.metadata?.title || r.notificationConfig?.title || 'Untitled',
      description: r.metadata?.description || r.notificationConfig?.message || '',
      dueDateTime: r.scheduleTime,
      priority: r.notificationConfig?.priority || 'medium',
      completed: r.status === 'completed',
      createdAt: r.createdAt
    }));

    res.status(200).json({ success: true, data: formattedReminders });
  } catch (error) {
    console.error('Get reminders error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createReminder = async (req, res) => {
  try {
    const { title, description, dueDateTime, priority } = req.body;

    if (!dueDateTime) {
      return res.status(400).json({ success: false, message: 'Due date and time are required' });
    }

    const reminder = await ReminderService.createReminder({
      reminderType: 'personal',
      recipients: [req.user._id],
      scheduleTime: dueDateTime,
      reminderTiming: 'custom',
      notificationConfig: {
        notificationType: 'personal_reminder',
        title: title,
        message: description || title,
        priority: priority || 'medium',
        deliveryMethods: { inApp: true, push: true }
      },
      metadata: { title, description }
    });

    res.status(201).json({ success: true, data: reminder });
  } catch (error) {
    console.error('Create reminder error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateReminder = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, dueDateTime } = req.body;
    
    const updates = {
      scheduleTime: dueDateTime,
      metadata: { title, description }
    };

    const reminder = await ReminderService.updateReminder(id, req.user._id, updates);
    res.status(200).json({ success: true, data: reminder });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const markAsCompleted = async (req, res) => {
  try {
    const { id } = req.params;
    await ReminderService.markAsCompleted(id, req.user._id);
    res.status(200).json({ success: true, message: 'Reminder completed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteReminder = async (req, res) => {
  try {
    const { id } = req.params;
    await ReminderService.deleteReminder(id, req.user._id);
    res.status(200).json({ success: true, message: 'Reminder deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};