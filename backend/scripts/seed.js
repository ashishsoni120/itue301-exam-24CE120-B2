require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const Parcel = require('../models/Parcel');
const { calculateCharge } = require('../utils/parcelRules');

const SEED_HUBS = [
  {
    name: 'Ahmedabad Central Dispatch',
    city: 'Ahmedabad',
    pincode: '380001',
    isOperational: true,
  },
  {
    name: 'Surat Ring Road Hub',
    city: 'Surat',
    pincode: '395002',
    isOperational: true,
  },
  {
    name: 'Vadodara Alkapuri Depot',
    city: 'Vadodara',
    pincode: '390007',
    isOperational: true,
  },
  {
    name: 'Rajkot Maintenance Yard',
    city: 'Rajkot',
    pincode: '360001',
    isOperational: false,
  },
];

async function seed() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required to run seed script');
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB for seeding');

  for (const hubData of SEED_HUBS) {
    await Hub.findOneAndUpdate(
      { name: hubData.name },
      { $setOnInsert: hubData },
      { upsert: true, new: true }
    );
  }
  const hubs = await Hub.find().sort({ city: 1 });
  console.log(`Hubs present: ${hubs.length}`);

  const demoPasswordHash = await bcrypt.hash('Swift@123', 10);

  const demoCustomer = await Customer.findOneAndUpdate(
    { email: 'customer@swiftparcel.in' },
    {
      $setOnInsert: {
        name: 'Aarav Patel',
        email: 'customer@swiftparcel.in',
        password: demoPasswordHash,
        phone: '9876543210',
        role: 'customer',
      },
    },
    { upsert: true, new: true }
  );

  await Customer.findOneAndUpdate(
    { email: 'agent@swiftparcel.in' },
    {
      $setOnInsert: {
        name: 'Meera Shah',
        email: 'agent@swiftparcel.in',
        password: demoPasswordHash,
        phone: '9876500112',
        role: 'agent',
      },
    },
    { upsert: true, new: true }
  );

  const existingParcels = await Parcel.countDocuments({ customerId: demoCustomer._id });
  if (existingParcels === 0 && hubs.length >= 2) {
    const operationalHubs = hubs.filter((h) => h.isOperational);
    const hubA = operationalHubs[0] || hubs[0];
    const hubB = operationalHubs[1] || hubs[0];

    await Parcel.insertMany([
      {
        trackingId: 'SP2608011001',
        customerId: demoCustomer._id,
        originHubId: hubA._id,
        destinationCity: 'Mumbai',
        weightKg: 2,
        serviceType: 'express',
        charge: calculateCharge(2, 'express'),
        status: 'booked',
      },
      {
        trackingId: 'SP2608011002',
        customerId: demoCustomer._id,
        originHubId: hubB._id,
        destinationCity: 'Pune',
        weightKg: 4.5,
        serviceType: 'standard',
        charge: calculateCharge(4.5, 'standard'),
        status: 'in-transit',
      },
      {
        trackingId: 'SP2608011003',
        customerId: demoCustomer._id,
        originHubId: hubA._id,
        destinationCity: 'Jaipur',
        weightKg: 1.5,
        serviceType: 'express',
        charge: calculateCharge(1.5, 'express'),
        status: 'out-for-delivery',
      },
      {
        trackingId: 'SP2608011004',
        customerId: demoCustomer._id,
        originHubId: hubB._id,
        destinationCity: 'Bengaluru',
        weightKg: 3,
        serviceType: 'standard',
        charge: calculateCharge(3, 'standard'),
        status: 'delivered',
      },
    ]);
    console.log('Seeded 4 sample parcels for demo customer');
  }

  console.log('Seed complete.');
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
