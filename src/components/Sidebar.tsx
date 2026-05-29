'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

interface MeData {
  logged_in: boolean;
  user: string;
  role: string;
  fixed_name: string;
  daily_sources: boolean;
  test_sources: boolean;
  whatsapp_enabled: boolean;
}

export default function Sidebar() {
  const [me, setMe] = useState<MeData | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(data => {
      if (!data.logged_in) { window.location.href = '/login'; return; }
      setMe(data);
    });
  }, []);

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  };

  const isActive = (path: string) => pathname === path ? 'nav-item active' : 'nav-item';

  if (!me) return null;

  return (
    <>
      {/* Mobile header */}
      <div className="mobile-header">
        <div className="mobile-logo">
          <div className="mico">📡</div>
          <span>IMS Dashboard</span>
        </div>
        <button className="btn-menu" onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button>
      </div>

      {/* Overlay */}
      <div className={`sidebar-overlay${sidebarOpen ? ' active' : ''}`} onClick={() => setSidebarOpen(false)} />

      <aside className={`sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="sidebar-logo">
          <div className="brand">
            <div className="icon">📡</div>
            <div>
              <div className="brand-text">IMS Dashboard</div>
              <div className="brand-sub">SMS Management</div>
            </div>
          </div>
        </div>

        <div className="nav-section">
          <div className="nav-label">Menu</div>
          <a className={isActive('/')} href="/">
            <span className="ni">🏠</span> Dashboard
          </a>
          <a className={isActive('/numbers')} href="/numbers">
            <span className="ni">📱</span> Phone Numbers
          </a>
          <a className={isActive('/cdr')} href="/cdr">
            <span className="ni">📋</span> CDR Reports
          </a>
          <a className={isActive('/clientstats')} href="/clientstats">
            <span className="ni">📈</span> Client Stats
          </a>
          <a className={isActive('/clients')} href="/clients">
            <span className="ni">👥</span> Clients
          </a>
          {(me.daily_sources || me.role === 'admin') && (
            <a className={isActive('/daily-sources')} href="/daily-sources">
              <span className="ni">📨</span> Daily Sources
            </a>
          )}
          {(me.test_sources || me.role === 'admin') && (
            <a className={isActive('/test-sources')} href="/test-sources">
              <span className="ni">🧪</span> Test Sources
            </a>
          )}
          {(me.whatsapp_enabled || me.role === 'admin') && (
            <a className={isActive('/whatsapp')} href="/whatsapp">
              <span className="ni">💬</span> WhatsApp Chat
            </a>
          )}
          {me.role === 'admin' && (
            <a className={isActive('/admin')} href="/admin">
              <span className="ni">🛡️</span> Admin Panel
            </a>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">{me.user[0].toUpperCase()}</div>
            <div className="user-info">
              <div className="user-name">{me.user}</div>
              <div className="user-role">{me.role === 'admin' ? 'Administrator' : 'Leader'}</div>
            </div>
            <button className="btn-logout" onClick={logout} title="Logout">⏻</button>
          </div>
        </div>
      </aside>
    </>
  );
}
