import User from '../models/User.js';
import Event from '../models/Event.js';
import Resource from '../models/Resource.js';
import Booking from '../models/Booking.js';
import Club from '../models/Club.js';

// Get system analytics
export const getAnalytics = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalAdmins = await User.countDocuments({ role: 'admin' });
    const totalOrganizers = await User.countDocuments({ role: 'organizer' });
    const totalParticipants = await User.countDocuments({ role: 'participant' });

    const totalEvents = await Event.countDocuments();
    const approvedEvents = await Event.countDocuments({ status: 'approved' });
    const pendingEvents = await Event.countDocuments({ status: 'pending' });
    const rejectedEvents = await Event.countDocuments({ status: 'rejected' });

    const totalResources = await Resource.countDocuments();
    const totalBookings = await Booking.countDocuments();
    const totalClubs = await Club.countDocuments();

    // Get user department distribution
    const departmentDistribution = await User.aggregate([
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Get event type distribution
    const eventTypeDistribution = await Event.aggregate([
      { $group: { _id: '$eventType', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Get booking trends (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentBookings = await Booking.countDocuments({
      createdAt: { $gte: sevenDaysAgo }
    });

    res.status(200).json({
      success: true,
      analytics: {
        users: {
          total: totalUsers,
          admins: totalAdmins,
          organizers: totalOrganizers,
          participants: totalParticipants,
          departmentDistribution
        },
        events: {
          total: totalEvents,
          approved: approvedEvents,
          pending: pendingEvents,
          rejected: rejectedEvents,
          typeDistribution: eventTypeDistribution
        },
        resources: {
          total: totalResources,
          bookings: totalBookings,
          recentBookings
        },
        clubs: {
          total: totalClubs
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all users with filtering
export const getAllUsers = async (req, res) => {
  try {
    const { role, department, page = 1, limit = 10 } = req.query;
    
    const filter = {};
    if (role) filter.role = role;
    if (department) filter.department = department;

    const skip = (page - 1) * limit;
    
    const users = await User.find(filter)
      .select('-password -otp -otpExpiry')
      .skip(skip)
      .limit(parseInt(limit))
      .sort({ createdAt: -1 });

    const total = await User.countDocuments(filter);

    res.status(200).json({
      success: true,
      users,
      pagination: {
        total,
        pages: Math.ceil(total / limit),
        currentPage: parseInt(page),
        pageSize: parseInt(limit)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Promote user to organizer
export const promoteToOrganizer = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findByIdAndUpdate(
      userId,
      { role: 'organizer' },
      { new: true }
    ).select('-password -otp -otpExpiry');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      message: 'User promoted to organizer',
      user
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Promote user to admin
export const promoteToAdmin = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findByIdAndUpdate(
      userId,
      { role: 'admin' },
      { new: true }
    ).select('-password -otp -otpExpiry');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      message: 'User promoted to admin',
      user
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Demote admin to organizer
export const demoteAdmin = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findByIdAndUpdate(
      userId,
      { role: 'organizer' },
      { new: true }
    ).select('-password -otp -otpExpiry');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Admin demoted to organizer',
      user
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete user
export const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findByIdAndDelete(userId);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get pending events for approval
export const getPendingEvents = async (req, res) => {
  try {
    const pendingEvents = await Event.find({ status: 'pending' })
      .populate('organizer', 'firstName lastName email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      events: pendingEvents,
      count: pendingEvents.length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Approve event
export const approveEvent = async (req, res) => {
  try {
    const { eventId } = req.params;

    const event = await Event.findByIdAndUpdate(
      eventId,
      { status: 'approved' },
      { new: true }
    ).populate('organizer', 'firstName lastName email');

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Event approved',
      event
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Reject event
export const rejectEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { reason } = req.body;

    const event = await Event.findByIdAndUpdate(
      eventId,
      { 
        status: 'rejected',
        rejectionReason: reason
      },
      { new: true }
    ).populate('organizer', 'firstName lastName email');

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Event rejected',
      event
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get resource booking report
export const getResourceReport = async (req, res) => {
  try {
    const resourceReport = await Resource.aggregate([
      {
        $lookup: {
          from: 'bookings',
          localField: '_id',
          foreignField: 'resource',
          as: 'bookings'
        }
      },
      {
        $project: {
          name: 1,
          type: 1,
          capacity: 1,
          totalBookings: { $size: '$bookings' },
          bookings: 1
        }
      },
      { $sort: { totalBookings: -1 } }
    ]);

    res.status(200).json({
      success: true,
      report: resourceReport
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get audit log (system actions)
export const getAuditLog = async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const skip = (page - 1) * limit;

    // Collect actions from all models
    const events = await Event.find()
      .select('title status createdAt organizer')
      .skip(skip)
      .limit(parseInt(limit))
      .sort({ createdAt: -1 });

    const bookings = await Booking.find()
      .select('resource status createdAt bookedBy')
      .skip(skip)
      .limit(parseInt(limit))
      .sort({ createdAt: -1 });

    const auditLog = [
      ...events.map(e => ({
        type: 'event',
        action: `Event "${e.title}" created with status "${e.status}"`,
        timestamp: e.createdAt,
        actor: e.organizer
      })),
      ...bookings.map(b => ({
        type: 'booking',
        action: `Resource booking created with status "${b.status}"`,
        timestamp: b.createdAt,
        actor: b.bookedBy
      }))
    ].sort((a, b) => b.timestamp - a.timestamp);

    res.status(200).json({
      success: true,
      auditLog: auditLog.slice(0, limit),
      total: auditLog.length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
