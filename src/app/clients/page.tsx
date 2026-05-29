'use client';
import { useEffect, useState, useCallback } from 'react';
import Sidebar from '@/components/Sidebar';

interface Client {
  id: string; eid: string; username: string; name: string;
  email: string; skype: string; contact: string;
  cname: string; address: string; country: string; active: string;
}

const EMPTY: Client = { id: '', eid: '', username: '', name: '', email: '', skype: '', contact: '', cname: '', address: '', country: 'Egypt', active: '1' };

export default function ClientsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize] = useState(25);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'add' | 'edit' | null>(null);
  const [form, setForm] = useState<Client>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3500); };
  const stripHtml = (h: string) => h?.replace(/<[^>]+>/g, '').trim() ?? '';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ iDisplayStart: String(page * pageSize), iDisplayLength: String(pageSize), sSearch: search });
      const r = await fetch(`/api/ims/clients?${params}`);
      const d = await r.json();
      if (d.aaData) { setRows(d.aaData); setTotal(d.iTotalDisplayRecords ?? 0); }
    } catch {}
    setLoading(false);
  }, [page, pageSize, search]);

  useEffect(() => { load(); }, [load]);

  const openEdit = async (row: any) => {
    // Extract numeric id from the actions column (row[7])
    const idMatch = String(row[7]).match(/info=['"](\d+)['"]/i);
    const eidMatch = String(row[7]).match(/eid=['"]([^'"]+)['"]/i);
    if (!idMatch) { showToast('❌ Could not find client ID'); return; }
    const id = idMatch[1];
    const eid = eidMatch ? eidMatch[1] : '';
    const r = await fetch('/api/ims/clients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'fetch_edit', id }) });
    const d = await r.json();
    if (d.success) { setForm({ ...d, id, eid }); setModal('edit'); }
    else showToast('❌ ' + (d.error ?? 'Failed to load'));
  };

  const handleRemove = async (row: any) => {
    const eidMatch = String(row[7]).match(/eid=['"]([^'"]+)['"]/i);
    if (!eidMatch) { showToast('❌ Could not find client EID'); return; }
    if (!confirm('Remove this client?')) return;
    const r = await fetch('/api/ims/clients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'remove', eid: eidMatch[1] }) });
    const d = await r.json();
    if (d.success) { showToast('✅ Client removed'); load(); }
    else showToast('❌ ' + d.error);
  };

  const handleSave = async () => {
    setSaving(true);
    const action = modal === 'add' ? 'add' : 'update';
    const r = await fetch('/api/ims/clients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...form }) });
    const d = await r.json();
    setSaving(false);
    if (d.success) { showToast(`✅ Client ${action === 'add' ? 'added' : 'updated'}`); setModal(null); load(); }
    else showToast('❌ ' + d.error);
  };

  const F = (label: string, key: keyof Client, type = 'text') => (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <input className="form-input" type={type} value={form[key] as string} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />
    </div>
  );

  return (
    <div style={{ display: 'flex', width: '100%' }}>
      <Sidebar />
      <div className="main">
        <div className="topbar">
          <div className="topbar-title"><h2>👥 Clients</h2><p>Manage IMS client accounts</p></div>
          <button className="btn btn-primary" onClick={() => { setForm(EMPTY); setModal('add'); }}>+ Add Client</button>
        </div>
        <div className="content">
          <div className="filters-card">
            <div className="filter-group" style={{ flex: 1 }}>
              <label className="filter-label">Search</label>
              <input className="form-input" placeholder="Search clients…" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
            </div>
            <button className="btn btn-ghost" onClick={load} style={{ alignSelf: 'flex-end' }}>🔄 Refresh</button>
          </div>

          <div className="table-card">
            <div className="table-header">
              <span style={{ fontSize: 13, fontWeight: 600 }}>{total} clients</span>
            </div>
            <div className="table-wrap">
              {loading ? <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div> : (
                <table>
                  <thead><tr><th>#</th><th>Username</th><th>Name</th><th>Email</th><th>Contact</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {rows.map((row: any, i: number) => (
                      <tr key={i}>
                        <td style={{ color: 'var(--muted)', fontSize: 11 }}>{page * pageSize + i + 1}</td>
                        <td style={{ fontWeight: 600 }}>{stripHtml(row[1])}</td>
                        <td>{stripHtml(row[2])}</td>
                        <td style={{ fontSize: 12 }}>{stripHtml(row[3])}</td>
                        <td style={{ fontSize: 12 }}>{stripHtml(row[4])}</td>
                        <td><span className={`badge ${stripHtml(row[5])?.toLowerCase().includes('active') ? 'badge-green' : 'badge-red'}`}>{stripHtml(row[5])}</span></td>
                        <td>
                          <button className="btn btn-ghost" style={{ fontSize: 11, height: 28, marginRight: 6 }} onClick={() => openEdit(row)}>✏️ Edit</button>
                          <button className="btn btn-danger" style={{ fontSize: 11, height: 28 }} onClick={() => handleRemove(row)}>🗑</button>
                        </td>
                      </tr>
                    ))}
                    {rows.length === 0 && <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>No clients found</td></tr>}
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

      {/* Modal */}
      {modal && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="modal">
            <div className="modal-header">
              <h3>{modal === 'add' ? '➕ Add Client' : '✏️ Edit Client'}</h3>
              <button className="modal-close" onClick={() => setModal(null)}>×</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
              {F('Username', 'username')} {F('Password', 'username', 'password')}
              {F('Display Name', 'name')} {F('Company Name', 'cname')}
              {F('Email', 'email', 'email')} {F('Contact', 'contact')}
              {F('Skype', 'skype')} {F('Address', 'address')}
              <div className="form-group">
                <label className="form-label">Country</label>
                <input className="form-input" value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Active</label>
                <select className="form-input form-select" value={form.active} onChange={e => setForm(f => ({ ...f, active: e.target.value }))}>
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? <span className="spinner" style={{ width: 16, height: 16 }} /> : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && <div className="toast"><div className={`toast-item ${toast.startsWith('✅') ? 'toast-success' : 'toast-error'}`}>{toast}</div></div>}
    </div>
  );
}
