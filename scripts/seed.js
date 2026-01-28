/**
 * Database Seeding Script for Campus Management System
 * Run this after ensuring MongoDB is connected and tables exist
 * 
 * Usage: node scripts/seed.js
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Club from '../models/Club.js';
import Event from '../models/Event.js';
import Resource from '../models/Resource.js';

dotenv.config();

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/campus-management');
    console.log('MongoDB Connected for Seeding');
  } catch (error) {
    console.error('MongoDB Connection Error:', error.message);
    process.exit(1);
  }
};

const seedDatabase = async () => {
  try {
    // Clear existing data
    await User.deleteMany({});
    await Club.deleteMany({});
    await Event.deleteMany({});
    await Resource.deleteMany({});
    console.log('Cleared existing data');

    // Create Admin User
    const adminUser = await User.create({
      firstName: process.env.FN_ADMIN,
      lastName: process.env.LN_ADMIN,
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
      department: 'CSE',
      year: 4,
      role: 'admin',
      isVerified: true
    });
    console.log('✓ Admin user created');

    // Create Sample Users
    const organizer = await User.create({
      firstName: process.env.FN_ORGANIZER,
      lastName: process.env.LN_ORGANIZER,
      email: process.env.ORGANIZER_EMAIL,
      password: process.env.ORGANIZER_PASSWORD,
      department: 'ECE',
      year: 3,
      role: 'organizer',
      isVerified: true
    });

    const participant1 = await User.create({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@campus.edu',
      password: 'john123',
      department: 'CSE',
      year: 2,
      role: 'participant',
      isVerified: true
    });

    const participant2 = await User.create({
      firstName: 'Emma',
      lastName: 'Smith',
      email: 'emma@campus.edu',
      password: 'emma123',
      department: 'ME',
      year: 1,
      role: 'participant',
      isVerified: true
    });

    console.log('✓ Sample users created');

    // Create Clubs
    const techClub = await Club.create({
      name: 'Tech Innovators Club',
      description: 'A club for tech enthusiasts and developers',
      category: 'technical',
      head: organizer._id,
      members: [participant1._id, participant2._id],
      contact: {
        email: 'tech@campus.edu',
        phone: '+91-9999999999'
      }
    });

    const sportClub = await Club.create({
      name: 'Sports Club',
      description: 'Sports and fitness activities',
      category: 'sports',
      head: adminUser._id,
      members: [participant1._id],
      contact: {
        email: 'sports@campus.edu',
        phone: '+91-8888888888'
      }
    });

    console.log('✓ Clubs created');

    // Update users with club memberships
    await User.findByIdAndUpdate(organizer._id, { clubs: [techClub._id], headingClubs: [techClub._id] });
    await User.findByIdAndUpdate(participant1._id, { clubs: [techClub._id, sportClub._id] });
    await User.findByIdAndUpdate(participant2._id, { clubs: [techClub._id] });

    // Create Events
    const event1 = await Event.create({
      title: 'React Workshop 2024',
      description: 'Learn React fundamentals with hands-on projects',
      eventType: 'workshop',
      startDate: new Date('2024-02-15'),
      endDate: new Date('2024-02-15'),
      location: 'Building A, Hall 201',
      capacity: 50,
      organizer: organizer._id,
      clubs: [techClub._id],
      status: 'approved',
      approvedBy: adminUser._id,
      visibility: 'public',
      budget: {
        allocated: 10000,
        spent: 0,
        status: 'approved'
      },
      registeredParticipants: [participant1._id, participant2._id]
    });

    const event2 = await Event.create({
      title: 'Annual Sports Meet',
      description: 'Inter-department sports competition',
      eventType: 'social',
      startDate: new Date('2024-02-20'),
      endDate: new Date('2024-02-22'),
      location: 'Sports Ground',
      capacity: 200,
      organizer: adminUser._id,
      clubs: [sportClub._id],
      status: 'approved',
      approvedBy: adminUser._id,
      visibility: 'public',
      budget: {
        allocated: 50000,
        spent: 25000,
        status: 'approved'
      },
      registeredParticipants: [participant1._id]
    });

    const event3 = await Event.create({
      title: 'Web Development Bootcamp',
      description: 'Intensive 5-day bootcamp on full-stack web development',
      eventType: 'workshop',
      startDate: new Date('2024-03-01'),
      endDate: new Date('2024-03-05'),
      location: 'Lab 301, Building B',
      capacity: 30,
      organizer: organizer._id,
      clubs: [techClub._id],
      status: 'pending',
      visibility: 'internal',
      budget: {
        allocated: 15000,
        spent: 0,
        status: 'pending'
      },
      registeredParticipants: []
    });

    console.log('✓ Events created');

    // Create Resources
    const room201 = await Resource.create({
      name: 'Seminar Hall 201',
      description: 'Large seminar hall with AV equipment',
      type: 'room',
      location: 'Building A, Floor 2',
      capacity: 100,
      status: 'available',
      approvalRequired: true
    });

    const projector1 = await Resource.create({
      name: 'Projector - 4K',
      description: 'Advanced 4K projector for presentations',
      type: 'equipment',
      location: 'Lab 301',
      capacity: 1,
      status: 'available',
      approvalRequired: false
    });

    const lab301 = await Resource.create({
      name: 'Computer Lab 301',
      description: 'Lab with 40 high-end computers',
      type: 'lab',
      location: 'Building B, Floor 3',
      capacity: 40,
      status: 'available',
      approvalRequired: true
    });

    const soundSystem = await Resource.create({
      name: 'Sound System - Premium',
      description: 'Professional sound system for events',
      type: 'equipment',
      location: 'Storage Room 105',
      capacity: 1,
      status: 'available',
      approvalRequired: false
    });

    console.log('✓ Resources created');

    // Add event to clubs
    await Club.findByIdAndUpdate(techClub._id, { 
      events: [event1._id, event3._id] 
    });

    await Club.findByIdAndUpdate(sportClub._id, { 
      events: [event2._id] 
    });

    console.log('✅ Database seeded successfully!');
    console.log('\n--- Test Credentials ---');
    console.log('Admin:');
    console.log('  Email: admin@campus.edu');
    console.log('  Password: admin123');
    console.log('\nOrganizer:');
    console.log('  Email: sarah@campus.edu');
    console.log('  Password: sarah123');
    console.log('\nParticipant:');
    console.log('  Email: john@campus.edu');
    console.log('  Password: john123');
    console.log('---\n');

  } catch (error) {
    console.error('Seeding Error:', error.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('Database connection closed');
  }
};

// Run seeding
connectDB().then(() => {
  seedDatabase();
});
