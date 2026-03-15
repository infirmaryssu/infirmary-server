const {
  createLog,
  updateLogAttachment,
  findLogsByUserId,
  listPatients,
} = require('../models/consultationLog.model');
const { compressAndSave } = require('../utils/compressImage');
const { logAdminActivity } = require('../utils/activityLogger');

function isAdminUser(user) {
  const type = user?.userType;
  return type === 'admin' || type === 'super_admin';
}

async function getPatients(req, res) {
  try {
    if (!isAdminUser(req.user)) {
      return res.status(403).json({ message: 'Admin access required.' });
    }
    const patients = await listPatients();
    return res.json(patients);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get consultation patients error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function getUserLogs(req, res) {
  try {
    if (!isAdminUser(req.user)) {
      return res.status(403).json({ message: 'Admin access required.' });
    }
    const { userId } = req.params;
    if (!userId) {
      return res.status(400).json({ message: 'userId is required.' });
    }
    const logs = await findLogsByUserId(userId);
    return res.json(logs);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get consultation logs error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function createUserLog(req, res) {
  try {
    if (!isAdminUser(req.user)) {
      return res.status(403).json({ message: 'Admin access required.' });
    }
    const { userId } = req.params;
    const { systolic, diastolic, notes } = req.body;

    if (!userId || systolic == null || diastolic == null) {
      return res.status(400).json({ message: 'userId, systolic, and diastolic are required.' });
    }

    const parsedSystolic = Number(systolic);
    const parsedDiastolic = Number(diastolic);
    if (!Number.isFinite(parsedSystolic) || !Number.isFinite(parsedDiastolic)) {
      return res.status(400).json({ message: 'systolic and diastolic must be numbers.' });
    }

    const log = await createLog({
      userId,
      recordedBy: req.user.id,
      systolic: parsedSystolic,
      diastolic: parsedDiastolic,
      notes: notes || undefined,
    });

    if (req.file && req.file.buffer) {
      try {
        const { savedPath, mime } = await compressAndSave(
          req.file.buffer,
          'consultations',
          `${log.id}.jpg`
        );
        await updateLogAttachment(log.id, savedPath, mime);
        log.attachmentPath = savedPath;
        log.attachmentMime = mime;
      } catch (imgErr) {
        // eslint-disable-next-line no-console
        console.error('Consultation image save error:', imgErr);
      }
    }

    await logAdminActivity({
      user: req.user,
      actionType: 'consultation_log_created',
      message: `BP log added for patient (user ${userId}): ${parsedSystolic}/${parsedDiastolic}`,
      changedData: { logId: log.id, patientUserId: userId, systolic: parsedSystolic, diastolic: parsedDiastolic, hasAttachment: !!log.attachmentPath },
      targetType: 'consultation_log',
      targetId: log.id,
    });

    return res.status(201).json(log);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Create consultation log error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

module.exports = {
  getPatients,
  getUserLogs,
  createUserLog,
};

