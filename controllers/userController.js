import User from '../models/User.js';
import Club from '../models/Club.js';

// Helper function to filter profile based on visibility
const filterProfileByVisibility = (user, requestingUserId, requestingUserRole) => {
  const userId = user._id.toString();
  const isOwnProfile = userId === requestingUserId;
  
  // Create a copy of user data
  const profileData = user.toObject();
  
  // Admin can always see everything
  if (requestingUserRole === 'admin') {
    return profileData;
  }
  
  // Own profile is always fully visible
  if (isOwnProfile) {
    return profileData;
  }
  
  // Apply visibility controls for other users
  const visibility = user.profileVisibility || 'internal';
  const visibleFields = user.visibleFields || {};
  
  if (visibility === 'private') {
    // Only show basic public info
    return {
      _id: profileData._id,
      firstName: profileData.firstName,
      lastName: profileData.lastName,
      profileImage: profileData.profileImage,
      message: 'This profile is private'
    };
  }
  
  if (visibility === 'internal') {
    // Show to authenticated users only
    if (!requestingUserId) {
      return {
        _id: profileData._id,
        firstName: profileData.firstName,
        lastName: profileData.lastName,
        profileImage: profileData.profileImage,
        message: 'Please login to view full profile'
      };
    }
    
    // Remove sensitive fields unless explicitly shown
    if (!visibleFields.email) delete profileData.email;
    if (!visibleFields.phone) delete profileData.phoneNumber;
    if (!visibleFields.createdAt) delete profileData.createdAt;
    if (!visibleFields.updatedAt) delete profileData.updatedAt;
  }
  
  if (visibility === 'public') {
    // Public profile visible to all
    if (!visibleFields.email) delete profileData.email;
    if (!visibleFields.phone) delete profileData.phoneNumber;
    if (!visibleFields.createdAt) delete profileData.createdAt;
    if (!visibleFields.updatedAt) delete profileData.updatedAt;
  }
  
  return profileData;
};

