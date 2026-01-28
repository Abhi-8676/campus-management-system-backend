import Booking from '../models/Booking.js';
import Resource from '../models/Resource.js';
import User from '../models/User.js';
import { NotificationService } from '../services/notificationService.js';

// Create Booking / Request Reservation
export const createBooking = async (req, res) => {
  try {
    const { resourceId, startDateTime, endDateTime, purpose, eventId, notes } = req.body;

    // Validate input
    if (!resourceId || !startDateTime || !endDateTime || !purpose) {
      return res.status(400).json({
        success: false,
        message: 'Please provide resourceId, startDateTime, endDateTime, and purpose'
      });
    }

    // Validate date logic
    const start = new Date(startDateTime);
    const end = new Date(endDateTime);

    if (start >= end) {
      return res.status(400).json({
        success: false,
        message: 'Start date/time must be before end date/time'
      });
    }

    if (start < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot book in the past'
      });
    }

    // Check resource exists
    const resource = await Resource.findById(resourceId);
    if (!resource) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    if (resource.status === 'unavailable' || resource.status === 'maintenance') {
      return res.status(400).json({
        success: false,
        message: `Resource is currently ${resource.status}`
      });
    }

    // Check for conflicts (automatic conflict detection)
    const conflictingBooking = await Booking.findOne({
      resource: resourceId,
      status: { $in: ['pending', 'approved'] },
      $or: [
        {
          startDateTime: { $lt: end },
          endDateTime: { $gt: start }
        }
      ]
    });

    if (conflictingBooking) {
      return res.status(409).json({
        success: false,
        message: 'Resource is already booked for this time slot',
        conflict: {
          bookedFrom: conflictingBooking.startDateTime,
          bookedUntil: conflictingBooking.endDateTime
        }
      });
    }

    // Create booking with auto-approval based on resource setting
    const booking = new Booking({
      resource: resourceId,
      bookedBy: req.user._id,
      event: eventId || null,
      startDateTime: start,
      endDateTime: end,
      purpose,
      notes: notes || null,
      status: resource.approvalRequired ? 'pending' : 'approved',
      approvedBy: resource.approvalRequired ? null : req.user._id
    });

    await booking.save();

    // Add booking to resource
    resource.bookings.push(booking._id);
    await resource.save();

    // Populate response
    await booking.populate([
      { path: 'resource', select: 'name type location capacity' },
      { path: 'bookedBy', select: 'firstName lastName email department' },
      { path: 'event', select: 'title' },
      { path: 'approvedBy', select: 'firstName lastName' }
    ]);

    res.status(201).json({
      success: true,
      message: resource.approvalRequired
        ? 'Booking request created and awaiting approval'
        : 'Resource booked successfully',
      booking
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all bookings (with filters)
export const getBookings = async (req, res) => {
  try {
    const { status, resourceId, userId, startDate, endDate, page = 1, limit = 10 } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (resourceId) filter.resource = resourceId;
    if (userId) filter.bookedBy = userId;

    // Date range filtering
    if (startDate || endDate) {
      filter.startDateTime = {};
      if (startDate) filter.startDateTime.$gte = new Date(startDate);
      if (endDate) filter.startDateTime.$lte = new Date(endDate);
    }

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.max(1, Math.min(50, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const bookings = await Booking.find(filter)
      .populate('resource', 'name type location capacity')
      .populate('bookedBy', 'firstName lastName email department')
      .populate('event', 'title')
      .populate('approvedBy', 'firstName lastName')
      .sort({ startDateTime: 1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Booking.countDocuments(filter);

    res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      bookings
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get booking by ID
export const getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('resource')
      .populate('bookedBy', 'firstName lastName email department')
      .populate('event')
      .populate('approvedBy', 'firstName lastName');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    res.status(200).json({ success: true, booking });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get user's bookings
export const getUserBookings = async (req, res) => {
  try {
    const userId = req.user._id;
    const { status, page = 1, limit = 10 } = req.query;

    const filter = { bookedBy: userId };
    if (status) filter.status = status;

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.max(1, Math.min(50, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const bookings = await Booking.find(filter)
      .populate('resource', 'name type location capacity')
      .populate('event', 'title')
      .populate('approvedBy', 'firstName lastName')
      .sort({ startDateTime: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Booking.countDocuments(filter);

    res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      bookings
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update booking (cancel or modify if pending)
export const updateBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Only user who created booking can modify
    if (booking.bookedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify this booking'
      });
    }

    // Can only modify pending/approved bookings before they start
    if (['completed', 'cancelled'].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot modify ${booking.status} bookings`
      });
    }

    if (new Date(booking.startDateTime) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot modify bookings that have already started'
      });
    }

    // Update allowed fields
    const { startDateTime, endDateTime, purpose, notes } = req.body;

    if (startDateTime || endDateTime) {
      const newStart = startDateTime ? new Date(startDateTime) : booking.startDateTime;
      const newEnd = endDateTime ? new Date(endDateTime) : booking.endDateTime;

      if (newStart >= newEnd) {
        return res.status(400).json({
          success: false,
          message: 'Start time must be before end time'
        });
      }

      // Check for new conflicts
      const conflicts = await Booking.findOne({
        resource: booking.resource,
        status: { $in: ['pending', 'approved'] },
        _id: { $ne: booking._id },
        $or: [
          {
            startDateTime: { $lt: newEnd },
            endDateTime: { $gt: newStart }
          }
        ]
      });

      if (conflicts) {
        return res.status(409).json({
          success: false,
          message: 'New time slot conflicts with another booking'
        });
      }

      booking.startDateTime = newStart;
      booking.endDateTime = newEnd;
    }

    if (purpose) booking.purpose = purpose;
    if (notes !== undefined) booking.notes = notes;

    await booking.save();

    await booking.populate([
      { path: 'resource', select: 'name type location capacity' },
      { path: 'bookedBy', select: 'firstName lastName email' },
      { path: 'approvedBy', select: 'firstName lastName' }
    ]);

    res.status(200).json({
      success: true,
      message: 'Booking updated successfully',
      booking
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Approve booking (admin only)
export const approveBooking = async (req, res) => {
  try {
    const { reason } = req.body;

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    if (booking.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Cannot approve a ${booking.status} booking`
      });
    }

    // Check for conflicts one more time
    const conflicts = await Booking.findOne({
      resource: booking.resource,
      status: 'approved',
      _id: { $ne: booking._id },
      $or: [
        {
          startDateTime: { $lt: booking.endDateTime },
          endDateTime: { $gt: booking.startDateTime }
        }
      ]
    });

    if (conflicts) {
      return res.status(409).json({
        success: false,
        message: 'Booking time slot conflicts with an already approved booking'
      });
    }

    booking.status = 'approved';
    booking.approvedBy = req.user._id;

    await booking.save();

    await booking.populate([
      { path: 'resource', select: 'name type location' },
      { path: 'bookedBy', select: 'firstName lastName email' },
      { path: 'approvedBy', select: 'firstName lastName' }
    ]);
    
    // Send approval notification to the bookedBy user
    if (NotificationService) {
      try {
        if (booking.bookedBy && booking.resource) {
          const resourceName = booking.resource.name;
          const bookingDetails = `${resourceName} on ${new Date(booking.startDateTime).toLocaleDateString()}`;
          await NotificationService.createNotification({
            recipient: booking.bookedBy._id,
            notificationType: 'booking_confirmed',
            title: 'Booking Approved',
            message: `Your booking for ${bookingDetails} has been approved.`,
            relatedEntity: { entityType: 'booking', entityId: booking._id }
          });
        }
      } catch (notifyError) {
        console.error('Notification failed:', notifyError);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Booking approved successfully',
      booking
    });
  } catch (error) {
    console.error('Approve booking error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Reject booking (admin only)
export const rejectBooking = async (req, res) => {
  try {
    let { reason } = req.body;

    // Handle potential double wrapping from frontend service
    if (typeof reason === 'object' && reason !== null && reason.reason) {
      reason = reason.reason;
    }

    if (!reason || typeof reason !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Please provide rejection reason'
      });
    }

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    if (booking.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Cannot reject a ${booking.status} booking`
      });
    }

    booking.status = 'rejected';
    booking.rejectionReason = reason;

    await booking.save();

    await booking.populate([
      { path: 'resource', select: 'name type location' },
      { path: 'bookedBy', select: 'firstName lastName email' }
    ]);

    // Send rejection notification to the bookedBy user
    if (NotificationService) {
      try {
        if (booking.bookedBy && booking.resource) {
          const resourceName = booking.resource.name;
          const bookingDetails = `${resourceName} on ${new Date(booking.startDateTime).toLocaleDateString()}`;
          await NotificationService.createNotification({
            recipient: booking.bookedBy._id,
            notificationType: 'booking_rejected',
            title: 'Booking Rejected',
            message: `Your booking for ${bookingDetails} was rejected by the administration. Reason: ${reason}`,
            relatedEntity: { entityType: 'booking', entityId: booking._id },
            metadata: { rejectionReason: reason }
          });
        }
      } catch (notifyError) {
        console.error('Notification failed:', notifyError);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Booking rejected',
      booking
    });
  } catch (error) {
    console.error('Reject booking error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Cancel booking
export const cancelBooking = async (req, res) => {
  try {
    const { reason, cancellationReason } = req.body;
    const finalReason = reason || cancellationReason;

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Only booker or admin can cancel
    if (booking.bookedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this booking'
      });
    }

    // Cannot cancel completed bookings
    if (booking.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel completed bookings'
      });
    }

    // Cannot cancel if already started
    if (new Date(booking.startDateTime) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel bookings that have already started'
      });
    }

    booking.status = 'cancelled';
    booking.rejectionReason = finalReason || 'Cancelled by user';

    await booking.save();

    await booking.populate([
      { path: 'resource', select: 'name type location' },
      { path: 'bookedBy', select: 'firstName lastName email' }
    ]);

    res.status(200).json({
      success: true,
      message: 'Booking cancelled',
      booking
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get pending bookings (admin only)
export const getPendingBookings = async (req, res) => {
  try {
    const { resourceId, page = 1, limit = 10 } = req.query;

    const filter = { status: 'pending' };
    if (resourceId) filter.resource = resourceId;

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.max(1, Math.min(50, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const bookings = await Booking.find(filter)
      .populate('resource', 'name type location capacity')
      .populate('bookedBy', 'firstName lastName email department')
      .populate('event', 'title')
      .sort({ startDateTime: 1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Booking.countDocuments(filter);

    res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      bookings
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get booking history/usage logs
export const getBookingHistory = async (req, res) => {
  try {
    const { resourceId, userId, startDate, endDate, page = 1, limit = 20 } = req.query;

    const filter = {
      status: { $in: ['completed', 'approved', 'cancelled', 'rejected'] }
    };

    if (resourceId) filter.resource = resourceId;
    if (userId) filter.bookedBy = userId;

    // Date range for completed/finished bookings
    if (startDate || endDate) {
      filter.endDateTime = {};
      if (startDate) filter.endDateTime.$gte = new Date(startDate);
      if (endDate) filter.endDateTime.$lte = new Date(endDate);
    }

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.max(1, Math.min(50, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const bookings = await Booking.find(filter)
      .populate('resource', 'name type location capacity')
      .populate('bookedBy', 'firstName lastName email department')
      .populate('event', 'title')
      .populate('approvedBy', 'firstName lastName')
      .sort({ endDateTime: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Booking.countDocuments(filter);

    // Calculate usage statistics
    const stats = {
      totalCompletedBookings: await Booking.countDocuments({ ...filter, status: 'completed' }),
      totalApprovedBookings: await Booking.countDocuments({ ...filter, status: 'approved' }),
      totalRejectedBookings: await Booking.countDocuments({ ...filter, status: 'rejected' }),
      totalCancelledBookings: await Booking.countDocuments({ ...filter, status: 'cancelled' })
    };

    res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      stats,
      bookings
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get resource availability (check free slots)
export const checkResourceAvailability = async (req, res) => {
  try {
    const { resourceId, startDate, endDate } = req.query;

    if (!resourceId || !startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'Please provide resourceId, startDate, and endDate'
      });
    }

    const resource = await Resource.findById(resourceId);
    if (!resource) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (start >= end) {
      return res.status(400).json({
        success: false,
        message: 'Start date must be before end date'
      });
    }

    // Find all bookings in the date range
    const bookings = await Booking.find({
      resource: resourceId,
      status: { $in: ['pending', 'approved'] },
      startDateTime: { $lt: end },
      endDateTime: { $gt: start }
    }).sort({ startDateTime: 1 });

    // Calculate available slots
    const slots = [];
    let currentTime = new Date(start);

    bookings.forEach(booking => {
      if (new Date(booking.startDateTime) > currentTime) {
        slots.push({
          available: true,
          from: currentTime,
          to: new Date(booking.startDateTime)
        });
      }
      currentTime = new Date(booking.endDateTime);
    });

    // Add remaining time
    if (currentTime < end) {
      slots.push({
        available: true,
        from: currentTime,
        to: end
      });
    }

    const isAvailable = slots.length > 0;

    res.status(200).json({
      success: true,
      resourceId,
      isAvailable,
      queryRange: { start, end },
      availableSlots: slots,
      bookedSlots: bookings.map(b => ({
        from: b.startDateTime,
        to: b.endDateTime,
        bookedBy: b.bookedBy,
        purpose: b.purpose
      }))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get usage statistics
export const getUsageStatistics = async (req, res) => {
  try {
    const { resourceId, startDate, endDate } = req.query;

    const filter = { status: 'completed' };
    if (resourceId) filter.resource = resourceId;

    if (startDate || endDate) {
      filter.endDateTime = {};
      if (startDate) filter.endDateTime.$gte = new Date(startDate);
      if (endDate) filter.endDateTime.$lte = new Date(endDate);
    }

    const bookings = await Booking.find(filter)
      .populate('resource', 'name type')
      .populate('bookedBy', 'firstName lastName department');

    // Calculate statistics
    const stats = {
      totalBookings: bookings.length,
      totalHoursUsed: 0,
      averageHoursPerBooking: 0,
      bookingsByResource: {},
      bookingsByDepartment: {},
      bookingsByPurpose: {}
    };

    bookings.forEach(booking => {
      const hours = (new Date(booking.endDateTime) - new Date(booking.startDateTime)) / (1000 * 60 * 60);
      stats.totalHoursUsed += hours;

      // By resource
      const resourceName = booking.resource.name;
      stats.bookingsByResource[resourceName] = (stats.bookingsByResource[resourceName] || 0) + 1;

      // By department
      const dept = booking.bookedBy.department || 'Unknown';
      stats.bookingsByDepartment[dept] = (stats.bookingsByDepartment[dept] || 0) + 1;

      // By purpose
      stats.bookingsByPurpose[booking.purpose] = (stats.bookingsByPurpose[booking.purpose] || 0) + 1;
    });

    stats.averageHoursPerBooking = stats.totalBookings > 0 ? (stats.totalHoursUsed / stats.totalBookings).toFixed(2) : 0;

    res.status(200).json({
      success: true,
      statistics: stats
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
