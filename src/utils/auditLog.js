const { poolPromise, sql } = require('../config/db');

// Mengambil ip_address dan user_agent dari http request
function getClientInfo(req) {
  return {
    ip_address: req.ip,
    user_agent: req.get('user-agent') || null,
  };
}

// Menulis satu catatan audit.
// Kalau executor (transaksi) diberikan, insert ikut transaksi itu.
async function writeAudit({ userId, action, targetTable, targetId, metadata }, executor) {
  const request = executor
    ? new sql.Request(executor)
    : (await poolPromise).request();

  await request
    .input('user_id', sql.Int, userId)
    .input('action', sql.NVarChar(50), action)
    .input('target_table', sql.NVarChar(50), targetTable)
    .input('target_id', sql.Int, targetId)
    .input('metadata', sql.NVarChar(sql.MAX), JSON.stringify(metadata))
    .query(`INSERT INTO AUDIT_LOGS (user_id, action, target_table, target_id, metadata)
            VALUES (@user_id, @action, @target_table, @target_id, @metadata)`);
}

// Versi best-effort untuk LOGIN dan LOGOUT:
// kalau audit gagal, error hanya dicatat di console dan tidak dilempar.
async function writeAuditSafe(entry) {
  try {
    await writeAudit(entry);
  } catch (err) {
    console.error('Gagal menulis audit:', err.message);
  }
}

module.exports = { getClientInfo, writeAudit, writeAuditSafe };