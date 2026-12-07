const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { addressProblems, cleanAddress } = require('../services/validation');
const { sendEmailInBackground, passwordResetEmail } = require('../services/email');

const COOKIE_NAME = 'token';
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000; // in milliseconds
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Fictitious profiles that pre-fill the registration form (cartoon characters, joke addresses).
// The email and password are always typed by the tester, so a real inbox can receive emails.
const DEMO_PROFILES = [
  { id: 'spongebob', name: 'SpongeBob SquarePants', phone: '403-555-0101',
    address: { line1: '124 Conch Street', city: 'Bikini Bottom', province: 'AB', postalCode: 'T0L 1B0' } },
  { id: 'ash', name: 'Ash Ketchum', phone: '403-555-0102',
    address: { line1: '1 Route One', city: 'Pallet Town', province: 'AB', postalCode: 'T0K 0A0' } },
  { id: 'naruto', name: 'Naruto Uzumaki', phone: '403-555-0103',
    address: { line1: '7 Ichiraku Lane', city: 'Hidden Leaf Village', province: 'AB', postalCode: 'T0J 2N0' } },
];

// Cookie settings: httpOnly = page JavaScript cannot read it; secure = only over HTTPS (on Render).
const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
});

// Creates the signed login token (JWT) and stores it in the cookie.
function setLoginCookie(res, user) {
  const token = jwt.sign({ sub: String(user._id), role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SEVEN_DAYS });
}

// Checks the registration data. Returns a list of { field, message } (empty = valid).
function validateRegister({ name, email, password, phone, address }) {
  const errors = [];
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    errors.push({ field: 'name', message: 'must be 2 to 80 characters' });
  }
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    errors.push({ field: 'email', message: 'must be a valid email' });
  }
  if (typeof password !== 'string' || password.length < 8) {
    errors.push({ field: 'password', message: 'must be at least 8 characters' });
  }
  if (phone !== undefined && (typeof phone !== 'string' || phone.length > 20)) {
    errors.push({ field: 'phone', message: 'must be text of at most 20 characters' });
  }
  // The address is optional, but if it is sent, every part is required.
  if (address !== undefined) errors.push(...addressProblems(address));
  return errors;
}

// GET /api/auth/demo-profiles
exports.demoProfiles = (req, res) => {
  res.json(DEMO_PROFILES);
};

// POST /api/auth/register   { name, email, password, phone?, address? }
exports.register = async (req, res, next) => {
  try {
    const body = req.body || {};
    const errors = validateRegister(body);
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid registration data', details: errors });
    }

    const email = body.email.trim().toLowerCase();
    if (await User.exists({ email })) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    // We pick only the fields we accept. A "role" sent in the body is ignored,
    // so public registration always creates a customer.
    const user = await User.create({
      name: body.name.trim(),
      email,
      phone: body.phone,
      addresses: body.address
        ? [{ label: 'Home', ...cleanAddress(body.address), isDefault: true }]
        : [],
      passwordHash: await bcrypt.hash(body.password, 10),
    });

    setLoginCookie(res, user);
    res.status(201).json({ user }); // toJSON in the model removes passwordHash
  } catch (err) {
    if (err.code === 11000) {
      // Two registrations with the same email at the same moment: the unique index stops the second one.
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    next(err);
  }
};

// POST /api/auth/login   { email, password }
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    // The same message for "unknown email" and "wrong password", so nobody can find out which emails exist.
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    setLoginCookie(res, user);
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/logout
exports.logout = (req, res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions());
  res.status(204).end();
};

// GET /api/auth/me   (requireAuth runs first and sets req.user)
exports.me = (req, res) => {
  res.json({ user: req.user });
};

const RESET_MINUTES = 30;

// We store only a HASH of the reset token. If someone read the database, they still could not use it.
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// POST /api/auth/forgot-password   { email }
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body || {};
    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
      return res.status(400).json({ error: 'Invalid email', details: [{ field: 'email', message: 'must be a valid email' }] });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (user) {
      const token = crypto.randomBytes(32).toString('hex'); // 64 random characters
      user.passwordReset = { tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_MINUTES * 60 * 1000) };
      await user.save();
      const link = `${process.env.APP_BASE_URL || 'http://localhost:3000'}/customer/reset-password.html?token=${token}`;
      sendEmailInBackground(passwordResetEmail(user, link));
    }

    // The SAME answer whether the email has an account or not, so nobody can find out who is registered.
    res.json({ message: `If that email has an account, we sent a link to reset the password. It is valid for ${RESET_MINUTES} minutes.` });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/reset-password   { token, password }
exports.resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    const details = [];
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) details.push({ field: 'token', message: 'is not a valid reset link' });
    if (typeof password !== 'string' || password.length < 8) details.push({ field: 'password', message: 'must be at least 8 characters' });
    if (details.length) return res.status(400).json({ error: 'Invalid request', details });

    const user = await User.findOne({
      'passwordReset.tokenHash': hashToken(token),
      'passwordReset.expiresAt': { $gt: new Date() }, // not expired
    });
    if (!user) {
      return res.status(400).json({ error: 'This reset link is invalid, already used or expired. Please ask for a new one.' });
    }

    user.passwordHash = await bcrypt.hash(password, 10);
    user.passwordReset = undefined; // single use: the token is deleted
    await user.save();
    res.json({ message: 'Your password was changed. You can log in now.' });
  } catch (err) {
    next(err);
  }
};

exports.validateRegister = validateRegister; // exported for the tests
