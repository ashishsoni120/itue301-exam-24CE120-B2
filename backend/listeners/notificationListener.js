const parcelEvents = require('../events/parcelEvents');

const NOTIFY_DELAY_MS = 2000;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function handleParcelBooked(payload) {
  try {
    const { trackingId, destinationCity, customerEmail } = payload || {};
    console.log(
      `[NOTIFY] start ${new Date().toISOString()} | trackingId=${trackingId} destination=${destinationCity} email=${customerEmail}`
    );

    if (!trackingId) {
      throw new Error('Missing trackingId in parcel-booked payload');
    }

    await delay(NOTIFY_DELAY_MS);

    console.log(
      `[NOTIFY] done  ${new Date().toISOString()} | SMS dispatch simulated for ${trackingId} -> ${customerEmail}`
    );
  } catch (err) {
    console.error(`[NOTIFY] error ${new Date().toISOString()} | ${err.message}`);
  }
}

// Register listener once when this module is required at server startup
if (parcelEvents.listenerCount('parcel-booked') === 0) {
  parcelEvents.on('parcel-booked', handleParcelBooked);
}

module.exports = {
  handleParcelBooked,
};
