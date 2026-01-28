import express from 'express';
import { 
  register, 
  login, 
  getCurrentUser, 
  logout,
  requestOTP,
  verifyOTP
} from '../controllers/authController.js';
import { authenticate, requireVerified } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.post('/register', register);
router.post('/login', login);
router.post('/request-otp', requestOTP);
router.post('/verify-otp', verifyOTP);

// Protected routes
router.get('/me', authenticate, getCurrentUser);
router.post('/logout', authenticate, logout);

export default router;
