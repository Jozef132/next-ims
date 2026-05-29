'use client';
import { useEffect, useState, useRef } from 'react';
import Sidebar from '@/components/Sidebar';

const PLATFORMS = [
  { key: 'fly', name: 'Fly SMS' },
  { key: 'sniper', name: 'Sniper SMS' },
  { key: 'msi', name: 'MSI SMS' },
  { key: 'lamix', name: 'Lamix SMS' },
];

export default function TestSourcesPage() {
  const [status, setStatus] = useState<any>({ running: false, progress: [], results: [] });
  const [platform, setPlatform] = useState('sniper');
  const [history, setHistory] = useState<any[]>([]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const fetchStatus = async () => {
    const r = await fetch('/api/test-sources/status');
    const d = await r.json();
    setStatus(d);
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  };

  const fetchHistory = async (p: string) => {
    const r = await fetch(`/api/test-sources/history?platform=${p}`);
    const d = await r.json();
    setHistory(d.results ?? []);
  };

  useEffect(() => {
    fetchStatus();
    fetchHistory(platform);
    pollRef.current = setInterval(fetchStatus, 2000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  useEffect(() => { fetchHistory(platform); }, [platform]);

  const startAll = async () => {
    await fetch('/api/test-sources/start-all', { method: 'POST' });
    fetchStatus();
  };

  const clearCache = async () => {
    await fetch('/api/test-sources/clear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ platform }) });
    fetchHistory(platform);
  };

  return (
    <div style={{ display: 'flex', width: '100%' }}>
      <Sidebar />
      <div className="main">
        <div className="topbar">
          <div className="topbar-title"><h2>🧪 Test Sources</h2><p>Brute-force CLI recovery across test platforms</p></div>
          <div style={{ display: 'flex', gap: 8 }}>
            {!status.running && <button className="btn btn-primary" onClick={startAll}>▶ Run All Platforms</button>}
            {status.running && <button className="btn btn-ghost" disabled>⏳ Running…</button>}
          </div>
        </div>
        <div className="content">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            {/* Log panel */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <h3 style={{ fontSize: 14, fontWeight: 700 }}>📜 Live Log</h3>
                <span style={{ fontSize: 12, color: status.running ? 'var(--warning)' : 'var(--success)' }}>
                  {status.running ? `⏳ Running: ${status.platform ?? ''}` : '✅ Idle'}
                </span>
              </div>
              <div ref={logRef} style={{ background: '#050810', borderRadius: 8, padding: 12, height: 300, overflowY: 'auto', fontFamily: 'monospace', fontSize: 12, color: '#7eb8ff' }}>
                {(status.progress ?? []).map((line: string, i: number) => <div key={i}>{line}</div>)}
                {(status.progress ?? []).length === 0 && <div style={{ color: 'var(--muted)' }}>No log output yet. Click "Run All Platforms" to start.</div>}
              </div>
            </div>

            {/* Stats */}
            <div className="card">
              <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>📊 Stats</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {[
                  { label: 'New CLIs', val: status.new_count ?? 0, color: 'var(--success)' },
                  { label: 'Skipped', val: status.skipped_count ?? 0, color: 'var(--muted)' },
                  { label: 'Started', val: status.started_at ? new Date(status.started_at).toLocaleTimeString() : '—', color: 'var(--text)' },
                  { label: 'Finished', val: status.finished_at ? new Date(status.finished_at).toLocaleTimeString() : '—', color: 'var(--text)' },
                ].map(s => (
                  <div key={s.label} style={{ background: 'var(--card2)', borderRadius: 8, padding: '12px 14px' }}>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 4, textTransform: 'uppercase' }}>{s.label}</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: s.color }}>{s.val}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* History */}
          <div style={{ marginTop: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700 }}>🗃️ Cached Results</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <select className="form-input form-select" style={{ width: 160, height: 36 }} value={platform} onChange={e => setPlatform(e.target.value)}>
                  {PLATFORMS.map(p => <option key={p.key} value={p.key}>{p.name}</option>)}
                </select>
                <button className="btn btn-danger" style={{ height: 36 }} onClick={clearCache}>🗑 Clear</button>
              </div>
            </div>
            <div className="table-card">
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Masked CLI</th><th>Recovered CLI</th><th>Records</th><th>Timestamp</th></tr></thead>
                  <tbody>
                    {history.map((r: any, i: number) => (
                      <tr key={i}>
                        <td style={{ fontFamily: 'monospace', color: 'var(--warning)' }}>{r.masked}</td>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700, color: r.cli !== r.masked ? 'var(--success)' : 'var(--danger)' }}>{r.cli}</td>
                        <td>{r.record_count}</td>
                        <td style={{ fontSize: 12, color: 'var(--muted)' }}>{r.timestamp ? new Date(r.timestamp).toLocaleString() : '—'}</td>
                      </tr>
                    ))}
                    {history.length === 0 && <tr><td colSpan={4} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>No cached results for this platform</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
