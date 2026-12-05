const doctorService = require('../services/doctorService');

async function listPatients(req, res, next) {
  try {
    const patients = await doctorService.listAssignedPatients(req.user.id);
    return res.status(200).json({ data: patients });
  } catch (err) {
    return next(err);
  }
}

async function assignPatient(req, res, next) {
  try {
    const assigned = await doctorService.assignPatientByEmail(
      req.user.id,
      req.body?.email
    );
    return res.status(201).json(assigned);
  } catch (err) {
    return next(err);
  }
}

async function getPatientReports(req, res, next) {
  try {
    const reports = await doctorService.getAssignedPatientReports(
      req.user.id,
      req.params.patientId,
      req.query.date
    );
    return res.status(200).json(reports);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listPatients,
  assignPatient,
  getPatientReports,
};
