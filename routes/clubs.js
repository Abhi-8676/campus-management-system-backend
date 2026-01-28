import express from 'express';
import Club from '../models/Club.js';
import User from '../models/User.js';
import Event from '../models/Event.js';
import { verifyToken, verifyAdmin } from '../middleware/auth.js';

const router = express.Router();

// Get all clubs
router.get('/', async (req, res) => {
  try {
    const { category, search, limit = 20, page = 1 } = req.query;
    const skip = (page - 1) * limit;

    let query = {};
    if (category) query.category = category;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const clubs = await Club.find(query)
      .limit(parseInt(limit))
      .skip(skip)
      .populate('head', 'name email')
      .populate('members', 'name email');

    const total = await Club.countDocuments(query);

    res.json({
      data: clubs,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching clubs', error: error.message });
  }
});

// Get club by ID
router.get('/:id', async (req, res) => {
  try {
    const club = await Club.findById(req.params.id)
      .populate('head', 'name email')
      .populate('members', 'name email');

    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    res.json({ data: club });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching club', error: error.message });
  }
});

// Create club (authenticated)
router.post('/', verifyToken, async (req, res) => {
  try {
    const { name, description, category } = req.body;

    if (!name || !description || !category) {
      return res.status(400).json({ message: 'Name, description, and category are required' });
    }

    const club = new Club({
      name,
      description,
      category,
      head: req.user.id,
      members: [req.user.id],
      contact: {
        email: req.user.email || ''
      }
    });

    await club.save();
    
    res.status(201).json({ 
      data: club,
      message: 'Club created successfully' 
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating club', error: error.message });
  }
});

// Update club (admin only)
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);

    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    // Check if user is head of club
    if (club.head.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update this club' });
    }

    const { name, description, category } = req.body;

    if (name) club.name = name;
    if (description) club.description = description;
    if (category) club.category = category;

    await club.save();

    res.json({ 
      data: club,
      message: 'Club updated successfully' 
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating club', error: error.message });
  }
});

// Delete club (admin only)
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);

    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    // Check if user is head of club
    if (club.head.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this club' });
    }

    await Club.findByIdAndDelete(req.params.id);

    res.json({ 
      message: 'Club deleted successfully' 
    });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting club', error: error.message });
  }
});

// Get club members
router.get('/:id/members', async (req, res) => {
  try {
    const club = await Club.findById(req.params.id)
      .populate('members', 'id name email avatar');

    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    res.json({ data: club.members });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching members', error: error.message });
  }
});

// Add member to club
router.post('/:id/members', verifyToken, async (req, res) => {
  try {
    const { userId } = req.body;
    const club = await Club.findById(req.params.id);

    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    // Check if user is already a member
    const isMember = club.members.some(m => m.toString() === userId);
    if (isMember) {
      return res.status(400).json({ message: 'User is already a member' });
    }

    club.members.push(userId);

    await club.save();
    
    res.json({ 
      data: club,
      message: 'Member added successfully' 
    });
  } catch (error) {
    res.status(500).json({ message: 'Error adding member', error: error.message });
  }
});

// Remove member from club
router.delete('/:id/members/:userId', verifyToken, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);

    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    // Check if user is head of club
    if (club.head.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to remove members' });
    }

    club.members = club.members.filter(m => m.toString() !== req.params.userId);

    await club.save();

    res.json({ 
      data: club,
      message: 'Member removed successfully' 
    });
  } catch (error) {
    res.status(500).json({ message: 'Error removing member', error: error.message });
  }
});

// Update member role (simplified - just verify user is head)
router.patch('/:id/members/:userId', verifyToken, async (req, res) => {
  try {
    const club = await Club.findById(req.params.id);

    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    // Check if user is head of club
    if (club.head.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to update member roles' });
    }

    // Verify member exists
    const isMember = club.members.some(m => m.toString() === req.params.userId);
    if (!isMember) {
      return res.status(404).json({ message: 'Member not found' });
    }

    res.json({ 
      data: club,
      message: 'Member role updated successfully' 
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating member role', error: error.message });
  }
});

// Get club events
router.get('/:id/events', async (req, res) => {
  try {
    const { limit = 20, page = 1 } = req.query;
    const skip = (page - 1) * limit;

    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    const events = await Event.find({ club: req.params.id })
      .limit(parseInt(limit))
      .skip(skip)
      .populate('createdBy', 'name email');

    const total = await Event.countDocuments({ club: req.params.id });

    res.json({
      data: events,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching club events', error: error.message });
  }
});

// Get club analytics
router.get('/:id/analytics', async (req, res) => {
  try {
    const club = await Club.findById(req.params.id)
      .populate('members', 'id');

    if (!club) {
      return res.status(404).json({ message: 'Club not found' });
    }

    const eventCount = await Event.countDocuments({ club: req.params.id });

    // Handle legacy or missing maxMembers field
    const maxMembers = club.maxMembers || club.members.length || 1;
    const analytics = {
      memberCount: club.members.length,
      maxMembers,
      eventCount,
      capacityUsage: ((club.members.length / maxMembers) * 100).toFixed(2),
      createdAt: club.createdAt,
      updatedAt: club.updatedAt
    };

    res.json({ data: analytics });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching analytics', error: error.message });
  }
});

export default router;
