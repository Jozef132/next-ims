'use client';
import { useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';

export default function DailySourcesPage() {
  const [records, setRecords] = useState<any[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState('');
  const [dest, setDest] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ source, dest, msg, per_page: '1000' });
      const r = await fetch(`/api/daily-sources?${params}`);
      const d = await r.json();
      if (d.error) { setError(d.error); }
      else { setRecords(d.records ?? []); setHeaders(d.headers ?? []); }
    } catch (e: any) { setError(e.message); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <div style={{ display: 'flex', width: '100%' }}>
      <Sidebar />
      <div className="main">
        <div className="topbar">
          <div className="topbar-title"><h2>📨 Daily Sources</h2><p>Unallocated SMS records from zivastats.com</p></div>
          <button className="btn btn-primary" onClick={load}>🔄 Refresh</button>
        </div>
        <div className="content">
          <div className="filters-card">
            <div className="filter-group">
              <label className="filter-label">Source</label>
              <input className="form-input" value={source} onChange={e => setSource(e.target.value)} placeholder="Filter source…" />
            </div>
            <div className="filter-group">
              <label className="filter-label">Destination</label>
              <input className="form-input" value={dest} onChange={e => setDest(e.target.value)} placeholder="Filter destination…" />
            </div>
            <div className="filter-group">
              <label className="filter-label">Message</label>
              <input className="form-input" value={msg} onChange={e => setMsg(e.target.value)} placeholder="Filter message…" />
            </div>
            <button className="btn btn-primary" onClick={load} style={{ alignSelf: 'flex-end' }}>Search</button>
          </div>

          {error && <div style={{ background: 'rgba(255,78,106,0.1)', border: '1px solid var(--danger)', borderRadius: 8, padding: '12px 16px', color: 'var(--danger)', marginBottom: 16 }}>{error}</div>}

          <div className="table-card">
            <div className="table-header">
              <span style={{ fontSize: 13, fontWeight: 600 }}>{records.length} records</span>
            </div>
            <div className="table-wrap">
              {loading ? <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div> : (
                <table>
                  <thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead>
                  <tbody>
                    {records.map((rec, i) => (
                      <tr key={i}>{headers.map(h => <td key={h} style={{ fontSize: 12 }}>{rec[h] ?? ''}</td>)}</tr>
                    ))}
                    {records.length === 0 && <tr><td colSpan={headers.length || 1} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>No records found</td></tr>}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
