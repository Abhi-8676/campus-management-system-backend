import Resource from '../models/Resource.js';
import Booking from '../models/Booking.js';

// Create Resource
export const createResource = async (req, res) => {
  try {
    const { name, description, type, location, capacity, approvalRequired } = req.body;

    const resource = new Resource({
      name,
      description,
      type,
      location,
      capacity,
      approvalRequired
    });

    await resource.save();
    res.status(201).json({ success: true, resource });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all resources
export const getResources = async (req, res) => {
  try {
    const { type, status, location } = req.query;
    const filter = {};

    if (type) filter.type = type;
    if (status) filter.status = status;
    if (location) filter.location = location;

    const resources = await Resource.find(filter).sort({ name: 1 });
    res.status(200).json({ success: true, resources });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get single resource
export const getResourceById = async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id)
      .populate('bookings');

    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    res.status(200).json({ success: true, resource });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update Resource
export const updateResource = async (req, res) => {
  try {
    let resource = await Resource.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    res.status(200).json({ success: true, resource });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete Resource
export const deleteResource = async (req, res) => {
  try {
    const resource = await Resource.findByIdAndDelete(req.params.id);

    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    res.status(200).json({ success: true, message: 'Resource deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Book Resource
export const bookResource = async (req, res) => {
  try {
    const { startDateTime, endDateTime, purpose } = req.body;
    const resource = await Resource.findById(req.params.id);

    if (!resource) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    const booking = new Booking({
      resource: req.params.id,
      bookedBy: req.user._id,
      startDateTime,
      endDateTime,
      purpose,
      status: resource.approvalRequired ? 'pending' : 'approved'
    });

    await booking.save();
    resource.bookings.push(booking._id);
    await resource.save();

    res.status(201).json({ success: true, booking });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get resource bookings
export const getResourceBookings = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const filter = { resource: req.params.id };
    if (status) filter.status = status;

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.max(1, Math.min(50, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const bookings = await Booking.find(filter)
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

// Get resource capacity and availability
export const getResourceAvailability = async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);

    if (!resource) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    // Count current bookings
    const currentBookings = await Booking.countDocuments({
      resource: req.params.id,
      status: { $in: ['pending', 'approved'] }
    });

    res.status(200).json({
      success: true,
      resource: {
        id: resource._id,
        name: resource.name,
        type: resource.type,
        capacity: resource.capacity,
        status: resource.status,
        approvalRequired: resource.approvalRequired,
        currentBookings,
        availabilityPercentage: ((resource.capacity - (currentBookings > resource.capacity ? resource.capacity : currentBookings)) / resource.capacity * 100).toFixed(2)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Set resource status
export const setResourceStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!['available', 'maintenance', 'reserved', 'unavailable'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be: available, maintenance, reserved, or unavailable'
      });
    }

    const resource = await Resource.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!resource) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    res.status(200).json({
      success: true,
      message: `Resource status updated to ${status}`,
      resource
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get resource statistics
export const getResourceStatistics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const filter = { resource: req.params.id };

    if (startDate || endDate) {
      filter.endDateTime = {};
      if (startDate) filter.endDateTime.$gte = new Date(startDate);
      if (endDate) filter.endDateTime.$lte = new Date(endDate);
    }

    const resource = await Resource.findById(req.params.id);

    if (!resource) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    const bookings = await Booking.find(filter);

    const stats = {
      resourceName: resource.name,
      totalBookings: bookings.length,
      approvedBookings: bookings.filter(b => b.status === 'approved').length,
      pendingBookings: bookings.filter(b => b.status === 'pending').length,
      rejectedBookings: bookings.filter(b => b.status === 'rejected').length,
      completedBookings: bookings.filter(b => b.status === 'completed').length,
      cancelledBookings: bookings.filter(b => b.status === 'cancelled').length,
      utilizationRate: bookings.length > 0 ? ((bookings.filter(b => b.status === 'completed').length / bookings.length) * 100).toFixed(2) : 0
    };

    res.status(200).json({
      success: true,
      statistics: stats
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