// Get user profile with visibility controls
export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('clubs', 'name category description')
      .populate('headingClubs', 'name category description');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Apply visibility filters
    const filteredProfile = filterProfileByVisibility(
      user,
      req.user?._id?.toString(),
      req.user?.role
    );

    res.status(200).json({ 
      success: true, 
      user: filteredProfile,
      metadata: {
        visibility: user.profileVisibility,
        isOwnProfile: req.user?._id?.toString() === req.params.id
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update user profile
export const updateUserProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const profileId = req.params.id;
    
    // Users can only update their own profile
    if (userId.toString() !== profileId && req.user.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'You can only update your own profile' 
      });
    }

    const allowedFields = ['firstName', 'lastName', 'phoneNumber', 'bio', 'profileImage'];
    const updates = {};

    Object.keys(req.body).forEach(key => {
      if (allowedFields.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    const user = await User.findByIdAndUpdate(
      profileId,
      updates,
      { new: true, runValidators: true }
    ).populate('clubs', 'name category')
     .populate('headingClubs', 'name category');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({ 
      success: true, 
      message: 'Profile updated successfully',
      user 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update profile visibility settings
export const updateProfileVisibility = async (req, res) => {
  try {
    const userId = req.user._id;
    const profileId = req.params.id;
    
    // Users can only update their own visibility settings
    if (userId.toString() !== profileId && req.user.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'You can only update your own visibility settings' 
      });
    }

    const { profileVisibility, visibleFields } = req.body;
    
    // Validate visibility level
    const validVisibility = ['public', 'internal', 'private'];
    if (profileVisibility && !validVisibility.includes(profileVisibility)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid visibility level. Must be: public, internal, or private' 
      });
    }

    const updates = {};
    if (profileVisibility) updates.profileVisibility = profileVisibility;
    if (visibleFields) updates.visibleFields = visibleFields;

    const user = await User.findByIdAndUpdate(
      profileId,
      updates,
      { new: true, runValidators: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({ 
      success: true, 
      message: 'Visibility settings updated',
      visibilitySettings: {
        profileVisibility: user.profileVisibility,
        visibleFields: user.visibleFields
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all users (Admin only) with pagination and filters
export const getAllUsers = async (req, res) => {
  try {
    const { role, department, page = 1, limit = 10 } = req.query;
    const filter = {};

    if (role) filter.role = role;
    if (department) filter.department = department;

    const skip = (page - 1) * limit;
    
    const users = await User.find(filter)
      .select('-password -otp -otpExpiry')
      .populate('clubs', 'name category')
      .populate('headingClubs', 'name category')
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

// Get user community profile (clubs and memberships)
export const getUserCommunityProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate({
        path: 'clubs',
        select: 'name category description members events createdAt',
        populate: {
          path: 'head',
          select: 'firstName lastName'
        }
      })
      .populate({
        path: 'headingClubs',
        select: 'name category description members events createdAt',
        populate: {
          path: 'head',
          select: 'firstName lastName'
        }
      });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Structure community data
    const communityProfile = {
      user: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        department: user.department,
        year: user.year,
        role: user.role,
        profileImage: user.profileImage
      },
      memberships: {
        total: user.clubs.length,
        clubs: user.clubs.map(club => ({
          _id: club._id,
          name: club.name,
          category: club.category,
          role: 'member',
          totalMembers: club.members ? club.members.length : 0,
          totalEvents: club.events ? club.events.length : 0,
          joinedDate: club.createdAt
        }))
      },
      leadership: {
        total: user.headingClubs.length,
        clubs: user.headingClubs.map(club => ({
          _id: club._id,
          name: club.name,
          category: club.category,
          role: 'head/coordinator',
          totalMembers: club.members ? club.members.length : 0,
          totalEvents: club.events ? club.events.length : 0,
          createdAt: club.createdAt
        }))
      }
    };

    res.status(200).json({ 
      success: true, 
      communityProfile 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Join club
export const joinClub = async (req, res) => {
  try {
    const { clubId } = req.body;
    const user = await User.findById(req.user._id);
    const club = await Club.findById(clubId);

    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    if (user.clubs.includes(clubId)) {
      return res.status(400).json({ success: false, message: 'Already a member' });
    }

    user.clubs.push(clubId);
    club.members.push(user._id);

    await user.save();
    await club.save();

    res.status(200).json({ 
      success: true, 
      message: 'Joined club successfully',
      club: {
        _id: club._id,
        name: club.name,
        category: club.category
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Leave club
export const leaveClub = async (req, res) => {
  try {
    const { clubId } = req.body;
    const user = await User.findById(req.user._id);
    const club = await Club.findById(clubId);

    if (!club) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    user.clubs = user.clubs.filter(id => id.toString() !== clubId);
    club.members = club.members.filter(id => id.toString() !== user._id.toString());

    await user.save();
    await club.save();

    res.status(200).json({ 
      success: true, 
      message: 'Left club successfully',
      club: {
        _id: club._id,
        name: club.name
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get user statistics
export const getUserStatistics = async (req, res) => {
  try {
    const userId = req.params.id;
    const user = await User.findById(userId)
      .populate('clubs')
      .populate('headingClubs');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const stats = {
      userId: user._id,
      userInfo: {
        name: `${user.firstName} ${user.lastName}`,
        department: user.department,
        year: user.year,
        role: user.role
      },
      communityStats: {
        clubsMember: user.clubs.length,
        clubsHeading: user.headingClubs.length,
        totalCommunityInvolvement: user.clubs.length + user.headingClubs.length
      },
      profileStats: {
        profileVisibility: user.profileVisibility,
        isVerified: user.isVerified,
        memberSince: user.createdAt,
        lastUpdated: user.updatedAt
      }
    };

    res.status(200).json({ 
      success: true, 
      statistics: stats 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
