const {
  createRecord,
  updateRecordAttachment,
  findRecordsByUserId,
  listPatientsForRecords,
} = require('../models/medicalRecord.model');
const { compressAndSave } = require('../utils/compressImage');
const { logAdminActivity } = require('../utils/activityLogger');

function isAdminUser(user) {
  const type = user?.userType;
  return type === 'admin' || type === 'super_admin';
}

async function getRecordPatients(req, res) {
  try {
    if (!isAdminUser(req.user)) {
      return res.status(403).json({ message: 'Admin access required.' });
    }
    const patients = await listPatientsForRecords();
    return res.json(patients);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get medical record patients error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function getUserRecords(req, res) {
  try {
    if (!isAdminUser(req.user)) {
      return res.status(403).json({ message: 'Admin access required.' });
    }
    const { userId } = req.params;
    if (!userId) {
      return res.status(400).json({ message: 'userId is required.' });
    }
    const records = await findRecordsByUserId(userId);
    return res.json(records);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Get medical records error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function createUserRecord(req, res) {
  try {
    if (!isAdminUser(req.user)) {
      return res.status(403).json({ message: 'Admin access required.' });
    }
    const { userId } = req.params;
    const { title, notes } = req.body;

    if (!userId || !title) {
      return res.status(400).json({ message: 'userId and title are required.' });
    }

    const record = await createRecord({
      userId,
      recordedBy: req.user.id,
      title: String(title).trim(),
      notes: notes || '',
    });

    if (req.file && req.file.buffer) {
      try {
        const { savedPath, mime } = await compressAndSave(
          req.file.buffer,
          'medical-records',
          `${record.id}.jpg`
        );
        await updateRecordAttachment(record.id, savedPath, mime);
        record.attachmentPath = savedPath;
        record.attachmentMime = mime;
      } catch (imgErr) {
        // eslint-disable-next-line no-console
        console.error('Medical record image save error:', imgErr);
      }
    }

    await logAdminActivity({
      user: req.user,
      actionType: 'medical_record_created',
      message: `Medical record "${record.title}" created for patient (user ${userId})`,
      changedData: { recordId: record.id, title: record.title, patientUserId: userId, hasAttachment: !!record.attachmentPath },
      targetType: 'medical_record',
      targetId: record.id,
    });

    return res.status(201).json(record);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Create medical record error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

module.exports = {
  getRecordPatients,
  getUserRecords,
  createUserRecord,
};

