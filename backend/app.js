const express = require('express');
const cors = require('cors');
const requestLogger = require('./middleware/requestLogger');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const hubRoutes = require('./routes/hubRoutes');
const parcelRoutes = require('./routes/parcelRoutes');

const app = express();

// 1. Global request logger
app.use(requestLogger);

// 2. CORS & JSON body parser
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || true,
    exposedHeaders: ['X-Cache'],
  })
);
app.use(express.json());

// Health check
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({ success: true, message: 'SwiftParcel API is running' });
});

// 3. API v1 routers
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/hubs', hubRoutes);
app.use('/api/v1/parcels', parcelRoutes);

// 4. 404 handler for unknown routes
app.use(notFoundHandler);

// 5. Global error handler registered last
app.use(errorHandler);

module.exports = app;
