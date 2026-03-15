const { createUser, findUserByEmail } = require('../models/user.model');
const { logAdminActivity } = require('../utils/activityLogger');

function isSuperAdmin(user) {
  return user?.userType === 'super_admin';
}

function buildUserResponseRow(row) {
  return {
    id: row.id,
    userType: row.user_type,
    firstName: row.first_name,
    middleName: row.middle_name,
    lastName: row.last_name,
    email: row.email,
    address: row.address,
    phone: row.phone,
    createdAt: row.created_at,
  };
}

async function createAdminUser(req, res) {
  try {
    if (!isSuperAdmin(req.user)) {
      return res.status(403).json({ message: 'Only super admin can create admin accounts.' });
    }

    const {
      firstName,
      lastName,
      middleName,
      email,
      address,
      phone,
      password,
      confirmPassword,
    } = req.body;

    if (!firstName || !lastName || !email || !address || !phone || !password || !confirmPassword) {
      return res.status(400).json({ message: 'Missing required fields: firstName, lastName, email, address, phone, password, confirmPassword.' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ message: 'Email is already registered.' });
    }

    const user = await createUser({
      userType: 'admin',
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      middleName: middleName ? middleName.trim() : null,
      email: email.trim(),
      address: address.trim(),
      phone: phone.trim(),
      password,
    });

    await logAdminActivity({
      user: req.user,
      actionType: 'admin_account_created',
      message: `Admin account created: ${[user.first_name, user.last_name].filter(Boolean).join(' ')} (${user.email})`,
      changedData: { newAdminId: user.id, email: user.email, createdBy: req.user.id },
      targetType: 'users_auth',
      targetId: user.id,
    });

    return res.status(201).json({
      user: buildUserResponseRow(user),
      message: 'Admin account created successfully.',
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Create admin user error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

module.exports = {
  createAdminUser,
};
