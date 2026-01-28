import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './config/database.js';

// Load environment variables
dotenv.config();

// Import routes
import authRoutes from './routes/auth.js';
import eventRoutes from './routes/events.js';
import resourceRoutes from './routes/resources.js';
import bookingRoutes from './routes/bookings.js';
import userRoutes from './routes/users.js';
import adminRoutes from './routes/admin.js';
import analyticsRoutes from './routes/analytics.js';
import messagingRoutes from './routes/messaging.js';
import collaborationRoutes from './routes/collaboration.js';
import notificationRoutes from './routes/notifications.js';
import clubRoutes from './routes/clubs.js';
import reminderRoutes from './routes/reminders.js';

// Import services
import { reminderScheduler } from './services/reminderScheduler.js';

const app = express();

// Middleware
// Flexible CORS for development: allow configured origin plus common dev ports
const allowedOrigins = [process.env.CORS_ORIGIN, 'http://localhost:5173', 'http://localhost:5174']
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // allow requests with no origin (like curl or server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('CORS policy: Origin not allowed'));
  },
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/messaging', messagingRoutes);
app.use('/api/collaboration', collaborationRoutes);
app.use('/api/clubs', clubRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api', notificationRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'Server is running' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

const PORT = process.env.PORT || 5000;

// Connect to MongoDB and start server
const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

    // Start reminder scheduler
    if (process.env.ENABLE_REMINDERS !== 'false') {
      reminderScheduler.start();
    }
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();

export default app;
