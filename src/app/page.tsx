'use client';
import { useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';

export default function DashboardPage() {
  const [stats, setStats] = useState({ today: '…', yest: '…', week7: '…', month: '…', moneyToday: '…', moneyWeek: '…' });
  const [news, setNews] = useState<any[]>([]);

  function formatDateIso(d: Date) {
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function sumStats(rows: any[], isMoney: boolean) {
    let sum = 0;
    for (const r of rows) {
      const raw = r[isMoney ? 3 : 1];
      const val = String(raw ?? '').replace(/<[^>]+>/g, '').trim();
      const n = parseFloat(val);
      if (!isNaN(n)) sum += n;
    }
    return sum;
  }

  useEffect(() => {
    const now = new Date();
    const refDate = new Date(now.getTime() - 2 * 3600000);
    const d = (y: number, m: number, day: number, h = 0, min = 0) => new Date(y, m, day, h, min);
    const Y = refDate.getFullYear(), M = refDate.getMonth(), D = refDate.getDate();
    const todayStart = d(Y, M, D, 2); const todayEnd = d(Y, M, D+1, 1, 59);
    const yestStart = d(Y, M, D-1, 2); const yestEnd = d(Y, M, D, 1, 59);
    const sevenStart = d(Y, M, D-6, 2);
    const monthStart = d(Y, M, 1, 2);
    const dow = refDate.getDay();
    const weekStart = d(Y, M, D - ((dow+5)%7), 2);

    const qs = (d1: Date, d2: Date) =>
      `iDisplayLength=100000&fdate1=${encodeURIComponent(formatDateIso(d1))}&fdate2=${encodeURIComponent(formatDateIso(d2))}`;

    fetch(`/api/ims/clientstats?${qs(todayStart, todayEnd)}`).then(r => r.json()).then(d => {
      const rows = d.aaData ?? [];
      setStats(s => ({ ...s, today: String(sumStats(rows, false)), moneyToday: parseFloat(sumStats(rows, true).toFixed(4)).toString() }));
    });
    fetch(`/api/ims/clientstats?${qs(yestStart, yestEnd)}`).then(r => r.json()).then(d => {
      setStats(s => ({ ...s, yest: String(sumStats(d.aaData ?? [], false)) }));
    });
    fetch(`/api/ims/clientstats?${qs(sevenStart, todayEnd)}`).then(r => r.json()).then(d => {
      setStats(s => ({ ...s, week7: String(sumStats(d.aaData ?? [], false)) }));
    });
    fetch(`/api/ims/clientstats?${qs(monthStart, todayEnd)}`).then(r => r.json()).then(d => {
      setStats(s => ({ ...s, month: parseFloat(sumStats(d.aaData ?? [], true).toFixed(4)).toString() }));
    });
    fetch(`/api/ims/clientstats?${qs(weekStart, todayEnd)}`).then(r => r.json()).then(d => {
      setStats(s => ({ ...s, moneyWeek: parseFloat(sumStats(d.aaData ?? [], true).toFixed(4)).toString() }));
    });

    fetch('/api/news').then(r => r.json()).then(d => { if (Array.isArray(d)) setNews(d); });
  }, []);

  return (
    <div style={{ display: 'flex', width: '100%' }}>
      <Sidebar />
      <div className="main">
        <div className="topbar">
          <div className="topbar-title">
            <h2>🏠 Overview</h2>
            <p>System metrics &amp; high-level statistics</p>
          </div>
        </div>
        <div className="content">
          <div className="hero-greeting" style={{ marginBottom: 24 }}>
            <h1 style={{ fontSize: 26, fontWeight: 800 }}>Welcome back! 👋</h1>
            <p style={{ color: 'var(--muted)', marginTop: 4, fontSize: 14 }}>Here's what's happening in your account today.</p>
          </div>

          <div className="stats-custom-grid">
            <div className="stat-box sb-blue">
              <div className="sb-title">TODAY SMS</div>
              <div className="sb-val">{stats.today === '…' ? <div className="sb-spinner" /> : stats.today}</div>
              <div className="sb-sub">SMS Received Today</div>
              <div className="sb-icon">↑</div>
            </div>
            <div className="stat-box sb-red">
              <div className="sb-title">YESTERDAY SMS</div>
              <div className="sb-val">{stats.yest === '…' ? <div className="sb-spinner" /> : stats.yest}</div>
              <div className="sb-sub">These received yesterday</div>
              <div className="sb-icon">↓</div>
            </div>
            <div className="stat-box sb-green">
              <div className="sb-title">LAST 7 DAYS</div>
              <div className="sb-val">{stats.week7 === '…' ? <div className="sb-spinner" /> : stats.week7}</div>
              <div className="sb-sub">Received in last 7 days</div>
              <div className="sb-icon">↑</div>
            </div>
            <div className="stat-box sb-orange">
              <div className="sb-title">Money This Month</div>
              <div className="sb-val">{stats.month === '…' ? <div className="sb-spinner" /> : stats.month}</div>
              <div className="sb-sub">Payout in this month</div>
              <div className="sb-icon">↓</div>
              <div className="sb-hover-overlay">
                <div className="hov-row"><span>Today:</span> <strong>{stats.moneyToday}</strong></div>
                <div className="hov-row"><span>This Week:</span> <strong>{stats.moneyWeek}</strong></div>
                <div className="hov-sub">Week: Tue - Mon</div>
              </div>
            </div>
          </div>

          {news.length > 0 && (
            <div style={{ marginTop: 32 }}>
              <h3 style={{ fontSize: 15, marginBottom: 16, letterSpacing: '0.02em' }}>📢 LATEST ANNOUNCEMENTS</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {news.map(n => (
                  <div key={n.id} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderLeft: '4px solid var(--primary)', padding: '18px 20px', borderRadius: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                      <h4 style={{ fontSize: 17, fontWeight: 700, color: 'var(--primary-light)', margin: 0 }}>{n.title}</h4>
                      <span style={{ fontSize: 11, color: 'var(--muted)' }}>{new Date(n.date).toLocaleString()}</span>
                    </div>
                    <div className="news-content" dangerouslySetInnerHTML={{ __html: n.body }} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
