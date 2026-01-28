import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Permission definitions for each role
const PERMISSIONS = {
  admin: [
    // Admin specific
    'approve_event',
    'reject_event',
    'manage_users',
    'view_analytics',
    'manage_admins',
    'view_reports',
    'system_settings',
    // Resource management
    'create_resource',
    'edit_resource',
    'delete_resource',
    // Event management (Superuser access)
    'create_event',
    'edit_event',
    'delete_event',
    'view_own_events',
    'register_participants',
    // Participation
    'book_resource',
    'view_own_bookings',
    'join_club',
    'leave_club'
  ],
  organizer: [
    'create_event',
    'edit_event',
    'view_own_events',
    'register_participants',
    'create_resource',
    'edit_resource', // Added to allow managing resources
    'book_resource',
    'manage_club',
    'invite_members'
  ],
  participant: [
    'view_events',
    'register_event',
    'book_resource',
    'view_own_bookings',
    'join_club',
    'leave_club'
  ]
};

export const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    req.user = user;
    req.permissions = PERMISSIONS[user.role] || [];
    next();
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

// Basic role-based authorization
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: 'Not authorized - insufficient role privileges' 
      });
    }
    next();
  };
};

// Fine-grained permission checking
export const checkPermission = (permission) => {
  return (req, res, next) => {
    if (!req.permissions.includes(permission)) {
      return res.status(403).json({ 
        success: false, 
        message: `Missing permission: ${permission}` 
      });
    }
    next();
  };
};

// Check if user is verified
export const requireVerified = (req, res, next) => {
  if (!req.user.isVerified) {
    return res.status(403).json({ 
      success: false, 
      message: 'Email verification required' 
    });
  }
  next();
};

// Check multiple permissions (any)
export const checkAnyPermission = (...permissions) => {
  return (req, res, next) => {
    const hasPermission = permissions.some(perm => 
      req.permissions.includes(perm)
    );
    
    if (!hasPermission) {
      return res.status(403).json({ 
        success: false, 
        message: 'Missing required permissions' 
      });
    }
    next();
  };
};

// Check multiple permissions (all)
export const checkAllPermissions = (...permissions) => {
  return (req, res, next) => {
    const hasAllPermissions = permissions.every(perm => 
      req.permissions.includes(perm)
    );
    
    if (!hasAllPermissions) {
      return res.status(403).json({ 
        success: false, 
        message: 'Missing required permissions' 
      });
    }
    next();
  };
};

// Convenience exports for common use cases
export const verifyToken = authenticate;
export const verifyAdmin = authorize('admin');
