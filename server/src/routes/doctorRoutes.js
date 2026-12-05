const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireDoctor = require('../middleware/requireDoctor');
const doctorController = require('../controllers/doctorController');

const router = express.Router();

// Every /doctor route requires a valid JWT AND role === 'doctor'
router.use(authMiddleware, requireDoctor);

router.get('/patients', doctorController.listPatients);
router.post('/patients', doctorController.assignPatient);
router.get('/patients/:patientId/reports', doctorController.getPatientReports);

module.exports = router;
