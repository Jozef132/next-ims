'use client';
import { useEffect, useState, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';

export default function CdrPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize] = useState(25);
  const [loading, setLoading] = useState(false);
  const [fdate1, setFdate1] = useState('');
  const [fdate2, setFdate2] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        iDisplayStart: String(page * pageSize),
        iDisplayLength: String(pageSize),
        fdate1, fdate2,
      });
      const r = await fetch(`/api/ims/cdr?${params}`);
      const d = await r.json();
      if (d.aaData) { setRows(d.aaData); setTotal(d.iTotalDisplayRecords ?? 0); }
    } catch {}
    setLoading(false);
  }, [page, pageSize, fdate1, fdate2]);

  useEffect(() => { load(); }, [load]);

  const stripHtml = (h: string) => h?.replace(/<[^>]+>/g, '').trim() ?? '';

  return (
    <div style={{ display: 'flex', width: '100%' }}>
      <Sidebar />
      <div className="main">
        <div className="topbar">
          <div className="topbar-title"><h2>📋 CDR Reports</h2><p>Call detail records and SMS history</p></div>
        </div>
        <div className="content">
          <div className="filters-card">
            <div className="filter-group">
              <label className="filter-label">From Date</label>
              <input className="form-input" type="datetime-local" value={fdate1} onChange={e => { setFdate1(e.target.value); setPage(0); }} />
            </div>
            <div className="filter-group">
              <label className="filter-label">To Date</label>
              <input className="form-input" type="datetime-local" value={fdate2} onChange={e => { setFdate2(e.target.value); setPage(0); }} />
            </div>
            <button className="btn btn-primary" onClick={load} style={{ alignSelf: 'flex-end' }}>🔍 Search</button>
            <button className="btn btn-ghost" onClick={() => { setFdate1(''); setFdate2(''); setPage(0); }} style={{ alignSelf: 'flex-end' }}>Clear</button>
          </div>

          <div className="table-card">
            <div className="table-header">
              <div className="table-header-left">
                <span style={{ fontSize: 13, fontWeight: 600 }}>{total} records</span>
              </div>
            </div>
            <div className="table-wrap">
              {loading ? (
                <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Date/Time</th><th>Number</th><th>CLI</th><th>Range</th><th>Client</th><th>SMS</th><th>Payout</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row: any, i: number) => (
                      <tr key={i}>
                        <td style={{ fontSize: 12, color: 'var(--muted)' }}>{stripHtml(row[0])}</td>
                        <td>{stripHtml(row[1])}</td>
                        <td>{stripHtml(row[2])}</td>
                        <td>{stripHtml(row[3])}</td>
                        <td>{stripHtml(row[4])}</td>
                        <td style={{ fontWeight: 600 }}>{stripHtml(row[5])}</td>
                        <td style={{ color: 'var(--success)', fontWeight: 600 }}>{stripHtml(row[7])}</td>
                      </tr>
                    ))}
                    {rows.length === 0 && <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>No records found</td></tr>}
                  </tbody>
                </table>
              )}
            </div>
            <div className="pagination">
              <button className="page-btn" disabled={page === 0} onClick={() => setPage(p => p - 1)}>← Prev</button>
              <button className="page-btn" disabled={(page + 1) * pageSize >= total} onClick={() => setPage(p => p + 1)}>Next →</button>
              <span className="page-info">Page {page + 1} of {Math.max(1, Math.ceil(total / pageSize))}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
