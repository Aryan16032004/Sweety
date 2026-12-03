const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const readingController = require('../controllers/readingController');

const router = express.Router();

// Protect every /readings route with JWT authentication
router.use(authMiddleware);

router.post('/', readingController.createReading);
router.get('/', readingController.listReadings);
router.put('/:id', readingController.updateReading);
router.delete('/:id', readingController.deleteReading);

module.exports = router;
