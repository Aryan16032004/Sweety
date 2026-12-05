const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const reportController = require('../controllers/reportController');

const router = express.Router();

// Protect all report routes with JWT authentication
router.use(authMiddleware);

router.get('/daily', reportController.getDaily);
router.get('/month-to-date', reportController.getMonthToDate);
router.get('/monthly', reportController.getMonthly);
router.get('/chart', reportController.getChart);

module.exports = router;
