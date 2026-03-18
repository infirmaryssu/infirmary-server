const { signToken } = require('../utils/jwt');
const { findUserByEmail, findUserByStudentNumber, createUser, verifyPassword, updatePasswordById } = require('../models/user.model');
const { logAdminActivity, isAdmin } = require('../utils/activityLogger');
const passwordResetTokenModel = require('../models/passwordResetToken.model');
const { sendPasswordResetEmail } = require('../utils/sendEmail');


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
    studentNumber: row.student_number,
    employeeNumber: row.employee_number,
    college: row.college,
    program: row.program,
    qrCode: row.qr_code,
    createdAt: row.created_at,
  };
}

async function signup(req, res) {
  try {
    const {
      userType,
      lastName,
      firstName,
      middleName,
      email,
      address,
      phone,
      password,
      confirmPassword,
      studentNumber,
      college,
      program,
    } = req.body;

    if (!userType || !lastName || !firstName || !email || !address || !phone || !password || !confirmPassword) {
      return res.status(400).json({ message: 'Missing required fields.' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    // Additional validations based on user type
    if (userType === 'old') {
      if (!studentNumber || !college || !program) {
        return res.status(400).json({ message: 'Student number, college, and program are required for old students.' });
      }
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ message: 'Email is already registered.' });
    }

    if (userType === 'old') {
      const existingByStudentNo = await findUserByStudentNumber(studentNumber);
      if (existingByStudentNo) {
        return res.status(409).json({ message: 'This student number is already registered.' });
      }
    }

    const user = await createUser({
      userType,
      lastName,
      firstName,
      middleName,
      email,
      address,
      phone,
      password,
      studentNumber: userType === 'old' ? studentNumber : undefined,
      college: userType === 'old' ? college : undefined,
      program: userType === 'old' ? program : undefined,
    });

    const token = signToken({
      sub: user.id,
      email: user.email,
      userType: user.user_type,
      firstName: user.first_name,
      lastName: user.last_name,
    });

    return res.status(201).json({
      token,
      user: buildUserResponseRow(user),
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Signup error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isValid = await verifyPassword(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken({
      sub: user.id,
      email: user.email,
      userType: user.user_type,
      firstName: user.first_name,
      lastName: user.last_name,
    });

    if (isAdmin({ userType: user.user_type })) {
      const adminName = [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || user.email;
      await logAdminActivity({
        user: { id: user.id, name: adminName, userType: user.user_type },
        actionType: user.user_type === 'super_admin' ? 'super_admin_login' : 'admin_login',
        message: user.user_type === 'super_admin' ? 'Super admin signed in' : 'Admin signed in',
        changedData: { email: user.email },
        targetType: 'auth',
        targetId: user.id,
      });
    }

    return res.json({
      token,
      user: buildUserResponseRow(user),
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ message: 'Email is required.' });
    }

    const user = await findUserByEmail(email.trim());
    if (!user) {
      return res.status(200).json({ message: 'If that email is registered, you will receive a password reset link shortly.' });
    }

    const { token } = await passwordResetTokenModel.create(user.id);
    await sendPasswordResetEmail(user.email, token);

    return res.status(200).json({ message: 'If that email is registered, you will receive a password reset link shortly.' });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Forgot password error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

async function resetPassword(req, res) {
  try {
    const { token, newPassword, confirmPassword } = req.body;
    if (!token || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: 'Token, new password, and confirmation are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    }

    const payload = await passwordResetTokenModel.findValidAndConsume(token);
    if (!payload) {
      return res.status(400).json({ message: 'Invalid or expired reset link. Please request a new one.' });
    }

    await updatePasswordById(payload.userId, newPassword);
    return res.status(200).json({ message: 'Your password has been reset. You can now sign in.' });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Reset password error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
}

module.exports = {
  signup,
  login,
  forgotPassword,
  resetPassword,
};

