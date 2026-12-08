const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('../listeners/notificationListener');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = require('../app');
const Customer = require('../models/Customer');
const Hub = require('../models/Hub');
const Parcel = require('../models/Parcel');
const { cache, HUBS_CACHE_KEY } = require('../utils/cache');

const runId = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

describe('SwiftParcel API Integration Tests', () => {
  const createdCustomerIds = [];
  const createdHubIds = [];
  const createdParcelIds = [];

  // Track [NOTIFY] lifecycle per trackingId without suppressing console output
  const originalConsoleLog = console.log;
  const notificationTracker = new Map();

  function getOrCreateNotificationEntry(trackingId) {
    if (!notificationTracker.has(trackingId)) {
      let resolveDone;
      const donePromise = new Promise((resolve) => {
        resolveDone = resolve;
      });
      notificationTracker.set(trackingId, {
        startAt: null,
        doneAt: null,
        donePromise,
        resolveDone,
      });
    }
    return notificationTracker.get(trackingId);
  }

  let operationalHub;
  let nonOperationalHub;
  let agentToken;
  let customerUser;
  let customerToken;
  let otherCustomerToken;

  before(async () => {
    assert.ok(process.env.MONGO_URI, 'MONGO_URI must be configured in .env');
    assert.ok(process.env.JWT_SECRET, 'JWT_SECRET must be configured in .env');

    console.log = (...args) => {
      const line = args.map((a) => String(a)).join(' ');
      const startMatch = line.match(/^\[NOTIFY\] start\s+\S+\s+\|\s+trackingId=(\S+)/);
      if (startMatch) {
        const entry = getOrCreateNotificationEntry(startMatch[1]);
        entry.startAt = performance.now();
      }
      const doneMatch = line.match(
        /^\[NOTIFY\] done\s+\S+\s+\|\s+SMS dispatch simulated for (\S+)/
      );
      if (doneMatch) {
        const entry = getOrCreateNotificationEntry(doneMatch[1]);
        entry.doneAt = performance.now();
        entry.resolveDone(entry);
      }
      originalConsoleLog(...args);
    };

    await mongoose.connect(process.env.MONGO_URI);

    operationalHub = await Hub.create({
      name: `Test Operational Hub ${runId}`,
      city: 'Ahmedabad',
      pincode: '380001',
      isOperational: true,
    });
    createdHubIds.push(operationalHub._id);

    nonOperationalHub = await Hub.create({
      name: `Test Maintenance Hub ${runId}`,
      city: 'Rajkot',
      pincode: '360001',
      isOperational: false,
    });
    createdHubIds.push(nonOperationalHub._id);

    const agentPassword = 'AgentPass@123';
    const agentPasswordHash = await bcrypt.hash(agentPassword, 10);
    const agentEmail = `test-agent-${runId}@swiftparcel.test`;
    const agentDoc = await Customer.create({
      name: 'Test Agent',
      email: agentEmail,
      password: agentPasswordHash,
      phone: '9800000001',
      role: 'agent',
    });
    createdCustomerIds.push(agentDoc._id);

    const agentLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: agentEmail, password: agentPassword });
    assert.equal(agentLoginRes.status, 200);
    agentToken = agentLoginRes.body.token;

    cache.flushAll();
  });

  after(async () => {
    try {
      // Wait for all emitted [NOTIFY] 2000ms timers to finish cleanly before closing DB
      const pending = Array.from(notificationTracker.values()).map((entry) => entry.donePromise);
      await Promise.all(pending);

      if (operationalHub) {
        await Hub.updateOne({ _id: operationalHub._id }, { $set: { isOperational: true } });
      }
      if (nonOperationalHub) {
        await Hub.updateOne({ _id: nonOperationalHub._id }, { $set: { isOperational: false } });
      }

      if (createdParcelIds.length > 0 || createdCustomerIds.length > 0) {
        await Parcel.deleteMany({
          $or: [
            { _id: { $in: createdParcelIds } },
            { customerId: { $in: createdCustomerIds } },
          ],
        });
      }
      if (createdHubIds.length > 0) {
        await Hub.deleteMany({ _id: { $in: createdHubIds } });
      }
      if (createdCustomerIds.length > 0) {
        await Customer.deleteMany({ _id: { $in: createdCustomerIds } });
      }

      cache.flushAll();
    } finally {
      console.log = originalConsoleLog;
      await mongoose.disconnect();
    }
  });

  it('1. Health endpoint succeeds and 404 unknown route returns JSON without stack trace', async () => {
    const healthRes = await request(app).get('/api/v1/health');
    assert.equal(healthRes.status, 200);
    assert.deepEqual(healthRes.body, {
      success: true,
      message: 'SwiftParcel API is running',
    });

    const notFoundRes = await request(app).get(`/api/v1/does-not-exist-${runId}`);
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundRes.body.success, false);
    assert.equal(typeof notFoundRes.body.message, 'string');
    assert.equal(notFoundRes.body.stack, undefined);
    assert.equal(JSON.stringify(notFoundRes.body).includes('at '), false);
  });

  it('2. Auth register hashes password, forces customer role, hides hash, rejects duplicates (409) & invalid schema (400)', async () => {
    const email = `customer-${runId}@swiftparcel.test`;
    const plainPassword = 'Customer@123';

    const registerRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Riya Sharma',
      email,
      password: plainPassword,
      phone: '9876543210',
      role: 'agent', // Attempt privilege escalation
    });

    assert.equal(registerRes.status, 201);
    assert.equal(registerRes.body.success, true);
    assert.equal(registerRes.body.customer.role, 'customer');
    assert.equal(registerRes.body.customer.password, undefined);
    assert.equal(JSON.stringify(registerRes.body).includes(plainPassword), false);

    customerUser = registerRes.body.customer;
    createdCustomerIds.push(customerUser.id);

    const dbCustomer = await Customer.findById(customerUser.id).select('+password');
    assert.ok(dbCustomer);
    assert.equal(dbCustomer.role, 'customer');
    assert.notEqual(dbCustomer.password, plainPassword);
    assert.equal(await bcrypt.compare(plainPassword, dbCustomer.password), true);

    // Duplicate email -> 409
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Duplicate User',
      email,
      password: plainPassword,
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.success, false);

    // Invalid schema input -> 400 ValidationError
    const invalidRes = await request(app).post('/api/v1/auth/register').send({
      name: '',
      email: 'not-an-email',
      password: plainPassword,
    });
    assert.equal(invalidRes.status, 400);
    assert.equal(invalidRes.body.success, false);
    assert.ok(Array.isArray(invalidRes.body.errors));
    assert.ok(invalidRes.body.errors.length >= 1);
  });

  it('3. Auth login verifies bcrypt hash, issues JWT with id and role, and rejects bad password with 401', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: customerUser.email,
      password: 'Customer@123',
    });

    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.success, true);
    assert.ok(loginRes.body.token);

    const decoded = jwt.verify(loginRes.body.token, process.env.JWT_SECRET);
    assert.equal(decoded.id, customerUser.id);
    assert.equal(decoded.role, 'customer');
    customerToken = loginRes.body.token;

    const badPassRes = await request(app).post('/api/v1/auth/login').send({
      email: customerUser.email,
      password: 'WrongPassword@123',
    });
    assert.equal(badPassRes.status, 401);
    assert.equal(badPassRes.body.success, false);
  });

  it('4. Middleware guards enforce 401 without token, 403 for wrong role, and 400 for invalid ObjectId (CastError)', async () => {
    const unauthRes = await request(app).get('/api/v1/parcels/my');
    assert.equal(unauthRes.status, 401);
    assert.equal(unauthRes.body.success, false);

    const forbiddenRes = await request(app)
      .patch(`/api/v1/hubs/${operationalHub._id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({});
    assert.equal(forbiddenRes.status, 403);
    assert.equal(forbiddenRes.body.success, false);

    const castErrRes = await request(app)
      .patch('/api/v1/hubs/not-a-valid-objectid')
      .set('Authorization', `Bearer ${agentToken}`)
      .send({});
    assert.equal(castErrRes.status, 400);
    assert.equal(castErrRes.body.success, false);
    assert.equal(castErrRes.body.message, 'Invalid identifier format');
  });

  it('5. Hubs & node-cache serve MISS then 3 HITs, record 3 MISS / 3 HIT timings, and invalidate on agent PATCH', async () => {
    cache.del(HUBS_CACHE_KEY);

    const missTimesMs = [];
    const hitTimesMs = [];

    // 4 consecutive calls: 1st MISS, next 3 HIT
    for (let i = 0; i < 4; i += 1) {
      const t0 = performance.now();
      const res = await request(app).get('/api/v1/hubs');
      const elapsed = Number((performance.now() - t0).toFixed(2));

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.hubs));

      if (i === 0) {
        assert.equal(res.headers['x-cache'], 'MISS');
        assert.equal(res.body.cache, 'MISS');
        missTimesMs.push(elapsed);
      } else {
        assert.equal(res.headers['x-cache'], 'HIT');
        assert.equal(res.body.cache, 'HIT');
        hitTimesMs.push(elapsed);
      }
    }

    // 2 additional MISS calls by clearing cache between calls to record 3 MISS times total
    for (let i = 0; i < 2; i += 1) {
      cache.del(HUBS_CACHE_KEY);
      const t0 = performance.now();
      const res = await request(app).get('/api/v1/hubs');
      const elapsed = Number((performance.now() - t0).toFixed(2));

      assert.equal(res.status, 200);
      assert.equal(res.headers['x-cache'], 'MISS');
      assert.equal(res.body.cache, 'MISS');
      missTimesMs.push(elapsed);
    }

    originalConsoleLog(
      `[PERF] Hubs 3 MISS times (ms): ${missTimesMs.join(', ')} | 3 HIT times (ms): ${hitTimesMs.join(', ')}`
    );

    // Cache is now populated; agent toggles hub -> invalidates cache
    const toggleOffRes = await request(app)
      .patch(`/api/v1/hubs/${operationalHub._id}`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({});
    assert.equal(toggleOffRes.status, 200);
    assert.equal(toggleOffRes.body.hub.isOperational, false);

    // Very next GET /api/v1/hubs must be MISS and reflect updated state
    const afterPatchGetRes = await request(app).get('/api/v1/hubs');
    assert.equal(afterPatchGetRes.status, 200);
    assert.equal(afterPatchGetRes.headers['x-cache'], 'MISS');
    assert.equal(afterPatchGetRes.body.cache, 'MISS');
    const updatedHub = afterPatchGetRes.body.hubs.find(
      (h) => String(h._id) === String(operationalHub._id)
    );
    assert.ok(updatedHub);
    assert.equal(updatedHub.isOperational, false);

    // Toggle hub back to operational
    const toggleBackRes = await request(app)
      .patch(`/api/v1/hubs/${operationalHub._id}`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({});
    assert.equal(toggleBackRes.status, 200);
    assert.equal(toggleBackRes.body.hub.isOperational, true);
  });

  it('6. Parcels enforce validateParcel, hub operationality, authoritative charge, async notify, ownership, cancel & status transitions', async () => {
    // 6a. validateParcel rejects invalid fields with 400 BEFORE DB call (invalid ObjectId would otherwise CastError)
    const emptyDestRes = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: 'not-an-id',
        destinationCity: '   ',
        weightKg: 2,
        serviceType: 'express',
      });
    assert.equal(emptyDestRes.status, 400);
    assert.equal(emptyDestRes.body.success, false);
    assert.match(emptyDestRes.body.message, /Destination city/i);

    const nonNumWeightRes = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: 'not-an-id',
        destinationCity: 'Pune',
        weightKg: '2',
        serviceType: 'express',
      });
    assert.equal(nonNumWeightRes.status, 400);
    assert.equal(nonNumWeightRes.body.success, false);
    assert.match(nonNumWeightRes.body.message, /Weight/i);

    const badServiceRes = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: 'not-an-id',
        destinationCity: 'Pune',
        weightKg: 2,
        serviceType: 'same-day',
      });
    assert.equal(badServiceRes.status, 400);
    assert.equal(badServiceRes.body.success, false);
    assert.match(badServiceRes.body.message, /Service type/i);

    // 6b. Booking against non-operational hub returns 400
    const nonOpBookRes = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: nonOperationalHub._id.toString(),
        destinationCity: 'Mumbai',
        weightKg: 2,
        serviceType: 'express',
      });
    assert.equal(nonOpBookRes.status, 400);
    assert.equal(nonOpBookRes.body.success, false);

    // 6c. Booking against operational hub ignores client charge: 1, computes 135, returns 201 before 2000ms [NOTIFY] done
    const bookStart = performance.now();
    const bookRes1 = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: operationalHub._id.toString(),
        destinationCity: 'Mumbai',
        weightKg: 2,
        serviceType: 'express',
        charge: 1,
      });
    const bookHttpDurationMs = Number((performance.now() - bookStart).toFixed(2));

    assert.equal(bookRes1.status, 201);
    assert.equal(bookRes1.body.success, true);
    const parcel1 = bookRes1.body.parcel;
    createdParcelIds.push(parcel1._id);

    assert.equal(parcel1.charge, 135);
    assert.equal(parcel1.status, 'booked');
    assert.ok(bookHttpDurationMs < 1500, `Expected HTTP 201 < 1500ms, got ${bookHttpDurationMs}ms`);

    const notifyEntry1 = notificationTracker.get(parcel1.trackingId);
    assert.ok(notifyEntry1, '[NOTIFY] start should fire immediately');
    assert.ok(notifyEntry1.startAt !== null, '[NOTIFY] start timestamp should be recorded');
    assert.equal(
      notifyEntry1.doneAt,
      null,
      '[NOTIFY] done must NOT have completed before HTTP 201 returned'
    );

    await notifyEntry1.donePromise;
    const notifyDelayMs = Number((notifyEntry1.doneAt - notifyEntry1.startAt).toFixed(2));
    assert.ok(notifyDelayMs >= 1900, `Expected ~2000ms notify delay, got ${notifyDelayMs}ms`);
    originalConsoleLog(
      `[PERF] Parcel booking HTTP 201: ${bookHttpDurationMs} ms | Async [NOTIFY] duration: ${notifyDelayMs} ms`
    );

    // Book a second parcel so GET /api/v1/parcels/my ordering can be verified
    const bookRes2 = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: operationalHub._id.toString(),
        destinationCity: 'Delhi',
        weightKg: 1,
        serviceType: 'standard',
      });
    assert.equal(bookRes2.status, 201);
    const parcel2 = bookRes2.body.parcel;
    createdParcelIds.push(parcel2._id);

    // 6d. GET /api/v1/parcels/my returns newest first with populated originHubId (name, city)
    const myParcelsRes = await request(app)
      .get('/api/v1/parcels/my')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(myParcelsRes.status, 200);
    assert.equal(myParcelsRes.body.success, true);
    assert.equal(myParcelsRes.body.parcels.length, 2);
    assert.equal(myParcelsRes.body.parcels[0]._id, parcel2._id);
    assert.equal(myParcelsRes.body.parcels[1]._id, parcel1._id);
    assert.equal(myParcelsRes.body.parcels[0].originHubId.name, operationalHub.name);
    assert.equal(myParcelsRes.body.parcels[0].originHubId.city, operationalHub.city);

    // 6e. Another customer attempting cancel gets 403
    const otherEmail = `other-customer-${runId}@swiftparcel.test`;
    const otherRegRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Other Customer',
      email: otherEmail,
      password: 'OtherPass@123',
    });
    assert.equal(otherRegRes.status, 201);
    createdCustomerIds.push(otherRegRes.body.customer.id);

    const otherLoginRes = await request(app).post('/api/v1/auth/login').send({
      email: otherEmail,
      password: 'OtherPass@123',
    });
    assert.equal(otherLoginRes.status, 200);
    otherCustomerToken = otherLoginRes.body.token;

    const otherCancelRes = await request(app)
      .patch(`/api/v1/parcels/${parcel1._id}/cancel`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    assert.equal(otherCancelRes.status, 403);
    assert.equal(otherCancelRes.body.success, false);

    // 6f. Owner cancelling booked parcel succeeds (200); cancelling already cancelled returns 400
    const cancelRes = await request(app)
      .patch(`/api/v1/parcels/${parcel1._id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.parcel.status, 'cancelled');

    const cancelAgainRes = await request(app)
      .patch(`/api/v1/parcels/${parcel1._id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(cancelAgainRes.status, 400);
    assert.equal(cancelAgainRes.body.success, false);

    // 6g. Agent status transitions: skipping & backwards fail (400), cancelling in-transit fails (400), step-by-step succeeds
    const skipRes = await request(app)
      .patch(`/api/v1/parcels/${parcel2._id}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'delivered' });
    assert.equal(skipRes.status, 400);
    assert.equal(skipRes.body.success, false);

    const toInTransitRes = await request(app)
      .patch(`/api/v1/parcels/${parcel2._id}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'in-transit' });
    assert.equal(toInTransitRes.status, 200);
    assert.equal(toInTransitRes.body.parcel.status, 'in-transit');

    const cancelInTransitCustomerRes = await request(app)
      .patch(`/api/v1/parcels/${parcel2._id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(cancelInTransitCustomerRes.status, 400);
    assert.equal(cancelInTransitCustomerRes.body.success, false);

    const cancelInTransitAgentRes = await request(app)
      .patch(`/api/v1/parcels/${parcel2._id}/cancel`)
      .set('Authorization', `Bearer ${agentToken}`);
    assert.equal(cancelInTransitAgentRes.status, 403);
    assert.equal(cancelInTransitAgentRes.body.success, false);

    const backwardsRes = await request(app)
      .patch(`/api/v1/parcels/${parcel2._id}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'booked' });
    assert.equal(backwardsRes.status, 400);
    assert.equal(backwardsRes.body.success, false);

    const toOutRes = await request(app)
      .patch(`/api/v1/parcels/${parcel2._id}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'out-for-delivery' });
    assert.equal(toOutRes.status, 200);
    assert.equal(toOutRes.body.parcel.status, 'out-for-delivery');

    const toDeliveredRes = await request(app)
      .patch(`/api/v1/parcels/${parcel2._id}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'delivered' });
    assert.equal(toDeliveredRes.status, 200);
    assert.equal(toDeliveredRes.body.parcel.status, 'delivered');
  });
});
