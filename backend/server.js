require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');

// Register async parcel-booked notification listener once at server startup
require('./listeners/notificationListener');

const PORT = Number(process.env.PORT) || 5000;
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error('MONGO_URI is not set in environment variables');
  process.exit(1);
}

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set in environment variables');
  process.exit(1);
}

async function startServer() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');

    app.listen(PORT, () => {
      console.log(`SwiftParcel API listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start SwiftParcel server:', err.message);
    process.exit(1);
  }
}

startServer();
