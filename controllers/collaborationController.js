import Collaboration from '../models/Collaboration.js';
import Event from '../models/Event.js';
import Club from '../models/Club.js';
import Chat from '../models/Chat.js';

// ========================
// COLLABORATION SETUP
// ========================

// Create multi-club collaboration for event
export const createCollaboration = async (req, res) => {
  try {
    const { eventId, clubIds, permissions, revenueSharing } = req.body;

    if (!eventId || !clubIds || clubIds.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Event ID and at least 2 clubs are required for collaboration'
      });
    }

    // Verify event exists
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Verify current user has permission (organizer or admin)
    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only event organizer or admin can set up collaboration'
      });
    }

    // Check if collaboration already exists
    const existing = await Collaboration.findOne({ event: eventId });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Collaboration already exists for this event'
      });
    }

    // Verify all clubs exist
    const clubs = await Club.find({ _id: { $in: clubIds } });
    if (clubs.length !== clubIds.length) {
      return res.status(404).json({
        success: false,
        message: 'One or more clubs not found'
      });
    }

    // Create collaboration
    const collaboration = new Collaboration({
      event: eventId,
      clubs: clubIds.map((clubId, index) => ({
        club: clubId,
        role: index === 0 ? 'lead' : 'co-organizer'
      })),
      permissions: permissions || clubIds.map(clubId => ({
        club: clubId,
        canEditEvent: false,
        canManageParticipants: false,
        canManageBudget: false,
        canApproveTasks: false
      })),
      revenueSharing: revenueSharing || {
        sharingModel: 'equal',
        distributionDetails: clubIds.map(clubId => ({
          club: clubId,
          percentage: (100 / clubIds.length).toFixed(2),
          amount: 0
        }))
      }
    });

    await collaboration.save();

    // Create collaboration chat
    const collaborationChat = new Chat({
      name: `${event.title} - Collaboration`,
      type: 'event',
      description: `Collaboration chat for ${event.title}`,
      linkedEvent: eventId,
      participants: [
        { user: req.user._id, role: 'admin' }
      ]
    });

    // Add club members to chat
    for (const clubId of clubIds) {
      const club = await Club.findById(clubId).populate('members');
      if (club?.members) {
        club.members.forEach(member => {
          const exists = collaborationChat.participants.some(p => p.user.toString() === member._id.toString());
          if (!exists) {
            collaborationChat.participants.push({
              user: member._id,
              role: 'member'
            });
          }
        });
      }
    }

    await collaborationChat.save();

    collaboration.collaborationChat = collaborationChat._id;
    await collaboration.save();

    await collaboration.populate([
      { path: 'event', select: 'title description' },
      { path: 'clubs.club', select: 'name' },
      { path: 'collaborationChat' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Collaboration created successfully',
      collaboration
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get collaboration details
export const getCollaboration = async (req, res) => {
  try {
    const { eventId } = req.params;

    const collaboration = await Collaboration.findOne({ event: eventId })
      .populate('event', 'title description organizer')
      .populate('clubs.club', 'name')
      .populate('collaborationChat')
      .populate('permissions.club', 'name');

    if (!collaboration) {
      return res.status(404).json({
        success: false,
        message: 'Collaboration not found'
      });
    }

    res.status(200).json({
      success: true,
      collaboration
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================
// PERMISSIONS & ROLES
// ========================

// Update permissions for club
export const updateClubPermissions = async (req, res) => {
  try {
    const { collaborationId, clubId } = req.params;
    const { permissions } = req.body;

    const collaboration = await Collaboration.findById(collaborationId);

    if (!collaboration) {
      return res.status(404).json({
        success: false,
        message: 'Collaboration not found'
      });
    }

    // Verify current user is event organizer or lead organizer
    const event = await Event.findById(collaboration.event);
    const leadClub = collaboration.clubs.find(c => c.role === 'lead');

    if (event.organizer.toString() !== req.user._id.toString() && 
        !(leadClub && leadClub.club.toString() === clubId && req.user.role === 'admin')) {
      return res.status(403).json({
        success: false,
        message: 'Only event organizer can update permissions'
      });
    }

    // Update permissions
    const permissionIndex = collaboration.permissions.findIndex(
      p => p.club.toString() === clubId
    );

    if (permissionIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Club permissions not found'
      });
    }

    Object.assign(collaboration.permissions[permissionIndex], permissions);
    await collaboration.save();

    await collaboration.populate('permissions.club', 'name');

    res.status(200).json({
      success: true,
      message: 'Permissions updated successfully',
      permissions: collaboration.permissions
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update club role in collaboration
export const updateClubRole = async (req, res) => {
  try {
    const { collaborationId, clubId } = req.params;
    const { role } = req.body;

    if (!['lead', 'co-organizer', 'participant'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Must be: lead, co-organizer, or participant'
      });
    }

    const collaboration = await Collaboration.findById(collaborationId);

    if (!collaboration) {
      return res.status(404).json({
        success: false,
        message: 'Collaboration not found'
      });
    }

    // Verify permissions
    const event = await Event.findById(collaboration.event);
    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only event organizer can update roles'
      });
    }

    const clubIndex = collaboration.clubs.findIndex(c => c.club.toString() === clubId);

    if (clubIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Club not found in collaboration'
      });
    }

    collaboration.clubs[clubIndex].role = role;
    await collaboration.save();

    await collaboration.populate('clubs.club', 'name');

    res.status(200).json({
      success: true,
      message: 'Club role updated successfully',
      clubs: collaboration.clubs
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================
// CONTRIBUTION TRACKING
// ========================

// Log contribution
export const logContribution = async (req, res) => {
  try {
    const { collaborationId } = req.params;
    const { clubId, taskDescription, hoursContributed } = req.body;

    const collaboration = await Collaboration.findById(collaborationId);

    if (!collaboration) {
      return res.status(404).json({
        success: false,
        message: 'Collaboration not found'
      });
    }

    // Add contribution
    collaboration.contributions.push({
      club: clubId,
      user: req.user._id,
      taskDescription,
      hoursContributed: hoursContributed || 0,
      status: 'pending'
    });

    await collaboration.save();

    // Update club contribution points
    const clubIndex = collaboration.clubs.findIndex(c => c.club.toString() === clubId);
    if (clubIndex !== -1) {
      collaboration.clubs[clubIndex].contributionPoints += hoursContributed || 1;
    }

    await collaboration.save();

    await collaboration.populate([
      { path: 'contributions.user', select: 'firstName lastName' },
      { path: 'contributions.club', select: 'name' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Contribution logged successfully',
      collaboration
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Approve contribution
export const approveContribution = async (req, res) => {
  try {
    const { collaborationId, contributionId } = req.params;

    const collaboration = await Collaboration.findById(collaborationId);

    if (!collaboration) {
      return res.status(404).json({
        success: false,
        message: 'Collaboration not found'
      });
    }

    // Verify permissions
    const event = await Event.findById(collaboration.event);
    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only event organizer can approve contributions'
      });
    }

    const contribution = collaboration.contributions.id(contributionId);

    if (!contribution) {
      return res.status(404).json({
        success: false,
        message: 'Contribution not found'
      });
    }

    contribution.status = 'approved';
    contribution.approvedBy = req.user._id;

    await collaboration.save();

    res.status(200).json({
      success: true,
      message: 'Contribution approved',
      contribution
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get collaboration contributions
export const getContributions = async (req, res) => {
  try {
    const { collaborationId } = req.params;
    const { clubId, status } = req.query;

    const collaboration = await Collaboration.findById(collaborationId);

    if (!collaboration) {
      return res.status(404).json({
        success: false,
        message: 'Collaboration not found'
      });
    }

    let contributions = collaboration.contributions;

    if (clubId) {
      contributions = contributions.filter(c => c.club.toString() === clubId);
    }

    if (status) {
      contributions = contributions.filter(c => c.status === status);
    }

    await collaboration.populate([
      { path: 'contributions.user', select: 'firstName lastName' },
      { path: 'contributions.club', select: 'name' },
      { path: 'contributions.approvedBy', select: 'firstName lastName' }
    ]);

    // Get filtered contributions again after populate
    let finalContributions = collaboration.contributions;
    if (clubId) {
      finalContributions = finalContributions.filter(c => c.club.toString() === clubId);
    }
    if (status) {
      finalContributions = finalContributions.filter(c => c.status === status);
    }

    res.status(200).json({
      success: true,
      contributions: finalContributions
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================
// BUDGET MANAGEMENT
// ========================

// Update club budget in collaboration
export const updateClubBudget = async (req, res) => {
  try {
    const { collaborationId, clubId } = req.params;
    const { allocated, spent, description } = req.body;

    const collaboration = await Collaboration.findById(collaborationId);

    if (!collaboration) {
      return res.status(404).json({
        success: false,
        message: 'Collaboration not found'
      });
    }

    // Verify permissions
    const event = await Event.findById(collaboration.event);
    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only event organizer can update budgets'
      });
    }

    const clubIndex = collaboration.clubs.findIndex(c => c.club.toString() === clubId);

    if (clubIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Club not found in collaboration'
      });
    }

    if (allocated !== undefined) collaboration.clubs[clubIndex].budget.allocated = allocated;
    if (spent !== undefined) collaboration.clubs[clubIndex].budget.spent = spent;
    if (description) collaboration.clubs[clubIndex].budget.description = description;

    await collaboration.save();

    res.status(200).json({
      success: true,
      message: 'Budget updated successfully',
      budget: collaboration.clubs[clubIndex].budget
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get collaboration summary
export const getCollaborationSummary = async (req, res) => {
  try {
    const { collaborationId } = req.params;

    const collaboration = await Collaboration.findById(collaborationId)
      .populate('event', 'title registeredParticipants')
      .populate('clubs.club', 'name members')
      .populate('contributions.user', 'firstName lastName');

    if (!collaboration) {
      return res.status(404).json({
        success: false,
        message: 'Collaboration not found'
      });
    }

    // Calculate summary metrics
    const summary = {
      eventTitle: collaboration.event.title,
      totalClubs: collaboration.clubs.length,
      totalParticipants: collaboration.event.registeredParticipants?.length || 0,
      clubMetrics: collaboration.clubs.map(c => ({
        clubName: c.club.name,
        role: c.role,
        members: c.club.members?.length || 0,
        contributionPoints: c.contributionPoints,
        budgetAllocated: c.budget.allocated,
        budgetSpent: c.budget.spent,
        budgetUtilization: c.budget.allocated > 0 
          ? ((c.budget.spent / c.budget.allocated) * 100).toFixed(2)
          : 0
      })),
      totalBudgetAllocated: collaboration.clubs.reduce((sum, c) => sum + (c.budget.allocated || 0), 0),
      totalBudgetSpent: collaboration.clubs.reduce((sum, c) => sum + (c.budget.spent || 0), 0),
      totalContributions: collaboration.contributions.length,
      approvedContributions: collaboration.contributions.filter(c => c.status === 'approved').length,
      totalHoursContributed: collaboration.contributions.reduce((sum, c) => sum + c.hoursContributed, 0)
    };

    res.status(200).json({
      success: true,
      summary
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================
// COLLABORATION MANAGEMENT
// ========================

// Add club to existing collaboration
export const addClubToCollaboration = async (req, res) => {
  try {
    const { collaborationId } = req.params;
    const { clubId, role = 'participant' } = req.body;

    const collaboration = await Collaboration.findById(collaborationId);

    if (!collaboration) {
      return res.status(404).json({
        success: false,
        message: 'Collaboration not found'
      });
    }

    // Check if club already in collaboration
    const exists = collaboration.clubs.some(c => c.club.toString() === clubId);
    if (exists) {
      return res.status(400).json({
        success: false,
        message: 'Club is already part of this collaboration'
      });
    }

    // Verify event organizer
    const event = await Event.findById(collaboration.event);
    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only event organizer can add clubs'
      });
    }

    // Add club
    collaboration.clubs.push({ club: clubId, role });
    collaboration.permissions.push({
      club: clubId,
      canEditEvent: false,
      canManageParticipants: false,
      canManageBudget: false,
      canApproveTasks: false
    });

    // Add revenue sharing
    const newPercentage = (100 / collaboration.clubs.length).toFixed(2);
    collaboration.revenueSharing.distributionDetails.forEach(d => {
      d.percentage = newPercentage;
    });
    collaboration.revenueSharing.distributionDetails.push({
      club: clubId,
      percentage: newPercentage,
      amount: 0
    });

    // Add club members to collaboration chat
    const club = await Club.findById(clubId).populate('members');
    if (club?.members && collaboration.collaborationChat) {
      const chat = await Chat.findById(collaboration.collaborationChat);
      club.members.forEach(member => {
        const exists = chat.participants.some(p => p.user.toString() === member._id.toString());
        if (!exists) {
          chat.participants.push({
            user: member._id,
            role: 'member'
          });
        }
      });
      await chat.save();
    }

    await collaboration.save();
    await collaboration.populate('clubs.club', 'name');

    res.status(200).json({
      success: true,
      message: 'Club added to collaboration',
      collaboration
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Remove club from collaboration
export const removeClubFromCollaboration = async (req, res) => {
  try {
    const { collaborationId, clubId } = req.params;

    const collaboration = await Collaboration.findById(collaborationId);

    if (!collaboration) {
      return res.status(404).json({
        success: false,
        message: 'Collaboration not found'
      });
    }

    // Verify event organizer
    const event = await Event.findById(collaboration.event);
    if (event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only event organizer can remove clubs'
      });
    }

    // Cannot remove if only one club left
    if (collaboration.clubs.length <= 1) {
      return res.status(400).json({
        success: false,
        message: 'Collaboration must have at least one club'
      });
    }

    // Remove club
    collaboration.clubs = collaboration.clubs.filter(c => c.club.toString() !== clubId);
    collaboration.permissions = collaboration.permissions.filter(p => p.club.toString() !== clubId);
    collaboration.revenueSharing.distributionDetails = collaboration.revenueSharing.distributionDetails.filter(
      d => d.club.toString() !== clubId
    );

    // Remove club members from chat
    const club = await Club.findById(clubId).populate('members');
    if (club?.members && collaboration.collaborationChat) {
      const chat = await Chat.findById(collaboration.collaborationChat);
      club.members.forEach(member => {
        chat.participants = chat.participants.filter(p => p.user.toString() !== member._id.toString());
      });
      await chat.save();
    }

    await collaboration.save();
    await collaboration.populate('clubs.club', 'name');

    res.status(200).json({
      success: true,
      message: 'Club removed from collaboration',
      collaboration
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
