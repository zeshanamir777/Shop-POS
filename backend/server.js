require('dotenv').config();
const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT || 4600);
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const CORS_ORIGINS = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);
const SMTP_DISABLED = process.env.SMTP_DISABLED === '1';
const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;

let otpState = {
  code: null,
  expiresAt: 0,
  lastSentAt: 0,
  attempts: 0
};

function decodeJwtPayload(token) {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    return JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
  } catch {
    return null;
  }
}

const serviceRolePayload = SUPABASE_SERVICE_ROLE_KEY ? decodeJwtPayload(SUPABASE_SERVICE_ROLE_KEY) : null;
if (serviceRolePayload) {
  console.log('Service role iss:', serviceRolePayload.iss);
}

const supabaseAdmin = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        headers: {
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          apikey: SUPABASE_SERVICE_ROLE_KEY
        }
      }
    })
  : null;

app.use(cors({
  origin(origin, callback) {
    // Allow desktop app requests (no browser origin), local dev, and configured origins.
    if (!origin || origin === 'http://localhost:4200' || CORS_ORIGINS.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error('Not allowed by CORS'));
  }
}));

function validateConfig() {
  if (!ADMIN_EMAIL) {
    throw new Error('ADMIN_EMAIL is required');
  }
  if (SMTP_DISABLED) return;
  const required = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'];
  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`${key} is required`);
    }
  }
}

async function requireShopAdmin(req, res, next) {
  try {
    if (!supabaseAdmin) {
      return res.status(500).json({ success: false, error: 'Supabase admin not configured.' });
    }
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ success: false, error: 'Missing token.' });
    }
    const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
    if (userError || !userData.user) {
      return res.status(401).json({ success: false, error: 'Invalid token.' });
    }
    const shopId = req.body.shopId;
    if (!shopId) {
      return res.status(400).json({ success: false, error: 'shopId is required.' });
    }
    const { data: roleData, error: roleError } = await supabaseAdmin
      .from('shop_users')
      .select('role')
      .eq('shop_id', shopId)
      .eq('user_id', userData.user.id)
      .single();
    if (roleError || !roleData || roleData.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Admin role required.' });
    }
    req.supabaseUser = userData.user;
    next();
  } catch (error) {
    console.error('Admin auth error:', error);
    return res.status(500).json({ success: false, error: 'Authorization failed.' });
  }
}

function getTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === '1',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

function generateCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function getAuthUserByEmail(email) {
  if (!supabaseAdmin) return null;
  let page = 1;
  while (page <= 10) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data || !data.users) {
      return null;
    }
    const found = data.users.find(u => (u.email || '').toLowerCase() === email.toLowerCase());
    if (found) return found;
    if (data.users.length < 200) break;
    page += 1;
  }
  return null;
}

app.post('/otp/request', async (req, res) => {
  try {
    validateConfig();
    const email = (req.body.email || '').trim().toLowerCase();
    if (email !== ADMIN_EMAIL) {
      return res.status(403).json({ success: false, error: 'Email not allowed.' });
    }
    const now = Date.now();
    if (now - otpState.lastSentAt < RESEND_COOLDOWN_MS) {
      return res.status(429).json({ success: false, error: 'Please wait before requesting another code.' });
    }

    const code = generateCode();
    otpState = {
      code,
      expiresAt: now + OTP_TTL_MS,
      lastSentAt: now,
      attempts: 0
    };

    if (SMTP_DISABLED) {
      console.log(`OTP code (SMTP disabled): ${code}`);
      return res.json({ success: true });
    }

    const transport = getTransport();
    await transport.sendMail({
      from: process.env.SMTP_FROM,
      to: ADMIN_EMAIL,
      subject: 'I Phone Muzaffarabad PIN Reset Code',
      text: `Your PIN reset code is: ${code}\nThis code expires in 10 minutes.`,
      html: `<p>Your PIN reset code is: <strong>${code}</strong></p><p>This code expires in 10 minutes.</p>`
    });

    return res.json({ success: true });
  } catch (error) {
    console.error('OTP request error:', error);
    return res.status(500).json({ success: false, error: 'Failed to send reset code.' });
  }
});

app.post('/otp/verify', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const code = (req.body.code || '').trim();
  if (email !== ADMIN_EMAIL) {
    return res.status(403).json({ success: false, error: 'Email not allowed.' });
  }
  if (!otpState.code || Date.now() > otpState.expiresAt) {
    otpState = { code: null, expiresAt: 0, lastSentAt: otpState.lastSentAt, attempts: 0 };
    return res.status(400).json({ success: false, error: 'Code expired.' });
  }
  if (otpState.attempts >= MAX_ATTEMPTS) {
    otpState = { code: null, expiresAt: 0, lastSentAt: otpState.lastSentAt, attempts: 0 };
    return res.status(429).json({ success: false, error: 'Too many attempts.' });
  }
  if (code !== otpState.code) {
    otpState.attempts += 1;
    return res.status(400).json({ success: false, error: 'Invalid code.' });
  }

  otpState = { code: null, expiresAt: 0, lastSentAt: otpState.lastSentAt, attempts: 0 };
  return res.json({ success: true });
});

