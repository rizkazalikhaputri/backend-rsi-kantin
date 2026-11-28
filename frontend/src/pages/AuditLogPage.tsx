import { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { getAuditLogs, getAuditLogById } from '../api/auditApi';
import type { AuditLog, AuditPagination } from '../api/auditApi';

function errMsg(e: unknown): string {
  if (isAxiosError(e)) {
    const d = e.response?.data as
      | { message?: string; errors?: { field: string; message: string }[] }
      | undefined;
    if (d?.errors?.length) return d.errors.map((x) => `${x.field}: ${x.message}`).join('; ');
    if (d?.message) return d.message;
  }
  return 'Terjadi kesalahan';
}

const fmt = (iso: string) => new Date(iso).toLocaleString('id-ID');
const metaStr = (m: AuditLog['metadata'], key: string) =>
  m && m[key] !== undefined && m[key] !== null ? String(m[key]) : '-';

const cell = { padding: '6px 8px', borderBottom: '1px solid #eee', textAlign: 'left' as const };

export default function AuditLogPage() {
  const [items, setItems] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<AuditPagination | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [targetIdInput, setTargetIdInput] = useState('');
  const [userIdInput, setUserIdInput] = useState('');
  const [applied, setApplied] = useState({ targetId: '', userId: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [detail, setDetail] = useState<AuditLog | null>(null);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getAuditLogs({ page, pageSize, ...applied })
      .then((d) => {
        if (cancelled) return;
        setItems(d.items);
        setPagination(d.pagination);
      })
      .catch((e) => {
        if (!cancelled) setError(errMsg(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, pageSize, applied]);

  const applyFilter = () => {
    setPage(1);
    setApplied({ targetId: targetIdInput.trim(), userId: userIdInput.trim() });
  };

  const resetFilter = () => {
    setTargetIdInput('');
    setUserIdInput('');
    setPage(1);
    setApplied({ targetId: '', userId: '' });
  };

  // Modal memanggil GET /api/audit-logs/:id
  const openDetail = (id: number) => {
    setModalOpen(true);
    setDetail(null);
    setDetailError('');
    getAuditLogById(id)
      .then(setDetail)
      .catch((e) => setDetailError(errMsg(e)));
  };

  const totalPages = pagination?.totalPages ?? 1;

  return (
    <div>
      <h1>Audit Log</h1>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end', marginBottom: 12 }}>
        <label>
          targetId<br />
          <input value={targetIdInput} onChange={(e) => setTargetIdInput(e.target.value)} placeholder="mis. 1" />
        </label>
        <label>
          userId<br />
          <input value={userIdInput} onChange={(e) => setUserIdInput(e.target.value)} placeholder="mis. 1" />
        </label>
        <label>
          Per halaman<br />
          <select
            value={pageSize}
            onChange={(e) => {
              setPage(1);
              setPageSize(Number(e.target.value));
            }}
          >
            {[5, 10, 20, 50].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <button onClick={applyFilter}>Terapkan</button>
        <button onClick={resetFilter}>Reset</button>
      </div>

      {error && <p style={{ color: '#b91c1c' }}>{error}</p>}
      {loading && <p>Memuat...</p>}

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr>
              {['ID', 'Waktu', 'User', 'Aksi', 'Target', 'Hasil', ''].map((h) => (
                <th key={h} style={cell}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id}>
                <td style={cell}>{it.id}</td>
                <td style={cell}>{fmt(it.createdAt)}</td>
                <td style={cell}>{it.userName ?? '-'}<br /><small>{it.userEmail ?? ''}</small></td>
                <td style={cell}>{it.action}</td>
                <td style={cell}>{it.targetTable ?? '-'} #{it.targetId ?? '-'}</td>
                <td style={cell}>{metaStr(it.metadata, 'result')}</td>
                <td style={cell}><button onClick={() => openDetail(it.id)}>Detail</button></td>
              </tr>
            ))}
            {!loading && items.length === 0 && !error && (
              <tr><td style={cell} colSpan={7}>Tidak ada data.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12 }}>
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Prev</button>
        <span>Halaman {page} dari {totalPages} ({pagination?.total ?? 0} data)</span>
        <button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next ›</button>
      </div>

      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#fff', padding: 20, borderRadius: 8, width: 'min(560px, 92vw)', maxHeight: '85vh', overflow: 'auto' }}
          >
            <h2 style={{ marginTop: 0 }}>Detail Audit {detail ? `#${detail.id}` : ''}</h2>
            {detailError && <p style={{ color: '#b91c1c' }}>{detailError}</p>}
            {!detail && !detailError && <p>Memuat...</p>}
            {detail && (
              <div style={{ fontSize: 14, lineHeight: 1.7 }}>
                <div><b>Aksi:</b> {detail.action}</div>
                <div><b>User:</b> {detail.userName} ({detail.userEmail})</div>
                <div><b>Target:</b> {detail.targetTable} #{detail.targetId}</div>
                <div><b>Waktu:</b> {fmt(detail.createdAt)} ({detail.createdAt})</div>
                <div><b>IP address:</b> {metaStr(detail.metadata, 'ip_address')}</div>
                <div><b>User agent:</b> {metaStr(detail.metadata, 'user_agent')}</div>
                <div><b>Result:</b> {metaStr(detail.metadata, 'result')}</div>
                <b>Metadata:</b>
                <pre style={{ background: '#f4f4f4', padding: 10, borderRadius: 6, overflow: 'auto' }}>
                  {JSON.stringify(detail.metadata, null, 2)}
                </pre>
              </div>
            )}
            <button onClick={() => setModalOpen(false)}>Tutup</button>
          </div>
        </div>
      )}
    </div>
  );
}