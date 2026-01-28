import express from 'express';
import { 
  getReminders, 
  createReminder, 
  updateReminder, 
  deleteReminder, 
  markAsCompleted 
} from '../controllers/reminderController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getReminders);
router.post('/', createReminder);
router.put('/:id', updateReminder);
router.delete('/:id', deleteReminder);
router.patch('/:id/complete', markAsCompleted);

export default router;