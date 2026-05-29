'use client';
import { useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';

interface User {
  username: string; role: string; fixed_name: string;
  daily_sources: boolean; test_sources: boolean; whatsapp_enabled: boolean;
}
const EMPTY_USER: User = { username: '', role: 'leader', fixed_name: '', daily_sources: false, test_sources: false, whatsapp_enabled: false };

export default function AdminPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [modal, setModal] = useState<'add' | 'edit' | null>(null);
  const [editTarget, setEditTarget] = useState('');
  const [form, setForm] = useState<User & { password: string }>({ ...EMPTY_USER, password: '' });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [newsModal, setNewsModal] = useState(false);
  const [newsForm, setNewsForm] = useState({ title: '', body: '', expire_days: '3', target_leaders: 'ALL' });
  const [newsList, setNewsList] = useState<any[]>([]);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3500); };

  const loadUsers = () => fetch('/api/admin/users').then(r => r.json()).then(d => { if (d.users) setUsers(d.users); });
  const loadNews = () => fetch('/api/news').then(r => r.json()).then(d => { if (Array.isArray(d)) setNewsList(d); });

  useEffect(() => { loadUsers(); loadNews(); }, []);

  const openAdd = () => { setForm({ ...EMPTY_USER, password: '' }); setModal('add'); };
  const openEdit = (u: User) => { setForm({ ...u, password: '' }); setEditTarget(u.username); setModal('edit'); };

  const saveUser = async () => {
    setSaving(true);
    let r;
    if (modal === 'add') {
      r = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    } else {
      r = await fetch(`/api/admin/users/${editTarget}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    }
    const d = await r.json();
    setSaving(false);
    if (d.success) { showToast('✅ User saved'); setModal(null); loadUsers(); }
    else showToast('❌ ' + d.error);
  };

  const deleteUser = async (username: string) => {
    if (!confirm(`Delete user "${username}"?`)) return;
    const r = await fetch(`/api/admin/users/${username}`, { method: 'DELETE' });
    const d = await r.json();
    if (d.success) { showToast('✅ User deleted'); loadUsers(); }
    else showToast('❌ ' + d.error);
  };

  const postNews = async () => {
    const targets = newsForm.target_leaders === 'ALL' ? ['ALL'] : newsForm.target_leaders.split(',').map(s => s.trim()).filter(Boolean);
    const r = await fetch('/api/news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...newsForm, target_leaders: targets }) });
    const d = await r.json();
    if (d.success) { showToast('✅ Announcement posted'); setNewsModal(false); setNewsForm({ title: '', body: '', expire_days: '3', target_leaders: 'ALL' }); loadNews(); }
    else showToast('❌ ' + d.error);
  };

  const deleteNews = async (id: string) => {
    await fetch(`/api/news/${id}`, { method: 'DELETE' });
    loadNews();
  };

  const Toggle = ({ label, val, onChange }: { label: string; val: boolean; onChange: (v: boolean) => void }) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
      <div style={{ width: 36, height: 20, borderRadius: 10, background: val ? 'var(--primary)' : 'var(--card2)', border: '1px solid var(--border)', position: 'relative', transition: 'background .2s' }} onClick={() => onChange(!val)}>
        <div style={{ position: 'absolute', top: 2, left: val ? 18 : 2, width: 14, height: 14, borderRadius: '50%', background: '#fff', transition: 'left .2s' }} />
      </div>
      {label}
    </label>
  );

  return (
    <div style={{ display: 'flex', width: '100%' }}>
      <Sidebar />
      <div className="main">
        <div className="topbar">
          <div className="topbar-title"><h2>🛡️ Admin Panel</h2><p>User management and announcements</p></div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-ghost" onClick={() => setNewsModal(true)}>📢 Post Announcement</button>
            <button className="btn btn-primary" onClick={openAdd}>+ Add User</button>
          </div>
        </div>

        <div className="content">
          {/* Users table */}
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>👤 Users</h3>
          <div className="table-card" style={{ marginBottom: 32 }}>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Username</th><th>Role</th><th>Fixed Name</th><th>Daily Src</th><th>Test Src</th><th>WhatsApp</th><th>Actions</th></tr></thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.username}>
                      <td style={{ fontWeight: 600 }}>{u.username}</td>
                      <td><span className={`badge ${u.role === 'admin' ? 'badge-blue' : 'badge-green'}`}>{u.role}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--muted)' }}>{u.fixed_name || '—'}</td>
                      <td>{u.daily_sources ? '✅' : '❌'}</td>
                      <td>{u.test_sources ? '✅' : '❌'}</td>
                      <td>{u.whatsapp_enabled ? '✅' : '❌'}</td>
                      <td>
                        <button className="btn btn-ghost" style={{ fontSize: 11, height: 28, marginRight: 6 }} onClick={() => openEdit(u)}>✏️ Edit</button>
                        {u.role !== 'admin' && <button className="btn btn-danger" style={{ fontSize: 11, height: 28 }} onClick={() => deleteUser(u.username)}>🗑</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* News */}
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>📢 Announcements</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {newsList.length === 0 && <div style={{ color: 'var(--muted)', fontSize: 13 }}>No announcements</div>}
            {newsList.map(n => (
              <div key={n.id} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderLeft: '4px solid var(--primary)', padding: '16px 20px', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>{n.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>{new Date(n.date).toLocaleString()} · Expires: {new Date(n.expires_at).toLocaleDateString()}</div>
                </div>
                <button className="btn btn-danger" style={{ fontSize: 11, height: 28 }} onClick={() => deleteNews(n.id)}>🗑</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* User modal */}
      {modal && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="modal">
            <div className="modal-header">
              <h3>{modal === 'add' ? '➕ Add User' : '✏️ Edit User'}</h3>
              <button className="modal-close" onClick={() => setModal(null)}>×</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input className="form-input" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} disabled={modal === 'edit'} />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input className="form-input" type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder={modal === 'edit' ? 'Leave blank to keep' : ''} />
              </div>
              <div className="form-group">
                <label className="form-label">Role</label>
                <select className="form-input form-select" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                  <option value="leader">Leader</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Fixed Name (IMS)</label>
                <input className="form-input" value={form.fixed_name} onChange={e => setForm(f => ({ ...f, fixed_name: e.target.value }))} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
              <Toggle label="Daily Sources" val={form.daily_sources} onChange={v => setForm(f => ({ ...f, daily_sources: v }))} />
              <Toggle label="Test Sources" val={form.test_sources} onChange={v => setForm(f => ({ ...f, test_sources: v }))} />
              <Toggle label="WhatsApp Chat" val={form.whatsapp_enabled} onChange={v => setForm(f => ({ ...f, whatsapp_enabled: v }))} />
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveUser} disabled={saving}>
                {saving ? <span className="spinner" style={{ width: 16, height: 16 }} /> : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* News modal */}
      {newsModal && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setNewsModal(false); }}>
          <div className="modal">
            <div className="modal-header">
              <h3>📢 Post Announcement</h3>
              <button className="modal-close" onClick={() => setNewsModal(false)}>×</button>
            </div>
            <div className="form-group">
              <label className="form-label">Title</label>
              <input className="form-input" value={newsForm.title} onChange={e => setNewsForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Body (HTML allowed)</label>
              <textarea className="form-input" rows={5} value={newsForm.body} onChange={e => setNewsForm(f => ({ ...f, body: e.target.value }))} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
              <div className="form-group">
                <label className="form-label">Expire Days</label>
                <input className="form-input" type="number" min="1" value={newsForm.expire_days} onChange={e => setNewsForm(f => ({ ...f, expire_days: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Target (ALL or username,username)</label>
                <input className="form-input" value={newsForm.target_leaders} onChange={e => setNewsForm(f => ({ ...f, target_leaders: e.target.value }))} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setNewsModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={postNews}>Post</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast"><div className={`toast-item ${toast.startsWith('✅') ? 'toast-success' : 'toast-error'}`}>{toast}</div></div>}
    </div>
  );
}