app.post('/admin/reset-password', async (req, res) => {
  try {
    if (!supabaseAdmin) {
      return res.status(500).json({ success: false, error: 'Supabase admin not configured.' });
    }
    const email = (req.body.email || '').trim().toLowerCase();
    const code = (req.body.code || '').trim();
    const newPassword = (req.body.newPassword || '').trim();

    if (email !== ADMIN_EMAIL) {
      return res.status(403).json({ success: false, error: 'Email not allowed.' });
    }
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters.' });
    }
    if (!otpState.code || Date.now() > otpState.expiresAt) {
      otpState = { code: null, expiresAt: 0, lastSentAt: otpState.lastSentAt, attempts: 0 };
      return res.status(400).json({ success: false, error: 'Code expired.' });
    }
    if (otpState.attempts >= MAX_ATTEMPTS) {
      otpState = { code: null, expiresAt: 0, lastSentAt: otpState.lastSentAt, attempts: 0 };
      return res.status(429).json({ success: false, error: 'Too many attempts.' });
    }
    if (code !== otpState.code) {
      otpState.attempts += 1;
      return res.status(400).json({ success: false, error: 'Invalid code.' });
    }

    const adminUser = await getAuthUserByEmail(email);
    if (!adminUser) {
      return res.status(404).json({ success: false, error: 'Admin user not found.' });
    }

    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(adminUser.id, {
      password: newPassword
    });
    if (updateError) {
      return res.status(400).json({ success: false, error: updateError.message });
    }

    otpState = { code: null, expiresAt: 0, lastSentAt: otpState.lastSentAt, attempts: 0 };
    return res.json({ success: true });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ success: false, error: 'Failed to reset password.' });
  }
});

app.post('/admin/create-user', requireShopAdmin, async (req, res) => {
  try {
    if (!supabaseAdmin) {
      return res.status(500).json({ success: false, error: 'Supabase admin not configured.' });
    }
    const { email, password, shopId } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password required.' });
    }
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true
    });
    if (error || !data.user) {
      return res.status(400).json({ success: false, error: error?.message || 'Failed to create user.' });
    }
    const { error: linkError } = await supabaseAdmin.from('shop_users').insert({
      shop_id: shopId,
      user_id: data.user.id,
      email,
      role: 'staff'
    });
    if (linkError) {
      return res.status(400).json({ success: false, error: linkError.message });
    }
    return res.json({ success: true });
  } catch (error) {
    console.error('Create user error:', error);
    return res.status(500).json({ success: false, error: 'Failed to create user.' });
  }
});

app.post('/admin/list-users', requireShopAdmin, async (req, res) => {
  try {
    if (!supabaseAdmin) {
      return res.status(500).json({ success: false, error: 'Supabase admin not configured.' });
    }
    const { shopId } = req.body;
    const { data, error } = await supabaseAdmin
      .from('shop_users')
      .select('user_id, role, email')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: true });

    if (error) {
      return res.status(400).json({ success: false, error: error.message });
    }
    return res.json({ success: true, data: data || [] });
  } catch (error) {
    console.error('List users error:', error);
    return res.status(500).json({ success: false, error: 'Failed to load users.' });
  }
});

app.post('/admin/update-user', requireShopAdmin, async (req, res) => {
  try {
    if (!supabaseAdmin) {
      return res.status(500).json({ success: false, error: 'Supabase admin not configured.' });
    }
    const { userId, email, password, shopId } = req.body;
    if (!userId || !email) {
      return res.status(400).json({ success: false, error: 'userId and email required.' });
    }
    const updatePayload = { email };
    if (password && password.length > 0) {
      updatePayload.password = password;
    }
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(userId, updatePayload);
    if (updateError) {
      return res.status(400).json({ success: false, error: updateError.message });
    }
    const { error: linkError } = await supabaseAdmin
      .from('shop_users')
      .update({ email })
      .eq('shop_id', shopId)
      .eq('user_id', userId);
    if (linkError) {
      return res.status(400).json({ success: false, error: linkError.message });
    }
    return res.json({ success: true });
  } catch (error) {
    console.error('Update user error:', error);
    return res.status(500).json({ success: false, error: 'Failed to update user.' });
  }
});

app.post('/admin/delete-user', requireShopAdmin, async (req, res) => {
  try {
    if (!supabaseAdmin) {
      return res.status(500).json({ success: false, error: 'Supabase admin not configured.' });
    }
    const { userId, shopId } = req.body;
    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId required.' });
    }
    await supabaseAdmin
      .from('shop_users')
      .delete()
      .eq('shop_id', shopId)
      .eq('user_id', userId);
    return res.json({ success: true });
  } catch (error) {
    console.error('Delete user error:', error);
    return res.status(500).json({ success: false, error: 'Failed to delete user.' });
  }
});

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Backend listening on port ${PORT}`);
});
