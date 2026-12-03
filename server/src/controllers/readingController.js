const readingService = require('../services/readingService');

async function createReading(req, res, next) {
  try {
    const reading = await readingService.createReading(req.user.id, req.body || {});
    return res.status(201).json(reading);
  } catch (err) {
    return next(err);
  }
}

async function listReadings(req, res, next) {
  try {
    const result = await readingService.listReadings(req.user.id, req.query);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function updateReading(req, res, next) {
  try {
    const reading = await readingService.updateReading(
      req.user.id,
      req.params.id,
      req.body || {}
    );
    return res.status(200).json(reading);
  } catch (err) {
    return next(err);
  }
}

async function deleteReading(req, res, next) {
  try {
    const result = await readingService.deleteReading(req.user.id, req.params.id);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createReading,
  listReadings,
  updateReading,
  deleteReading,
};
