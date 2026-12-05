const reportService = require('../services/reportService');

async function getDaily(req, res, next) {
  try {
    const report = await reportService.getDailyReport(req.user.id, req.query.date);
    return res.status(200).json(report);
  } catch (err) {
    return next(err);
  }
}

async function getMonthToDate(req, res, next) {
  try {
    const report = await reportService.getMonthToDateReport(
      req.user.id,
      req.query.date
    );
    return res.status(200).json(report);
  } catch (err) {
    return next(err);
  }
}

async function getMonthly(req, res, next) {
  try {
    const report = await reportService.getMonthlyReport(
      req.user.id,
      req.query.date
    );
    return res.status(200).json(report);
  } catch (err) {
    return next(err);
  }
}

async function getChart(req, res, next) {
  try {
    const report = await reportService.getMonthlyChartReport(
      req.user.id,
      req.query.date
    );
    return res.status(200).json(report);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDaily,
  getMonthToDate,
  getMonthly,
  getChart,
};
