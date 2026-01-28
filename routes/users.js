import express from 'express';
import {
  getUserProfile,
  updateUserProfile,
  updateProfileVisibility,
  getAllUsers,
  getUserCommunityProfile,
  getUserStatistics,
  joinClub,
  leaveClub
} from '../controllers/userController.js';
import { authenticate, authorize, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.get('/:id', getUserProfile);
router.get('/:id/community', getUserCommunityProfile);
router.get('/:id/statistics', getUserStatistics);

// Protected routes - user can manage own profile
router.put('/:id', authenticate, updateUserProfile);
router.put('/:id/visibility', authenticate, updateProfileVisibility);

// Admin routes
router.get('/', authenticate, authorize('admin'), getAllUsers);

// Club management
router.post('/club/join', authenticate, joinClub);
router.post('/club/leave', authenticate, leaveClub);

export default router;
