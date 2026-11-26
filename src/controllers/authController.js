const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { poolPromise, sql } = require('../config/db');
const AppError = require('../utils/AppError');

const { getClientInfo, writeAuditSafe } = require('../utils/auditLog');
exports.register = async (req, res) => {
  const { name, email, password } = req.validated.body;
  const pool = await poolPromise;

  const existing = await pool.request()
    .input('email', sql.NVarChar(150), email)
    .query('SELECT id FROM USERS WHERE email = @email');
  if (existing.recordset.length > 0) {
    throw new AppError(409, 'Email sudah terdaftar');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const result = await pool.request()
    .input('name', sql.NVarChar(100), name)
    .input('email', sql.NVarChar(150), email)
    .input('password_hash', sql.NVarChar(255), passwordHash)
    .input('role', sql.NVarChar(20), 'customer')
    .query(`INSERT INTO USERS (name, email, password_hash, role)
            OUTPUT INSERTED.id, INSERTED.name, INSERTED.email, INSERTED.role, INSERTED.created_at
            VALUES (@name, @email, @password_hash, @role)`);

  res.status(201).json({ status: 'success', data: result.recordset[0] });
};

exports.login = async (req, res) => {
  const { email, password } = req.validated.body;
  const pool = await poolPromise;

  const result = await pool.request()
    .input('email', sql.NVarChar(150), email)
    .query('SELECT id, name, email, password_hash, role FROM USERS WHERE email = @email');
  const user = result.recordset[0];

  const passwordMatch = user
    ? await bcrypt.compare(password, user.password_hash)
    : false;

  // Catat LOGIN hanya jika user ditemukan (user_id tidak boleh NULL)
  if (user) {
    await writeAuditSafe({
      userId: user.id,
      action: 'LOGIN',
      targetTable: 'USERS',
      targetId: user.id,
      metadata: {
        role: user.role,
        ...getClientInfo(req),
        result: passwordMatch ? 'success' : 'failed',
      },
    });
  }

  if (!passwordMatch) {
    throw new AppError(401, 'Email atau password salah');
  }

  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1d',
  });

  res.json({
    status: 'success',
    data: {
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    },
  });
};

exports.me = async (req, res) => {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('id', sql.Int, req.user.id)
    .query('SELECT id, name, email, role, created_at FROM USERS WHERE id = @id');

  if (result.recordset.length === 0) {
    throw new AppError(401, 'User dari token ini sudah tidak ada');
  }
  res.json({ status: 'success', data: result.recordset[0] });
};



exports.logout = async (req, res) => {
  await writeAuditSafe({
    userId: req.user.id,
    action: 'LOGOUT',
    targetTable: 'USERS',
    targetId: req.user.id,
    metadata: {
      role: req.user.role,
      ...getClientInfo(req),
      result: 'success',
    },
  });

  res.json({ status: 'success', message: 'Logout berhasil' });
};