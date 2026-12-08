const Hub = require('../models/Hub');
const { cache, HUBS_CACHE_KEY } = require('../utils/cache');

async function getHubs(req, res, next) {
  try {
    const cachedHubs = cache.get(HUBS_CACHE_KEY);
    if (cachedHubs) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        cache: 'HIT',
        hubs: cachedHubs,
      });
    }

    const hubs = await Hub.find().sort({ city: 1, name: 1 }).lean();
    cache.set(HUBS_CACHE_KEY, hubs);

    res.set('X-Cache', 'MISS');
    return res.status(200).json({
      success: true,
      cache: 'MISS',
      hubs,
    });
  } catch (err) {
    return next(err);
  }
}

async function toggleHubOperational(req, res, next) {
  try {
    const hub = await Hub.findById(req.params.id);
    if (!hub) {
      return res.status(404).json({
        success: false,
        message: 'Hub not found',
      });
    }

    if (typeof req.body?.isOperational === 'boolean') {
      hub.isOperational = req.body.isOperational;
    } else {
      hub.isOperational = !hub.isOperational;
    }

    await hub.save();
    cache.del(HUBS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      message: `Hub marked ${hub.isOperational ? 'operational' : 'non-operational'}`,
      hub,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getHubs,
  toggleHubOperational,
};
