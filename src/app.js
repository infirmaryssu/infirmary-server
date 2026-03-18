const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const authRoutes = require('./routes/auth.routes');
const appointmentRoutes = require('./routes/appointment.routes');
const notificationRoutes = require('./routes/notification.routes');
const consultationRoutes = require('./routes/consultation.routes');
const medicalRecordRoutes = require('./routes/medicalRecord.routes');
const activityLogRoutes = require('./routes/activityLog.routes');
const adminRoutes = require('./routes/admin.routes');
const kioskRoutes = require('./routes/kiosk.routes');
const queueRoutes = require('./routes/queue.routes');

const path = require('path');

const app = express();

app.use(cors());
app.use(express.json());
app.use(helmet());
app.use(morgan('dev'));

// Serve uploaded images (compressed); allow cross-origin so img tags work from the client app
app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  },
  express.static(path.join(process.cwd(), 'uploads'))
);

app.get('/', (req, res) => {
  res.send('Infirmary Booking API is running');
});

app.use('/api/auth', authRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/medical-records', medicalRecordRoutes);
app.use('/api/activity-logs', activityLogRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/kiosk', kioskRoutes);
app.use('/api/queues', queueRoutes);

module.exports = app;

