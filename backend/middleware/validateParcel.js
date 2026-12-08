const { SERVICE_TYPES } = require('../utils/parcelRules');

function validateParcel(req, res, next) {
  const { destinationCity, weightKg, serviceType } = req.body || {};

  if (typeof destinationCity !== 'string' || destinationCity.trim().length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Destination city must be a non-empty string',
    });
  }

  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg)) {
    return res.status(400).json({
      success: false,
      message: 'Weight (kg) must be a valid number',
    });
  }

  if (serviceType !== undefined && !SERVICE_TYPES.includes(serviceType)) {
    return res.status(400).json({
      success: false,
      message: 'Service type must be either standard or express',
    });
  }

  return next();
}

module.exports = validateParcel;
