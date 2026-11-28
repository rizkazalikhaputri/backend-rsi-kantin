const { poolPromise, sql } = require('../config/db');
const AppError = require('../utils/AppError');

// metadata disimpan sebagai teks. Baris lama bisa saja bukan JSON,
// jadi kalau gagal di-parse, kembalikan apa adanya.
function parseMetadata(raw) {
  if (raw === null || raw === undefined) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

// Bentuk satu catatan audit sesuai contoh di soal
function toItem(row) {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userEmail: row.user_email,
    action: row.action,
    targetTable: row.target_table,
    targetId: row.target_id,
    metadata: parseMetadata(row.metadata),
    createdAt: row.created_at,
  };
}

// Menyusun WHERE dari filter. Semua filter digabung dengan AND.
// Nilai tidak pernah ditempel ke teks SQL, selalu lewat parameter.
function buildFilter(q) {
  const conditions = [];
  const params = [];
  const add = (condition, name, type, value) => {
    conditions.push(condition);
    params.push({ name, type, value });
  };

  if (q.action) add('a.action = @action', 'action', sql.NVarChar(50), q.action);
  if (q.targetTable) add('a.target_table = @targetTable', 'targetTable', sql.NVarChar(50), q.targetTable);
  if (q.targetId) add('a.target_id = @targetId', 'targetId', sql.Int, q.targetId);
  if (q.userId) add('a.user_id = @userId', 'userId', sql.Int, q.userId);
  // from: awal hari (inklusif). to: akhir hari (inklusif).
  if (q.from) add('a.created_at >= CAST(@from AS DATE)', 'from', sql.NVarChar(10), q.from);
  if (q.to) add('a.created_at < DATEADD(DAY, 1, CAST(@to AS DATE))', 'to', sql.NVarChar(10), q.to);

  return {
    where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

function bindParams(request, params) {
  params.forEach((p) => request.input(p.name, p.type, p.value));
  return request;
}

exports.getAuditLogs = async (req, res) => {
  const q = req.validated.query;
  const pool = await poolPromise;
  const { where, params } = buildFilter(q);

  // 1) Hitung total baris yang lolos filter
  const countResult = await bindParams(pool.request(), params).query(
    `SELECT COUNT(*) AS total FROM AUDIT_LOGS a ${where}`
  );
  const total = countResult.recordset[0].total;

  // 2) Ambil satu halaman. Pagination dilakukan di database.
  const offset = (q.page - 1) * q.pageSize;
  const rows = await bindParams(pool.request(), params)
    .input('offset', sql.Int, offset)
    .input('pageSize', sql.Int, q.pageSize)
    .query(`
      SELECT a.id, a.user_id, u.name AS user_name, u.email AS user_email,
             a.action, a.target_table, a.target_id, a.metadata, a.created_at
      FROM AUDIT_LOGS a
      LEFT JOIN USERS u ON u.id = a.user_id
      ${where}
      ORDER BY a.created_at DESC, a.id DESC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
    `);

  res.json({
    status: 'success',
    data: {
      items: rows.recordset.map(toItem),
      pagination: {
        page: q.page,
        pageSize: q.pageSize,
        total,
        totalPages: Math.ceil(total / q.pageSize),
      },
    },
  });
};


exports.getAuditLogById = async (req, res) => {
  const { id } = req.validated.params;
  const pool = await poolPromise;

  const result = await pool.request()
    .input('id', sql.Int, id)
    .query(`
      SELECT a.id, a.user_id, u.name AS user_name, u.email AS user_email,
             a.action, a.target_table, a.target_id, a.metadata, a.created_at
      FROM AUDIT_LOGS a
      LEFT JOIN USERS u ON u.id = a.user_id
      WHERE a.id = @id
    `);

  if (result.recordset.length === 0) {
    throw new AppError(404, 'Catatan audit tidak ditemukan');
  }

  res.json({ status: 'success', data: toItem(result.recordset[0]) });
};