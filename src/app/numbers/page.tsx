'use client';
import { useEffect, useState, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';

export default function NumbersPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize] = useState(25);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [ranges, setRanges] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        iDisplayStart: String(page * pageSize), iDisplayLength: String(pageSize), sSearch: search,
      });
      const r = await fetch(`/api/ims/numbers?${params}`);
      const d = await r.json();
      if (d.aaData) { setRows(d.aaData); setTotal(d.iTotalDisplayRecords ?? d.iTotalRecords ?? 0); }
    } catch {}
    setLoading(false);
  }, [page, pageSize, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    fetch('/api/ims/ranges?max=100').then(r => r.json()).then(d => setRanges(d.rows ?? []));
    fetch('/api/ims/clients?iDisplayLength=200').then(r => r.json()).then(d => {
      const clients = (d.aaData ?? []).map((r: any) => ({ id: r[0], name: r[2]?.replace(/<[^>]+>/g, '') ?? '' }));
      setClients(clients);
    });
  }, []);

  const toggleSelect = (id: string) => {
    setSelected(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };

  const handleAllocate = async (clientId: string) => {
    if (!selected.size) return;
    try {
      const r = await fetch('/api/ims/allocate', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ number_ids: [...selected], client: clientId }) });
      const d = await r.json();
      if (d.success) { showToast('✅ Numbers allocated successfully'); setSelected(new Set()); load(); }
      else showToast('❌ ' + (d.error ?? 'Allocation failed'));
    } catch { showToast('❌ Network error'); }
  };

  const handleUnassign = async () => {
    if (!selected.size) return;
    try {
      const r = await fetch('/api/ims/unassign', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ number_ids: [...selected] }) });
      const d = await r.json();
      if (d.success) { showToast('✅ Numbers unassigned'); setSelected(new Set()); load(); }
      else showToast('❌ ' + d.error);
    } catch { showToast('❌ Network error'); }
  };

  const stripHtml = (h: string) => h?.replace(/<[^>]+>/g, '').trim() ?? '';

  return (
    <div style={{ display: 'flex', width: '100%' }}>
      <Sidebar />
      <div className="main">
        <div className="topbar">
          <div className="topbar-title"><h2>📱 Phone Numbers</h2><p>Manage and allocate SMS numbers</p></div>
        </div>
        <div className="content">
          {/* Search */}
          <div className="filters-card">
            <div className="filter-group" style={{ flex: 1 }}>
              <label className="filter-label">Search</label>
              <input className="form-input" placeholder="Search numbers…" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
            </div>
            <button className="btn btn-ghost" onClick={load} style={{ alignSelf: 'flex-end' }}>🔄 Refresh</button>
          </div>

          {/* Bulk actions */}
          {selected.size > 0 && (
            <div style={{ background: 'var(--card)', border: '1px solid var(--border-hi)', borderRadius: 10, padding: '12px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{selected.size} selected</span>
              <select className="form-input form-select" style={{ width: 180, height: 36 }}
                onChange={e => { if (e.target.value) handleAllocate(e.target.value); e.target.value = ''; }}>
                <option value="">Allocate to client…</option>
                {clients.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button className="btn btn-danger" onClick={handleUnassign}>Unassign</button>
              <button className="btn btn-ghost" onClick={() => setSelected(new Set())}>Clear</button>
            </div>
          )}

          {/* Table */}
          <div className="table-card">
            <div className="table-header">
              <div className="table-header-left">
                <span style={{ fontSize: 13, fontWeight: 600 }}>{total} numbers</span>
              </div>
            </div>
            <div className="table-wrap">
              {loading ? (
                <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th><input type="checkbox" onChange={e => { if (e.target.checked) setSelected(new Set(rows.map((r: any) => stripHtml(r[0])))); else setSelected(new Set()); }} /></th>
                      <th>ID</th><th>Number</th><th>Range</th><th>Country</th><th>Client</th><th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row: any, i: number) => {
                      const id = stripHtml(row[0]);
                      return (
                        <tr key={i}>
                          <td><input type="checkbox" checked={selected.has(id)} onChange={() => toggleSelect(id)} /></td>
                          <td style={{ color: 'var(--muted)', fontSize: 11 }}>{id}</td>
                          <td style={{ fontWeight: 600 }}>{stripHtml(row[1])}</td>
                          <td>{stripHtml(row[2])}</td>
                          <td>{stripHtml(row[3])}</td>
                          <td>{stripHtml(row[5])}</td>
                          <td><span className={`badge ${stripHtml(row[6])?.toLowerCase().includes('active') ? 'badge-green' : 'badge-red'}`}>{stripHtml(row[6])}</span></td>
                        </tr>
                      );
                    })}
                    {rows.length === 0 && <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>No numbers found</td></tr>}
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
      {toast && <div className="toast"><div className={`toast-item ${toast.startsWith('✅') ? 'toast-success' : 'toast-error'}`}>{toast}</div></div>}
    </div>
  );
}
