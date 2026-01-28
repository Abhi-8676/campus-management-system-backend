import Event from '../models/Event.js';
import Club from '../models/Club.js';
import User from '../models/User.js';
import Booking from '../models/Booking.js';
import Resource from '../models/Resource.js';
import { Parser } from 'json2csv';

// EVENT PARTICIPATION ANALYTICS

export const getEventParticipationTrends = async (req, res) => {
  try {
    const { startDate, endDate, month } = req.query;

    let filter = {};
    if (startDate && endDate) {
      filter.startDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    } else if (month) {
      const [year, monthNum] = month.split('-');
      const start = new Date(year, monthNum - 1, 1);
      const end = new Date(year, monthNum, 0, 23, 59, 59);
      filter.startDate = { $gte: start, $lte: end };
    }

    const events = await Event.find(filter)
      .populate('organizer', 'firstName lastName department')
      .populate('clubs', 'name');

    // Calculate trends
    const trends = {
      totalEvents: events.length,
      totalParticipants: 0,
      averageParticipantsPerEvent: 0,
      eventsByStatus: {},
      eventsByType: {},
      participationTrend: [],
      mostPopularEventTypes: {},
      topOrganizers: {}
    };

    // Count participants
    events.forEach(event => {
      trends.totalParticipants += event.registeredParticipants?.length || 0;

      // By status
      trends.eventsByStatus[event.status] = (trends.eventsByStatus[event.status] || 0) + 1;

      // By type
      trends.eventsByType[event.eventType] = (trends.eventsByType[event.eventType] || 0) + 1;

      // Most popular types
      trends.mostPopularEventTypes[event.eventType] = 
        (trends.mostPopularEventTypes[event.eventType] || 0) + (event.registeredParticipants?.length || 0);

      // Top organizers
      if (event.organizer) {
        const orgName = event.organizer.firstName + ' ' + event.organizer.lastName;
        trends.topOrganizers[orgName] = (trends.topOrganizers[orgName] || 0) + 1;
      }
    });

    // Calculate average
    trends.averageParticipantsPerEvent = events.length > 0 
      ? (trends.totalParticipants / events.length).toFixed(2)
      : 0;

    // Sort top organizers
    trends.topOrganizers = Object.entries(trends.topOrganizers)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .reduce((obj, [key, val]) => ({ ...obj, [key]: val }), {});

    res.status(200).json({
      success: true,
      analytics: trends
    });
  } catch (error) {
    console.error('Error in getEventParticipationTrends:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// CLUB ACTIVITY & ENGAGEMENT ANALYTICS

export const getClubAnalytics = async (req, res) => {
  try {
    const { clubId, startDate, endDate } = req.query;

    let filter = {};
    if (startDate && endDate) {
      filter.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    let clubs;
    if (clubId) {
      clubs = await Club.findById(clubId).populate('members', 'firstName lastName department');
    } else {
      clubs = await Club.find().populate('members', 'firstName lastName department');
    }

    if (!clubs) {
      return res.status(404).json({ success: false, message: 'Club not found' });
    }

    clubs = Array.isArray(clubs) ? clubs : [clubs];

    const clubsArray = await Promise.all(
      clubs.map(async (club) => {
        // Get events for this club
        const events = await Event.find({
          clubs: club._id,
          ...filter
        });

        // Calculate metrics
        const totalMembers = club.members?.length || 0;
        const totalEvents = events.length;
        const totalParticipation = events.reduce((sum, event) => 
          sum + (event.registeredParticipants?.length || 0), 0
        );

        const averageParticipationRate = (totalEvents > 0 && totalMembers > 0)
          ? ((totalParticipation / (totalEvents * totalMembers)) * 100).toFixed(2)
          : 0;

        // Get engagement score (members * events * participation)
        const engagementScore = (totalMembers * totalEvents + totalParticipation).toFixed(2);

        return {
          clubId: club._id,
          clubName: club.name,
          totalMembers,
          headCount: club.head ? 1 : 0,
          totalEvents,
          totalParticipation,
          averageParticipationRate,
          engagementScore,
          mostActiveEvent: events.length > 0 
            ? events.reduce((max, e) => 
                (e.registeredParticipants?.length || 0) > (max.registeredParticipants?.length || 0) ? e : max
              ).title
            : 'N/A',
          membersByDepartment: club.members?.reduce((acc, member) => {
            if (!member) return acc;
            const dept = member.department || 'Unknown';
            acc[dept] = (acc[dept] || 0) + 1;
            return acc;
          }, {}) || {}
        };
      })
    );

    // Sort by engagement
    clubsArray.sort((a, b) => b.engagementScore - a.engagementScore);

    res.status(200).json({
      success: true,
      analytics: {
        totalClubs: clubsArray.length,
        totalMembers: clubsArray.reduce((sum, c) => sum + c.totalMembers, 0),
        totalEvents: clubsArray.reduce((sum, c) => sum + c.totalEvents, 0),
        clubs: clubsArray
      }
    });
  } catch (error) {
    console.error('Error in getClubAnalytics:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// RESOURCE UTILIZATION ANALYTICS

export const getResourceUtilizationAnalytics = async (req, res) => {
  try {
    const { resourceId, startDate, endDate } = req.query;

    let resourceFilter = {};
    let bookingFilter = { status: 'completed' };

    if (resourceId) {
      resourceFilter._id = resourceId;
    }

    if (startDate && endDate) {
      bookingFilter.endDateTime = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const resources = await Resource.find(resourceFilter);

    const resourcesAnalytics = await Promise.all(
      resources.map(async (resource) => {
        const bookings = await Booking.find({
          resource: resource._id,
          ...bookingFilter
        });

        // Calculate hours
        let totalHours = 0;
        bookings.forEach(booking => {
          const hours = (new Date(booking.endDateTime) - new Date(booking.startDateTime)) / (1000 * 60 * 60);
          totalHours += hours;
        });

        // Get all bookings (not just completed)
        const allBookings = await Booking.find({
          resource: resource._id,
          status: { $in: ['pending', 'approved', 'completed'] }
        });

        const utilizationRate = allBookings.length > 0
          ? (bookings.length / allBookings.length * 100).toFixed(2)
          : 0;

        // Peak usage
        const peakDays = bookings.reduce((acc, booking) => {
          if (booking.startDateTime) {
            try {
              const day = new Date(booking.startDateTime).toISOString().split('T')[0];
              acc[day] = (acc[day] || 0) + 1;
            } catch (e) {}
          }
          return acc;
        }, {});

        const mostBusyDay = Object.entries(peakDays).length > 0
          ? Object.entries(peakDays).sort((a, b) => b[1] - a[1])[0][0]
          : 'N/A';

        return {
          resourceId: resource._id,
          resourceName: resource.name,
          type: resource.type,
          location: resource.location,
          capacity: resource.capacity,
          totalBookings: allBookings.length,
          completedBookings: bookings.length,
          pendingBookings: allBookings.filter(b => b.status === 'pending').length,
          approvedBookings: allBookings.filter(b => b.status === 'approved').length,
          totalHoursUsed: totalHours.toFixed(2),
          averageHoursPerBooking: bookings.length > 0 
            ? (totalHours / bookings.length).toFixed(2)
            : 0,
          utilizationRate,
          mostBusyDay,
          topUsers: bookings.slice(0, 5).map(b => ({ userId: b.bookedBy, purpose: b.purpose }))
        };
      })
    );

    // Sort by utilization rate
    resourcesAnalytics.sort((a, b) => parseFloat(b.utilizationRate) - parseFloat(a.utilizationRate));

    const overallStats = {
      totalResources: resourcesAnalytics.length,
      totalBookings: resourcesAnalytics.reduce((sum, r) => sum + r.totalBookings, 0),
      totalHoursUsed: resourcesAnalytics.reduce((sum, r) => sum + parseFloat(r.totalHoursUsed), 0).toFixed(2),
      averageUtilizationRate: (resourcesAnalytics.reduce((sum, r) => sum + parseFloat(r.utilizationRate), 0) / resourcesAnalytics.length).toFixed(2)
    };

    res.status(200).json({
      success: true,
      analytics: {
        overall: overallStats,
        resources: resourcesAnalytics
      }
    });
  } catch (error) {
    console.error('Error in getResourceUtilizationAnalytics:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// BUDGET ANALYSIS

export const getBudgetAnalytics = async (req, res) => {
  try {
    const { startDate, endDate, status } = req.query;

    let filter = {};
    if (startDate && endDate) {
      filter.startDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }
    if (status) filter['budget.status'] = status;

    const events = await Event.find(filter)
      .populate('organizer', 'firstName lastName')
      .populate('clubs', 'name');

    const budgetAnalytics = {
      totalBudgetAllocated: 0,
      totalBudgetSpent: 0,
      budgetUtilizationRate: 0,
      budgetByStatus: {},
      eventsBudget: [],
      topSpenders: {},
      budgetEfficiency: {}
    };

    events.forEach(event => {
      budgetAnalytics.totalBudgetAllocated += event.budget?.allocated || 0;
      budgetAnalytics.totalBudgetSpent += event.budget?.spent || 0;

      const status = event.budget?.status || 'unknown';
      budgetAnalytics.budgetByStatus[status] = (budgetAnalytics.budgetByStatus[status] || 0) + 1;

      // Event budget details
      const eventBudgetInfo = {
        eventId: event._id,
        title: event.title,
        allocated: event.budget?.allocated || 0,
        spent: event.budget?.spent || 0,
        remaining: (event.budget?.allocated || 0) - (event.budget?.spent || 0),
        utilizationRate: event.budget?.allocated > 0
          ? ((event.budget?.spent / event.budget?.allocated) * 100).toFixed(2)
          : 0,
        participants: event.registeredParticipants?.length || 0,
        costPerParticipant: event.registeredParticipants?.length > 0
          ? ((event.budget?.spent || 0) / event.registeredParticipants.length).toFixed(2)
          : 0,
        organizer: event.organizer?.firstName + ' ' + event.organizer?.lastName
      };

      budgetAnalytics.eventsBudget.push(eventBudgetInfo);

      // Top spenders
      const orgName = event.organizer?.firstName + ' ' + event.organizer?.lastName;
      budgetAnalytics.topSpenders[orgName] = (budgetAnalytics.topSpenders[orgName] || 0) + (event.budget?.spent || 0);

      // Budget efficiency (low cost, high participation)
      const efficiency = event.registeredParticipants?.length > 0
        ? (event.registeredParticipants.length / (event.budget?.allocated || 1)).toFixed(2)
        : 0;
      budgetAnalytics.budgetEfficiency[event.title] = efficiency;
    });

    budgetAnalytics.budgetUtilizationRate = budgetAnalytics.totalBudgetAllocated > 0
      ? ((budgetAnalytics.totalBudgetSpent / budgetAnalytics.totalBudgetAllocated) * 100).toFixed(2)
      : 0;

    // Sort top spenders
    budgetAnalytics.topSpenders = Object.entries(budgetAnalytics.topSpenders)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .reduce((obj, [key, val]) => ({ ...obj, [key]: val }), {});

    // Sort by efficiency (high is better)
    budgetAnalytics.budgetEfficiency = Object.entries(budgetAnalytics.budgetEfficiency)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .reduce((obj, [key, val]) => ({ ...obj, [key]: val }), {});

    res.status(200).json({
      success: true,
      analytics: budgetAnalytics
    });
  } catch (error) {
    console.error('Error in getBudgetAnalytics:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// COMPREHENSIVE DASHBOARD ANALYTICS

export const getDashboardOverview = async (req, res) => {
  try {
    const { timeframe = 'month' } = req.query;

    let startDate = new Date();
    if (timeframe === 'month') {
      startDate.setMonth(startDate.getMonth() - 1);
    } else if (timeframe === 'quarter') {
      startDate.setMonth(startDate.getMonth() - 3);
    } else if (timeframe === 'year') {
      startDate.setFullYear(startDate.getFullYear() - 1);
    }

    const dateFilter = {
      $gte: startDate,
      $lte: new Date()
    };

    // Get metrics
    const totalUsers = await User.countDocuments();
    const totalClubs = await Club.countDocuments();
    const totalEvents = await Event.countDocuments({ startDate: dateFilter });
    const totalResources = await Resource.countDocuments();
    const totalBookings = await Booking.countDocuments({ createdAt: dateFilter });

    // Active users (participated in events)
    const activeUsers = await User.countDocuments({
      // Users who are in clubs
      clubs: { $exists: true, $ne: [] }
    });

    // Events metrics
    const events = await Event.find({ startDate: dateFilter });
    const totalParticipants = events.reduce((sum, e) => sum + (e.registeredParticipants?.length || 0), 0);
    const totalEventBudget = events.reduce((sum, e) => sum + (e.budget?.allocated || 0), 0);
    const totalEventSpent = events.reduce((sum, e) => sum + (e.budget?.spent || 0), 0);

    // Resource metrics
    const completedBookings = await Booking.countDocuments({
      status: 'completed',
      endDateTime: dateFilter
    });
    const resourceHours = await Booking.find({
      status: 'completed',
      endDateTime: dateFilter
    });

    let totalResourceHours = 0;
    resourceHours.forEach(booking => {
      const hours = (new Date(booking.endDateTime) - new Date(booking.startDateTime)) / (1000 * 60 * 60);
      totalResourceHours += hours;
    });

    // Pending approvals
    const pendingBookings = await Booking.countDocuments({ status: 'pending' });
    const pendingEvents = await Event.countDocuments({ status: 'pending' });

    const dashboard = {
      timeframe,
      dateRange: {
        from: startDate,
        to: new Date()
      },
      overview: {
        totalUsers,
        activeUsers,
        totalClubs,
        totalEvents,
        totalResources,
        totalBookings
      },
      events: {
        totalEvents,
        totalParticipants,
        averageParticipantsPerEvent: totalEvents > 0 ? (totalParticipants / totalEvents).toFixed(2) : 0,
        totalBudget: totalEventBudget.toFixed(2),
        totalSpent: totalEventSpent.toFixed(2),
        budgetUtilization: totalEventBudget > 0 ? ((totalEventSpent / totalEventBudget) * 100).toFixed(2) : 0,
        pendingApproval: pendingEvents
      },
      resources: {
        totalResources,
        totalBookings,
        completedBookings,
        totalHoursUsed: totalResourceHours.toFixed(2),
        averageHoursPerBooking: completedBookings > 0 ? (totalResourceHours / completedBookings).toFixed(2) : 0,
        utilizationRate: totalBookings > 0 ? ((completedBookings / totalBookings) * 100).toFixed(2) : 0,
        pendingApproval: pendingBookings
      },
      engagement: {
        membersPerClub: totalClubs > 0 ? (activeUsers / totalClubs).toFixed(2) : 0,
        eventsPerClub: totalClubs > 0 ? (totalEvents / totalClubs).toFixed(2) : 0,
        bookingsPerResource: totalResources > 0 ? (totalBookings / totalResources).toFixed(2) : 0
      }
    };

    res.status(200).json({
      success: true,
      dashboard
    });
  } catch (error) {
    console.error('Error in getDashboardOverview:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// EXPORT TO CSV

export const exportAnalyticsToCSV = async (req, res) => {
  try {
    const { analyticsType, startDate, endDate } = req.query;

    if (!analyticsType) {
      return res.status(400).json({
        success: false,
        message: 'Please specify analyticsType: events, clubs, resources, or budget'
      });
    }

    let data = [];
    let filename = '';

    const dateFilter = {};
    if (startDate && endDate) {
      dateFilter.$gte = new Date(startDate);
      dateFilter.$lte = new Date(endDate);
    }

    if (analyticsType === 'events') {
      filename = 'events-analytics.csv';
      const events = await Event.find(startDate ? { startDate: dateFilter } : {})
        .populate('organizer', 'firstName lastName')
        .populate('clubs', 'name');

      data = events.map(event => ({
        'Event ID': event._id,
        'Title': event.title,
        'Type': event.eventType,
        'Organizer': event.organizer?.firstName + ' ' + event.organizer?.lastName,
        'Start Date': new Date(event.startDate).toISOString().split('T')[0],
        'End Date': new Date(event.endDate).toISOString().split('T')[0],
        'Capacity': event.capacity,
        'Registered': event.registeredParticipants?.length || 0,
        'Status': event.status,
        'Budget Allocated': event.budget?.allocated || 0,
        'Budget Spent': event.budget?.spent || 0,
        'Visibility': event.visibility
      }));
    } else if (analyticsType === 'clubs') {
      filename = 'clubs-analytics.csv';
      const clubs = await Club.find().populate('members');

      data = clubs.map(club => ({
        'Club ID': club._id,
        'Club Name': club.name,
        'Category': club.category,
        'Total Members': club.members?.length || 0,
        'Head': club.head ? 'Yes' : 'No',
        'Contact Email': club.contact?.email || 'N/A',
        'Founded': new Date(club.createdAt).toISOString().split('T')[0]
      }));
    } else if (analyticsType === 'resources') {
      filename = 'resources-analytics.csv';
      const resources = await Resource.find();

      const resourceData = await Promise.all(
        resources.map(async (resource) => {
          const bookingCount = await Booking.countDocuments({
            resource: resource._id,
            status: 'completed'
          });
          const bookingHours = await Booking.find({
            resource: resource._id,
            status: 'completed'
          });

          let totalHours = 0;
          bookingHours.forEach(b => {
            const hours = (new Date(b.endDateTime) - new Date(b.startDateTime)) / (1000 * 60 * 60);
            totalHours += hours;
          });

          return {
            'Resource ID': resource._id,
            'Name': resource.name,
            'Type': resource.type,
            'Location': resource.location,
            'Capacity': resource.capacity,
            'Status': resource.status,
            'Total Bookings': bookingCount,
            'Total Hours Used': totalHours.toFixed(2),
            'Approval Required': resource.approvalRequired ? 'Yes' : 'No'
          };
        })
      );

      data = resourceData;
    } else if (analyticsType === 'budget') {
      filename = 'budget-analytics.csv';
      const events = await Event.find(startDate ? { startDate: dateFilter } : {})
        .populate('organizer', 'firstName lastName');

      data = events.map(event => ({
        'Event ID': event._id,
        'Title': event.title,
        'Organizer': event.organizer?.firstName + ' ' + event.organizer?.lastName,
        'Budget Allocated': event.budget?.allocated || 0,
        'Budget Spent': event.budget?.spent || 0,
        'Budget Remaining': (event.budget?.allocated || 0) - (event.budget?.spent || 0),
        'Budget Status': event.budget?.status || 'unknown',
        'Participants': event.registeredParticipants?.length || 0,
        'Cost Per Participant': event.registeredParticipants?.length > 0
          ? ((event.budget?.spent || 0) / event.registeredParticipants.length).toFixed(2)
          : 0,
        'Start Date': new Date(event.startDate).toISOString().split('T')[0]
      }));
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid analyticsType'
      });
    }

    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No data found for the specified criteria'
      });
    }

    // Convert to CSV
    const csv = new Parser({ fields: Object.keys(data[0]) }).parse(data);

    res.header('Content-Type', 'text/csv');
    res.header('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// EXPORT TO EXCEL

export const exportAnalyticsToExcel = async (req, res) => {
  try {
    const { analyticsType, startDate, endDate } = req.query;

    if (!analyticsType) {
      return res.status(400).json({
        success: false,
        message: 'Please specify analyticsType: events, clubs, resources, or budget'
      });
    }

    let data = [];
    let filename = '';

    const dateFilter = {};
    if (startDate && endDate) {
      dateFilter.$gte = new Date(startDate);
      dateFilter.$lte = new Date(endDate);
    }

    if (analyticsType === 'events') {
      filename = 'events-analytics.xlsx';
      const events = await Event.find(startDate ? { startDate: dateFilter } : {})
        .populate('organizer', 'firstName lastName')
        .populate('clubs', 'name');

      data = events.map(event => ({
        'Event ID': event._id.toString(),
        'Title': event.title,
        'Type': event.eventType,
        'Organizer': event.organizer?.firstName + ' ' + event.organizer?.lastName,
        'Start Date': new Date(event.startDate).toISOString().split('T')[0],
        'End Date': new Date(event.endDate).toISOString().split('T')[0],
        'Capacity': event.capacity,
        'Registered': event.registeredParticipants?.length || 0,
        'Status': event.status,
        'Budget Allocated': event.budget?.allocated || 0,
        'Budget Spent': event.budget?.spent || 0,
        'Visibility': event.visibility
      }));
    } else if (analyticsType === 'clubs') {
      filename = 'clubs-analytics.xlsx';
      const clubs = await Club.find().populate('members');

      data = clubs.map(club => ({
        'Club ID': club._id.toString(),
        'Club Name': club.name,
        'Category': club.category,
        'Total Members': club.members?.length || 0,
        'Head': club.head ? 'Yes' : 'No',
        'Contact Email': club.contact?.email || 'N/A',
        'Founded': new Date(club.createdAt).toISOString().split('T')[0]
      }));
    } else if (analyticsType === 'resources') {
      filename = 'resources-analytics.xlsx';
      const resources = await Resource.find();

      const resourceData = await Promise.all(
        resources.map(async (resource) => {
          const bookingCount = await Booking.countDocuments({
            resource: resource._id,
            status: 'completed'
          });
          const bookingHours = await Booking.find({
            resource: resource._id,
            status: 'completed'
          });

          let totalHours = 0;
          bookingHours.forEach(b => {
            const hours = (new Date(b.endDateTime) - new Date(b.startDateTime)) / (1000 * 60 * 60);
            totalHours += hours;
          });

          return {
            'Resource ID': resource._id.toString(),
            'Name': resource.name,
            'Type': resource.type,
            'Location': resource.location,
            'Capacity': resource.capacity,
            'Status': resource.status,
            'Total Bookings': bookingCount,
            'Total Hours Used': parseFloat(totalHours.toFixed(2)),
            'Approval Required': resource.approvalRequired ? 'Yes' : 'No'
          };
        })
      );

      data = resourceData;
    } else if (analyticsType === 'budget') {
      filename = 'budget-analytics.xlsx';
      const events = await Event.find(startDate ? { startDate: dateFilter } : {})
        .populate('organizer', 'firstName lastName');

      data = events.map(event => ({
        'Event ID': event._id.toString(),
        'Title': event.title,
        'Organizer': event.organizer?.firstName + ' ' + event.organizer?.lastName,
        'Budget Allocated': event.budget?.allocated || 0,
        'Budget Spent': event.budget?.spent || 0,
        'Budget Remaining': (event.budget?.allocated || 0) - (event.budget?.spent || 0),
        'Budget Status': event.budget?.status || 'unknown',
        'Participants': event.registeredParticipants?.length || 0,
        'Cost Per Participant': event.registeredParticipants?.length > 0
          ? parseFloat(((event.budget?.spent || 0) / event.registeredParticipants.length).toFixed(2))
          : 0,
        'Start Date': new Date(event.startDate).toISOString().split('T')[0]
      }));
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid analyticsType'
      });
    }

    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No data found for the specified criteria'
      });
    }

    // Convert to CSV format
    const parser = new Parser();
    const csv = parser.parse(data);

    // Generate buffer and send as CSV file
    const buffer = Buffer.from(csv, 'utf-8');
    
    res.header('Content-Type', 'text/csv');
    res.header('Content-Disposition', `attachment; filename="${filename.replace('.xlsx', '.csv')}"`);
    res.send(buffer);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// DEPARTMENTAL ANALYTICS

export const getDepartmentalAnalytics = async (req, res) => {
  try {
    const { department } = req.query;

    let userFilter = {};
    if (department) {
      userFilter.department = department;
    }

    const users = await User.find(userFilter).populate('clubs');

    const departmentalData = await Promise.all(
      [...new Set(users.map(u => u.department))].map(async (dept) => {
        const deptUsers = users.filter(u => u.department === dept);
        const deptUserIds = deptUsers.map(u => u._id);

        // Events participated by department
        const events = await Event.find({
          registeredParticipants: { $in: deptUserIds }
        });

        // Bookings by department
        const bookings = await Booking.find({
          bookedBy: { $in: deptUserIds }
        });

        const totalMembers = deptUsers.length;
        const totalClubMemberships = deptUsers.reduce((sum, u) => sum + (u.clubs?.length || 0), 0);
        const totalEventParticipation = events.length;
        const totalResourceBookings = bookings.length;

        return {
          department: dept,
          totalMembers,
          averageClubsPerMember: totalMembers > 0 ? (totalClubMemberships / totalMembers).toFixed(2) : 0,
          totalEventParticipations: totalEventParticipation,
          totalResourceBookings,
          activeMembers: deptUsers.filter(u => u.clubs && u.clubs.length > 0).length,
          engagementRate: totalMembers > 0 
            ? ((deptUsers.filter(u => u.clubs && u.clubs.length > 0).length / totalMembers) * 100).toFixed(2)
            : 0
        };
      })
    );

    res.status(200).json({
      success: true,
      analytics: departmentalData.sort((a, b) => parseFloat(b.engagementRate) - parseFloat(a.engagementRate))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
